import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from audit import REPOS, analyze_checkout, retain_pr_history
from scripts.measure_prs import (
    exclusion,
    materialize,
    measure_group,
    scan,
    verify_parents,
)


class ImpactTests(unittest.TestCase):
    def setUp(self):
        self.row = dict(
            repo="example/client", head_sha="scan", default_branch="main", score=50
        )
        self.pr = dict(
            repo=self.row["repo"],
            status="DRAFT",
            base_branch="main",
            base_sha="scan",
            head_sha="patch",
            merge_sha="preview",
        )

    def test_only_exact_preview_is_eligible(self):
        self.assertIsNone(exclusion(self.pr, self.row))
        self.assertIsNone(verify_parents(self.pr, self.row, ["scan", "patch"]))
        for parents in (["old", "patch"], ["scan", "old"], ["scan"], []):
            self.assertTrue(verify_parents(self.pr, self.row, parents))
        for change in (
            dict(status="CLOSED"),
            dict(base_branch="test"),
            dict(base_sha="old"),
            dict(merge_sha=None),
        ):
            self.assertTrue(exclusion({**self.pr, **change}, self.row))
        self.assertTrue(exclusion(self.pr, None))

    @patch("scripts.measure_prs.github")
    def test_merged_requires_identifiable_parent_and_ancestry(self, github):
        pr = dict(self.pr, status="MERGED", base_sha="before", merge_sha="landed")
        github.return_value = {"merge_base_commit": {"sha": "landed"}}
        self.assertIsNone(verify_parents(pr, self.row, ["before"]))
        self.assertIsNone(verify_parents(pr, self.row, ["before", "patch"]))
        self.assertTrue(verify_parents(pr, self.row, ["intermediate"]))
        self.assertTrue(verify_parents(pr, self.row, ["before", "different"]))
        github.return_value = {"merge_base_commit": {"sha": "unrelated"}}
        self.assertTrue(verify_parents(pr, self.row, ["before"]))

    def test_rescan_retains_records_and_expires_stale_measurements(self):
        prior = dict(
            repos=[self.row],
            open_prs=[dict(self.pr, impact={"before": 50})],
            closed_prs=[dict(self.pr, status="MERGED", impact={"before": 40})],
            open_prs_updated_at="Dec 20, 2026",
        )
        current = dict(repos=[self.row])
        retain_pr_history(current, prior)
        self.assertEqual(current["open_prs"][0]["impact"]["before"], 50)
        updated = dict(repos=[dict(self.row, head_sha="new")])
        retain_pr_history(updated, prior)
        for group in ("open_prs", "closed_prs"):
            self.assertEqual(len(updated[group]), 1)
            self.assertNotIn("impact", updated[group][0])
        self.assertEqual(updated["open_prs_updated_at"], prior["open_prs_updated_at"])

    @patch("scripts.measure_prs.scan", side_effect=[50, 70])
    @patch("scripts.measure_prs.git")
    @patch("scripts.measure_prs.fetch")
    def test_expired_preview_does_not_hide_other_measurements(self, fetch, git, scan):
        missing = dict(self.pr, number=1, merge_sha="a" * 40)
        good = dict(self.pr, number=2, merge_sha="b" * 40)
        error = subprocess.CalledProcessError(128, "git")

        def fetch_objects(directory, repo, revisions):
            if missing["merge_sha"] in revisions:
                raise error

        fetch.side_effect = fetch_objects
        git.side_effect = [error, b"parent scan\nparent patch\n\nmessage"]
        measure_group(
            (self.row["repo"], [(missing, self.row, False), (good, self.row, False)])
        )
        self.assertIn("impact_reason", missing)
        self.assertNotIn("impact", missing)
        self.assertEqual(good["impact"]["after"], 70)

    def test_source_reader_skips_symlinks_and_ignored_files(self):
        with (
            tempfile.TemporaryDirectory() as source,
            tempfile.TemporaryDirectory() as dest,
        ):
            src, root = Path(source), Path(dest)
            subprocess.run(["git", "init", "-q", source], check=True)
            (src / "package.json").write_text("{}")
            (src / "index.ts").write_text("export const answer = 42;")
            (src / "link.ts").symlink_to("index.ts")
            (src / "index.test.ts").write_text("ignored")
            subprocess.run(["git", "-C", source, "add", "."], check=True)
            tree = (
                subprocess.check_output(["git", "-C", source, "write-tree"])
                .strip()
                .decode()
            )
            materialize(src, tree, root)
            repo = "solana-program/token"
            row = dict(
                repo=repo,
                url=f"https://github.com/{repo}",
                stars=0,
                language="TypeScript",
                default_branch="main",
                pushed_at=None,
            )
            item = next(item for item in REPOS if item[1] == repo)
            baseline = analyze_checkout(
                item, root, dict(row, full_name=repo, html_url=row["url"]), tree
            )
            self.assertGreater(baseline["source_score"], baseline["score"])
            self.assertEqual(scan(src, row, tree, False), baseline["score"])
            self.assertEqual(
                sorted(p.name for p in root.iterdir()), ["index.ts", "package.json"]
            )
            self.assertEqual(
                (root / "index.ts").read_text(), (src / "index.ts").read_text()
            )

    def test_scan_restricts_monorepos_to_solana_paths(self):
        with (
            tempfile.TemporaryDirectory() as source,
            tempfile.TemporaryDirectory() as solana_only,
        ):
            src, baseline_root = Path(source), Path(solana_only)
            subprocess.run(["git", "init", "-q", source], check=True)
            solana_files = {
                "typescript/packages/cdp-sdk/package.json": '{"dependencies": {"@solana/kit": "^5.0.0"}}\n',
                "typescript/packages/cdp-sdk/src/accounts/solana/index.ts": "export const ok = 1;\n",
            }
            other_files = {
                "package.json": '{"dependencies": {"@solana/web3.js": "^1.98.0"}}\n',
                "typescript/packages/cdp-sdk/src/accounts/solana-extra/bad.ts": (
                    "const MAX_TX_SIZE = 1232;\n"
                    "if (bytes.length > MAX_TX_SIZE) throw new Error('too big');\n"
                    "if (!PublicKey.isOnCurve(owner.toBytes())) throw new Error('off curve');\n"
                    "ComputeBudgetProgram.setComputeUnitPrice({microLamports: price});\n"
                ),
            }
            for rel, content in {**solana_files, **other_files}.items():
                path = src / rel
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content)
            for rel, content in solana_files.items():
                path = baseline_root / rel
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content)
            subprocess.run(["git", "-C", source, "add", "."], check=True)
            tree = (
                subprocess.check_output(["git", "-C", source, "write-tree"])
                .strip()
                .decode()
            )
            repo = "coinbase/cdp-sdk"
            row = dict(
                repo=repo,
                url=f"https://github.com/{repo}",
                stars=0,
                language="TypeScript",
                default_branch="main",
                pushed_at=None,
            )
            item = next(item for item in REPOS if item[1] == repo)
            pq_baseline = analyze_checkout(
                item,
                baseline_root,
                dict(row, full_name=repo, html_url=row["url"]),
                tree,
            )
            self.assertEqual(scan(src, row, tree, False), pq_baseline["score"])
            self.assertEqual(scan(src, row, tree, True), 0)

    def test_scan_rejects_empty_solana_paths_scope(self):
        with tempfile.TemporaryDirectory() as source:
            src = Path(source)
            subprocess.run(["git", "init", "-q", source], check=True)
            (src / "README.ts").write_text("export const otherChain = 1;\n")
            subprocess.run(["git", "-C", source, "add", "."], check=True)
            tree = (
                subprocess.check_output(["git", "-C", source, "write-tree"])
                .strip()
                .decode()
            )
            repo = "coinbase/cdp-sdk"
            row = dict(
                repo=repo,
                url=f"https://github.com/{repo}",
                stars=0,
                language="TypeScript",
                default_branch="main",
                pushed_at=None,
            )
            with self.assertRaisesRegex(ValueError, "no source"):
                scan(src, row, tree, False)
            with self.assertRaisesRegex(ValueError, "no source"):
                scan(src, row, tree, True)
