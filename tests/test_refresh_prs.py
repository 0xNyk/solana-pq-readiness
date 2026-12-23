import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

from scripts.refresh_prs import fetch_pr, github, record_age, response_summary


class MaintainerResponseTests(unittest.TestCase):
    def test_empty_activity_has_no_response(self):
        self.assertEqual(
            response_summary("submitter", [], []),
            {
                "reviewed": False,
                "first_response_at": None,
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
                "first_response_at": "2026-12-01T10:00:00Z",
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
                "first_response_at": None,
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
        self.assertEqual(result["first_response_at"], comment["created_at"])
        self.assertEqual(result["last_response_at"], comment["created_at"])

    @patch("scripts.refresh_prs.subprocess.run")
    def test_reads_all_pages_and_rejects_malformed_activity(self, run):
        run.return_value.stdout = json.dumps([[{"id": 1}], [{"id": 2}]])
        self.assertEqual(github("reviews", paginate=True), [{"id": 1}, {"id": 2}])
        self.assertIn("--paginate", run.call_args.args[0])
        run.return_value.stdout = '[{"error":"unavailable"}]'
        with self.assertRaises(ValueError):
            github("reviews", paginate=True)


class PullRequestLifecycleTests(unittest.TestCase):
    @staticmethod
    def pull_fixture(*, state="closed", merged=False, draft=False):
        return {
            "number": 42,
            "state": state,
            "merged": merged,
            "draft": draft,
            "title": "Use a typed transaction",
            "created_at": "2026-12-01T10:00:00Z",
            "updated_at": "2026-12-12T10:00:00Z",
            "closed_at": "2026-12-10T12:00:00Z" if state == "closed" else None,
            "merged_at": "2026-12-10T12:00:00Z" if merged else None,
            "html_url": "https://github.com/example/sdk/pull/42",
            "user": {"login": "contributor", "type": "User"},
            "base": {
                "ref": "main",
                "sha": "base-sha",
                "repo": {
                    "private": False,
                    "visibility": "public",
                    "full_name": "example/sdk",
                },
            },
            "head": {"sha": "head-sha"},
            "merge_commit_sha": "merge-sha" if merged else None,
        }

    def fetch_fixture(self, pull, *, review_at="2026-12-05T10:00:00Z"):
        before = {
            "author_association": "MEMBER",
            "user": {"login": "maintainer", "type": "User"},
            "state": "COMMENTED",
            "submitted_at": review_at,
        }
        after = {
            "author_association": "MEMBER",
            "user": {"login": "maintainer", "type": "User"},
            "state": "COMMENTED",
            "submitted_at": "2026-12-11T10:00:00Z",
        }
        comments = [
            {
                "author_association": "MEMBER",
                "user": {"login": "maintainer", "type": "User"},
                "created_at": review_at,
            },
            {
                "author_association": "MEMBER",
                "user": {"login": "maintainer", "type": "User"},
                "created_at": "2026-12-11T11:00:00Z",
            },
        ]
        endpoints = {
            "repos/example/sdk/pulls/42": pull,
            "repos/example/sdk/pulls/42/reviews": [before, after],
            "repos/example/sdk/issues/42/comments": comments,
            "repos/example/sdk/pulls/42/comments": [],
        }
        with patch(
            "scripts.refresh_prs.github",
            side_effect=lambda endpoint, **_: endpoints[endpoint],
        ):
            return fetch_pr(("example/sdk#42", "Core SDKs"))

    def test_anchor_pr_uses_the_same_public_name_as_the_report(self):
        pull = self.pull_fixture()
        pull["base"]["repo"].update(id=325891672, full_name="new-owner/anchor")
        with patch("scripts.refresh_prs.github", side_effect=[pull, [], [], []]):
            row = fetch_pr(("solana-foundation/anchor#42", "Core SDKs"))
        self.assertEqual(row["repo"], "solana-foundation/anchor")
        self.assertEqual(row["url"], "https://github.com/solana-foundation/anchor/pull/42")

    def test_merged_pr_is_retained_with_commit_identity(self):
        result = self.fetch_fixture(self.pull_fixture(merged=True))
        self.assertEqual(result["status"], "MERGED")
        self.assertEqual(result["base_branch"], "main")
        self.assertEqual(result["base_sha"], "base-sha")
        self.assertEqual(result["head_sha"], "head-sha")
        self.assertEqual(result["merge_sha"], "merge-sha")
        self.assertEqual(result["closed_at"], "2026-12-10T12:00:00Z")
        self.assertEqual(result["merged_at"], "2026-12-10T12:00:00Z")

    def test_closed_pr_is_retained_and_post_close_activity_is_ignored(self):
        result = self.fetch_fixture(self.pull_fixture())
        self.assertEqual(result["status"], "CLOSED")
        self.assertIsNone(result["merge_sha"])
        self.assertEqual(
            result["maintainers"]["last_response_at"], "2026-12-05T10:00:00Z"
        )
        self.assertEqual(
            result["maintainers"]["first_response_at"], "2026-12-05T10:00:00Z"
        )

    def test_record_age_freezes_terminal_pr_at_close(self):
        pr = {
            "created_at": "2026-12-01T10:00:00Z",
            "closed_at": "2026-12-10T12:00:00Z",
            "maintainers": {"last_response_at": "2026-12-05T10:00:00Z"},
            "all_respondents": {"last_response_at": "2026-12-05T10:00:00Z"},
        }
        record_age(pr, date(2026, 12, 21))
        self.assertEqual(pr["days_open"], 9)
        self.assertEqual(pr["maintainers"]["days_since_response"], 5)

    def test_main_keeps_active_and_terminal_history_separate(self):
        from scripts import refresh_prs

        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / "snapshot.json"
        path.write_text(
            json.dumps(
                {
                    "open_prs": [
                        {
                            "repo": "example/sdk",
                            "number": 41,
                            "scope": "Core SDKs",
                            "url": "https://github.com/example/sdk/pull/41",
                        }
                    ],
                    "closed_prs": [
                        {
                            "repo": "example/sdk",
                            "number": 40,
                            "scope": "Core SDKs",
                            "url": "https://github.com/example/sdk/pull/40",
                        }
                    ],
                }
            )
        )
        active = {
            "repo": "example/sdk",
            "number": 41,
            "scope": "Core SDKs",
            "status": "OPEN",
            "closed_at": None,
            "merged_at": None,
            "base_branch": "main",
            "base_sha": "base-sha",
            "head_sha": "head-sha",
            "merge_sha": None,
            "created_at": "2026-12-01T10:00:00Z",
            "updated_at": "2026-12-12",
            "url": "https://github.com/example/sdk/pull/41",
            "maintainers": {"last_response_at": None},
            "all_respondents": {"last_response_at": None},
        }
        terminal = {
            "repo": "example/sdk",
            "number": 40,
            "scope": "Core SDKs",
            "status": "MERGED",
            "closed_at": "2026-12-11T00:00:00Z",
            "merged_at": "2026-12-11T00:00:00Z",
            "base_branch": "main",
            "base_sha": "base-sha",
            "head_sha": "head-sha",
            "merge_sha": "merge-sha",
            "created_at": "2026-12-01T10:00:00Z",
            "updated_at": "2026-12-11",
            "url": "https://github.com/example/sdk/pull/40",
            "maintainers": {"last_response_at": None},
            "all_respondents": {"last_response_at": None},
        }
        with patch.object(
            refresh_prs,
            "fetch_pr",
            side_effect=lambda item: terminal if item[0].endswith("#40") else active,
        ), patch("sys.argv", ["refresh_prs.py", str(path)]):
            refresh_prs.main()
        snapshot = json.loads(path.read_text())
        self.assertEqual([pr["number"] for pr in snapshot["open_prs"]], [41])
        self.assertEqual([pr["number"] for pr in snapshot["closed_prs"]], [40])

    def test_main_moves_a_reopened_pr_back_to_active(self):
        from scripts import refresh_prs

        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / "snapshot.json"
        path.write_text(
            json.dumps(
                {
                    "open_prs": [],
                    "closed_prs": [
                        {
                            "repo": "example/sdk",
                            "number": 40,
                            "scope": "Core SDKs",
                            "url": "https://github.com/example/sdk/pull/40",
                        }
                    ],
                }
            )
        )
        reopened = {
            "repo": "example/sdk",
            "number": 40,
            "scope": "Core SDKs",
            "status": "OPEN",
            "closed_at": None,
            "merged_at": None,
            "base_branch": "main",
            "base_sha": "base-sha",
            "head_sha": "head-sha-new",
            "merge_sha": None,
            "created_at": "2026-12-01T10:00:00Z",
            "updated_at": "2026-12-15",
            "url": "https://github.com/example/sdk/pull/40",
            "maintainers": {"last_response_at": None},
            "all_respondents": {"last_response_at": None},
        }
        with patch.object(refresh_prs, "fetch_pr", return_value=reopened), patch(
            "sys.argv", ["refresh_prs.py", str(path)]
        ):
            refresh_prs.main()
        snapshot = json.loads(path.read_text())
        self.assertEqual([pr["number"] for pr in snapshot["open_prs"]], [40])
        self.assertEqual(snapshot["closed_prs"], [])


if __name__ == "__main__":
    unittest.main()
