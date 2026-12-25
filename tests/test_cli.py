import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CLI = ROOT / "solpq.py"


class SolPQCliTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory(prefix="solpq-cli-")
        self.root = Path(self.directory.name)
        self.addCleanup(self.directory.cleanup)
        self.git("init", "-q")
        self.git("config", "user.name", "SolPQ tests")
        self.git("config", "user.email", "solpq-tests@example.invalid")
        self.git("config", "commit.gpgsign", "false")

    def git(self, *args):
        return subprocess.run(
            ["git", "-C", str(self.root), *args],
            check=True,
            text=True,
            capture_output=True,
        )

    def write(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def commit(self, message):
        self.git("add", "-A")
        self.git("commit", "-q", "-m", message)
        return self.git("rev-parse", "HEAD").stdout.strip()

    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, str(CLI), *args],
            cwd=ROOT,
            check=False,
            text=True,
            capture_output=True,
        )

    def test_report_returns_published_runtime_and_source_fields(self):
        done = self.run_cli("report", "anza-xyz/kit", "--json")
        self.assertEqual(done.returncode, 0, done.stderr)
        report = json.loads(done.stdout)
        self.assertEqual(report["repo"], "anza-xyz/kit")
        self.assertEqual(report["max_score"], 100)
        self.assertIn("score", report)
        self.assertIn("source_score", report)
        self.assertIn("kib12_points", report)
        self.assertIn("pq_runtime_points", report)
        self.assertIn("checks", report)
        self.assertIn("v2_failure", report)

        text = self.run_cli("report", "anza-xyz/kit")
        self.assertEqual(text.returncode, 0, text.stderr)
        self.assertIn("Source 35/50 · V2 8 KiB 0/20 · 12 KiB 0/10 · PQ runtime 0/20", text.stdout)
        self.assertIn("Overall cap 30.", text.stdout)

        explorer = self.run_cli("report", "solana-foundation/explorer")
        self.assertEqual(explorer.returncode, 0, explorer.stderr)
        self.assertIn("Published 70/100", explorer.stdout)
        self.assertIn("Source 40/50 · V2 8 KiB 20/20 · 12 KiB 10/10 · PQ runtime 0/20", explorer.stdout)

    def test_report_links_the_same_compatibility_table_as_the_site(self):
        # app/Evidence.tsx: an entry point links project tests, a decoder the code matrix, else SDK tests.
        for repo, anchor in (
            ("solana-foundation/explorer", "#project-tests"),
            ("anza-xyz/kit", "#sdk-tests"),
        ):
            done = self.run_cli("report", repo)
            self.assertEqual(done.returncode, 0, done.stderr)
            links = [
                line
                for line in done.stdout.splitlines()
                if line.startswith("https://solpq.xyz/transactions/#")
            ]
            self.assertEqual(links, ["https://solpq.xyz/transactions/" + anchor])
        sys.path.insert(0, str(ROOT))
        import solpq

        link = solpq.compatibility_link
        self.assertTrue(link({"decoder": "kit"}).endswith("#code-matrix"))
        self.assertTrue(
            link({"decoder": "kit", "entry": "decode"}).endswith("#project-tests")
        )
        self.assertTrue(link({}).endswith("#sdk-tests"))

    def test_constellation_report_uses_its_snapshot_and_url(self):
        done = self.run_cli(
            "report", "anza-xyz/kit", "--index", "constellation", "--json"
        )
        self.assertEqual(done.returncode, 0, done.stderr)
        report = json.loads(done.stdout)
        self.assertEqual(report["repo"], "anza-xyz/kit")
        self.assertEqual(report["index"], "constellation")
        self.assertIsInstance(report["source_score"], int)
        self.assertIn("checks", report)
        self.assertTrue(
            report["report_url"].endswith("/repositories/anza-xyz/kit/#constellation")
        )
        self.assertNotIn("runtime_status", report)

    def test_constellation_check_preserves_ordered_dynamic_compute_evidence(self):
        self.write(
            "src/client.ts",
            "setComputeUnitLimit(200_000);\nestimateComputeUnits(message);\n",
        )
        base = self.commit("limit before estimate")
        self.write(
            "src/client.ts",
            "estimateComputeUnits(message);\nsetComputeUnitLimit(200_000);\n",
        )
        done = self.run_cli(
            "check",
            str(self.root),
            "--repo",
            "example/local",
            "--index",
            "constellation",
            "--base",
            "HEAD",
            "--lean",
            "--fail-on-regression",
            "--json",
        )
        self.assertEqual(done.returncode, 0, done.stderr)
        report = json.loads(done.stdout)
        self.assertEqual(report["index"], "constellation")
        self.assertEqual(report["base_sha"], base)
        self.assertGreater(report["checks"]["dynamic_compute"]["points"], 10)
        self.assertEqual(report["point_changes"]["dynamic_compute"], 10)
        self.assertNotIn("runtime_status", report)
        self.assertEqual(report["regressions"], [])

        self.commit("estimation first")
        self.write(
            "src/client.ts",
            "setComputeUnitLimit(200_000); estimateComputeUnits(message);",
        )
        regressed = self.run_cli(
            "check",
            str(self.root),
            "--repo",
            "example/local",
            "--index",
            "constellation",
            "--base",
            "HEAD",
            "--fail-on-regression",
            "--json",
        )
        self.assertEqual(regressed.returncode, 1, regressed.stderr)
        self.assertEqual(
            json.loads(regressed.stdout)["regressions"], ["dynamic_compute"]
        )

    def test_check_json_compares_clean_working_tree_to_head(self):
        self.write("src/client.ts", "export const client = true;\n")
        base = self.commit("baseline")
        done = self.run_cli(
            "check",
            str(self.root),
            "--repo",
            "anza-xyz/kit",
            "--base",
            "HEAD",
            "--json",
        )
        self.assertEqual(done.returncode, 0, done.stderr)
        report = json.loads(done.stdout)
        self.assertEqual(report["repo"], "anza-xyz/kit")
        self.assertEqual(report["base_sha"], base)
        self.assertEqual(report["regressions"], [])
        self.assertNotIn("score", report)
        self.assertNotIn("v2_failure", report)
        self.assertEqual(
            set(report["checks"]),
            {
                "off_curve",
                "wire_limit",
                "crypto_assumptions",
                "txv2_config",
                "sdk_readiness",
            },
        )
        for check in report["checks"].values():
            self.assertIn(check["status"], {"PASS", "PARTIAL", "FAIL"})
            self.assertIsInstance(check["points"], int)
            for evidence in check["evidence"]:
                self.assertIn("file", evidence)
                self.assertIn("line", evidence)
                self.assertNotIn("url", evidence)

    def test_equal_totals_do_not_hide_regression_in_committed_change(self):
        self.write("src/client.ts", "getAssociatedTokenAddress(mint, owner);\n")
        base = self.commit("baseline")
        self.write("src/client.ts", "const packet = 1232;\n")
        head = self.commit("different issue")
        done = self.run_cli(
            "check",
            str(self.root),
            "--repo",
            "example/local",
            "--base",
            base,
            "--fail-on-regression",
            "--json",
        )
        self.assertEqual(done.returncode, 1, done.stderr)
        report = json.loads(done.stdout)
        self.assertEqual(report["head_sha"], head)
        self.assertEqual(report["base_source_score"], report["source_score"])
        self.assertEqual(report["regressions"], ["wire_limit"])
        self.assertEqual(
            report["checks"]["wire_limit"]["evidence"],
            [{"file": "src/client.ts", "line": 1}],
        )
        self.assertEqual(self.git("status", "--porcelain").stdout, "")

    def test_invalid_base_is_a_cli_usage_error(self):
        self.write("src/client.ts", "export const client = true;\n")
        self.commit("baseline")
        done = self.run_cli(
            "check",
            str(self.root),
            "--repo",
            "anza-xyz/kit",
            "--base",
            "does-not-exist",
            "--json",
        )
        self.assertEqual(done.returncode, 2)
        self.assertIn("error", done.stderr.lower())

    def test_untracked_included_but_ignored_files_and_symlinks_excluded(self):
        tracked = "export const tracked = true;\n"
        self.write("src/client.ts", tracked)
        self.write(".gitignore", "ignored.ts\n")
        self.write("deleted.ts", "const packet = 1232;\n")
        self.commit("baseline")
        (self.root / "deleted.ts").unlink()
        self.write("ignored.ts", "const packet = 1232;\n")
        self.write("untracked.ts", "const packet = 1232;\n")
        (self.root / "linked.ts").symlink_to(self.root / "src/client.ts")
        done = self.run_cli("check", str(self.root), "--repo", "anza-xyz/kit", "--json")
        self.assertEqual(done.returncode, 0, done.stderr)
        report = json.loads(done.stdout)
        files = {
            e["file"] for check in report["checks"].values() for e in check["evidence"]
        }
        self.assertEqual(report["files_scanned"], 2)
        self.assertNotIn("deleted.ts", files)
        self.assertNotIn("ignored.ts", files)
        self.assertIn("untracked.ts", files)
        self.assertNotIn("linked.ts", files)

    def test_an_odd_name_stops_the_scan_only_when_the_scanner_would_read_it(self):
        self.write("src/client.ts", "export const client = true;\n")
        self.commit("baseline")
        self.write("we\\ird.md", "notes\n")
        done = self.run_cli("check", str(self.root), "--repo", "x/y", "--json")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.write("we\\ird.ts", "const packet = 1232;\n")
        done = self.run_cli("check", str(self.root), "--repo", "x/y", "--json")
        self.assertEqual(done.returncode, 2)
        self.assertIn("Unsupported Git path", done.stderr)


if __name__ == "__main__":
    unittest.main()
