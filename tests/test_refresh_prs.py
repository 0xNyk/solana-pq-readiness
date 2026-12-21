import json
import unittest
from datetime import date
from unittest.mock import patch

from scripts.refresh_prs import github, record_age, response_summary


class MaintainerResponseTests(unittest.TestCase):
    def test_empty_activity_has_no_response(self):
        self.assertEqual(
            response_summary("submitter", [], []),
            {
                "reviewed": False,
                "last_response_at": None,
            },
        )

    def test_maintainer_review_and_comment_use_the_latest_timestamp(self):
        reviews = [
            {
                "author_association": "MEMBER",
                "user": {"login": "Reviewer", "type": "User"},
                "state": "APPROVED",
                "submitted_at": "2026-12-01T10:00:00Z",
            },
            {
                "author_association": "OWNER",
                "user": {"login": "OWNER", "type": "User"},
                "state": "CHANGES_REQUESTED",
                "submitted_at": "2026-12-03T10:00:00Z",
            },
        ]
        comments = [
            {
                "author_association": "COLLABORATOR",
                "user": {"login": "maintainer", "type": "User"},
                "created_at": "2026-12-04T10:00:00Z",
            }
        ]

        self.assertEqual(
            response_summary("owner", reviews, comments),
            {
                "reviewed": True,
                "last_response_at": "2026-12-04T10:00:00Z",
            },
        )

    def test_submitter_bots_deleted_users_and_pending_reviews_are_excluded(self):
        reviews = [
            {
                "author_association": "MEMBER",
                "user": {"login": "submitter", "type": "User"},
                "state": "APPROVED",
                "submitted_at": "2026-12-09T10:00:00Z",
            },
            {
                "author_association": "MEMBER",
                "user": {"login": "maintainer", "type": "Bot"},
                "state": "APPROVED",
                "submitted_at": "2026-12-08T10:00:00Z",
            },
            {
                "author_association": "MEMBER",
                "user": None,
                "state": "APPROVED",
                "submitted_at": "2026-12-07T10:00:00Z",
            },
            {
                "author_association": "MEMBER",
                "user": {"login": "maintainer", "type": "User"},
                "state": "PENDING",
                "submitted_at": None,
            },
        ]
        comments = [
            {
                "author_association": "NONE",
                "user": {"login": "random-user", "type": "User"},
                "created_at": "2026-12-10T10:00:00Z",
            }
        ]

        self.assertEqual(
            response_summary("Submitter", reviews, comments),
            {
                "reviewed": False,
                "last_response_at": None,
            },
        )

    def test_external_review_does_not_hide_maintainer_silence(self):
        reviews = [
            {
                "author_association": "NONE",
                "user": {"login": "contributor", "type": "User"},
                "state": "COMMENTED",
                "submitted_at": "2026-12-20T23:59:59Z",
            }
        ]
        pr = {
            "created_at": "2026-12-14T16:00:00Z",
            "maintainers": response_summary("author", reviews, []),
            "all_respondents": response_summary(
                "author", reviews, [], maintainers_only=False
            ),
        }
        record_age(pr, date(2026, 12, 21))
        self.assertEqual(pr["days_open"], 7)
        self.assertIsNone(pr["maintainers"]["days_since_response"])
        self.assertTrue(pr["all_respondents"]["reviewed"])
        self.assertEqual(pr["all_respondents"]["days_since_response"], 1)

    def test_comment_only_uses_creation_time(self):
        comment = {
            "author_association": "OWNER",
            "user": {"login": "owner", "type": "User"},
            "created_at": "2026-12-01T10:00:00Z",
            "updated_at": "2026-12-20T12:00:00Z",
        }
        result = response_summary("author", [], [comment])
        self.assertFalse(result["reviewed"])
        self.assertEqual(result["last_response_at"], comment["created_at"])

    @patch("scripts.refresh_prs.subprocess.run")
    def test_reads_all_pages_and_rejects_malformed_activity(self, run):
        run.return_value.stdout = json.dumps([[{"id": 1}], [{"id": 2}]])
        self.assertEqual(github("reviews", paginate=True), [{"id": 1}, {"id": 2}])
        self.assertIn("--paginate", run.call_args.args[0])
        run.return_value.stdout = '[{"error":"unavailable"}]'
        with self.assertRaises(ValueError):
            github("reviews", paginate=True)


if __name__ == "__main__":
    unittest.main()
