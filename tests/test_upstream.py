import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location(
    "upstream_inventory", ROOT / "scripts/upstream.py"
)
upstream = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(upstream)


def page(*, branches=(), prs=(), issues=(), next_branches=False):
    return {
        "isPrivate": False,
        "databaseId": 123,
        "defaultBranchRef": {"name": "main"},
        "branches": {
            "nodes": list(branches),
            "pageInfo": {
                "hasNextPage": next_branches,
                "endCursor": "branches-2" if next_branches else None,
            },
        },
        "prs": {
            "nodes": list(prs),
            "pageInfo": {"hasNextPage": False, "endCursor": None},
        },
        "issues": {
            "nodes": list(issues),
            "pageInfo": {"hasNextPage": False, "endCursor": None},
        },
    }


class UpstreamInventoryTests(unittest.TestCase):
    def setUp(self):
        self.row = {
            "repo": "example/project",
            "default_branch": "main",
            "head_sha": "old-head",
        }

    def test_inventory_paginates_and_deduplicates_all_collections(self):
        first = page(
            branches=(
                {"name": "main", "target": {"oid": "new-head"}},
                {"name": "feature-pq", "target": {"oid": "feature-sha"}},
            ),
            prs=(
                {
                    "number": 7,
                    "title": "PQ support",
                    "headRefName": "pq",
                    "headRefOid": "pr-sha",
                },
            ),
            issues=({"number": 9, "title": "ordinary issue"},),
            next_branches=True,
        )
        second = page(
            branches=(
                {"name": "feature-pq", "target": {"oid": "feature-sha"}},
                {"name": "release", "target": {"oid": "release-sha"}},
            )
        )
        with patch.object(upstream, "query", side_effect=[first, second]) as query:
            result = upstream.inventory(self.row)

        self.assertEqual(result["default_branch"], "main")
        self.assertEqual(result["branch_sha"], "new-head")
        self.assertEqual(result["checked"], {"branches": 3, "prs": 1, "issues": 1})
        self.assertEqual(
            result["matches"]["branches"],
            [{"name": "feature-pq", "sha": "feature-sha"}],
        )
        self.assertEqual(result["matches"]["prs"], [{"number": 7, "sha": "pr-sha"}])
        self.assertEqual(result["matches"]["issues"], [])
        self.assertEqual(query.call_count, 2)

    def test_branch_rename_does_not_replace_scanned_commit(self):
        current = page(branches=[{"name": "stable", "target": {"oid": "new"}}])
        current["defaultBranchRef"]["name"] = "stable"
        with patch.object(upstream, "query", return_value=current):
            result = upstream.inventory(self.row)
        self.assertEqual(result["default_branch_sha"], "new")
        self.assertEqual(result["scanned_branch_status"], "missing")
        self.assertEqual(result["scanned_sha"], "old-head")

    def test_topic_filter_accepts_supported_terms_and_rejects_substrings(self):
        accepted = [
            "PQ support",
            "post-quantum transaction v2",
            "SIMD-0772",
            "12 KiB wire limit",
            "Constellation multi-proposer",
        ]
        rejected = ["pquality cleanup", "12 kibble recipe", "transaction-v20"]
        for value in accepted:
            self.assertRegex(value, upstream.TOPIC)
        for value in rejected:
            self.assertNotRegex(value, upstream.TOPIC)

    def test_unavailable_source_is_explicit(self):
        row = {**self.row, "source_note": "repository unavailable"}
        with patch.object(upstream, "query", return_value=None):
            result = upstream.inventory(row)
        self.assertEqual(
            result,
            {
                "repo": "example/project",
                "scanned_branch": "main",
                "scanned_sha": "old-head",
                "unavailable": True,
            },
        )

    def test_missing_repository_without_source_note_fails_closed(self):
        with patch.object(upstream, "query", return_value=None):
            with self.assertRaisesRegex(ValueError, "missing repository"):
                upstream.inventory(self.row)

    def test_private_repository_is_rejected(self):
        private = page()
        private["isPrivate"] = True
        with patch.object(upstream, "query", return_value=private):
            with self.assertRaisesRegex(ValueError, "unexpected repository"):
                upstream.inventory(self.row)

    def test_anchor_identity_is_pinned(self):
        row = {**self.row, "repo": "solana-foundation/anchor"}
        wrong = page()
        wrong["databaseId"] = 999
        with patch.object(upstream, "query", return_value=wrong):
            with self.assertRaisesRegex(ValueError, "unexpected repository"):
                upstream.inventory(row)


if __name__ == "__main__":
    unittest.main()
