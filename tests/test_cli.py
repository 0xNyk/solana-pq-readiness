import json
import os
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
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

        pq_reg = self.run_cli("report", "solana-program/pq-key-registry")
        self.assertEqual(pq_reg.returncode, 0, pq_reg.stderr)
        self.assertIn("Published 100/100", pq_reg.stdout)
        self.assertIn("Track 2 (source-only) · Source 100/100", pq_reg.stdout)

        wallet_adapter = self.run_cli("report", "anza-xyz/wallet-adapter")
        self.assertEqual(wallet_adapter.returncode, 0, wallet_adapter.stderr)
        self.assertIn("Published 40/100", wallet_adapter.stdout)
        self.assertIn("Track 1 (wallet):", wallet_adapter.stdout)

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

    def test_summary_is_opt_in_and_does_not_change_results_or_exit_codes(self):
        self.write("src/private.ts", "getAssociatedTokenAddress(mint, owner);\n")
        self.commit("baseline")
        self.write("src/private.ts", "const packet = 1232;\n")
        args = ["check", str(self.root), "--repo", "example/local", "--base", "HEAD",
                "--fail-on-regression", "--json"]
        with tempfile.TemporaryDirectory() as runner:
            summary = Path(runner) / "summary.md"
            with patch.dict(os.environ, GITHUB_STEP_SUMMARY=str(summary)):
                plain = self.run_cli(*args)
                self.assertFalse(summary.exists())
                gated = self.run_cli(*args, "--github-summary")
                self.assertEqual(gated.returncode, 1, gated.stderr)
                self.assertEqual(gated.stdout, plain.stdout)
                text = summary.read_text()
                self.assertIn("1 regression", text)
                self.assertIn("(+0)", text)
                self.assertLess(text.index("wire_limit"), text.index("off_curve"))
                self.assertNotIn("private.ts", text)
                con = self.run_cli(*args, "--index", "constellation", "--github-summary")
                self.assertEqual(con.returncode, 0, con.stderr)
                text = summary.read_text()
                self.assertIn("Constellation", text)
                self.assertIn("No regressions", text)
                for result in (gated, con):
                    for key in json.loads(result.stdout)["checks"]:
                        self.assertIn(f"](https://solpq.xyz/developers/#check-{key})", text)
                self.assertNotIn("example/local", text)
                self.assertEqual(text.count("## SolPQ"), 2)
            with patch.dict(os.environ):
                os.environ.pop("GITHUB_STEP_SUMMARY", None)
                outside_ci = self.run_cli(*args, "--github-summary")
                self.assertEqual(outside_ci.returncode, 1)
                self.assertEqual(outside_ci.stdout, plain.stdout)
                self.assertIn("GITHUB_STEP_SUMMARY is unset", outside_ci.stderr)
            with patch.dict(os.environ, GITHUB_STEP_SUMMARY=runner):
                failed_write = self.run_cli(*args, "--github-summary")
                self.assertEqual(failed_write.returncode, 1)
                self.assertEqual(failed_write.stdout, plain.stdout)
                self.assertIn("Could not write", failed_write.stderr)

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

    def test_check_sarif_pq_schema_evidence_and_empty_evidence(self):
        self.write("src/client.ts", "const packet = 1232;\n")
        head = self.commit("wire limit")
        done = self.run_cli("check", str(self.root), "--repo", "example/local", "--sarif")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(done.stderr, "")
        sarif = json.loads(done.stdout)
        self.assertEqual(sarif["$schema"], "https://json.schemastore.org/sarif-2.1.0.json")
        self.assertEqual(sarif["version"], "2.1.0")
        self.assertEqual(len(sarif["runs"]), 1)
        run = sarif["runs"][0]
        driver = run["tool"]["driver"]
        self.assertEqual(driver["name"], "SolPQ")
        self.assertEqual(driver["informationUri"], "https://solpq.xyz")
        rule_ids = [r["id"] for r in driver["rules"]]
        self.assertEqual(
            rule_ids,
            [
                "solpq/pq/off_curve",
                "solpq/pq/wire_limit",
                "solpq/pq/crypto_assumptions",
                "solpq/pq/txv2_config",
                "solpq/pq/sdk_readiness",
            ],
        )
        for rule in driver["rules"]:
            self.assertTrue(rule["name"])
            self.assertTrue(rule["shortDescription"]["text"])
            key = rule["id"].split("/")[-1]
            self.assertEqual(rule["helpUri"], f"https://solpq.xyz/developers/#check-{key}")

        wire_results = [r for r in run["results"] if r["ruleId"] == "solpq/pq/wire_limit"]
        self.assertEqual(len(wire_results), 1)
        self.assertEqual(wire_results[0]["level"], "error")
        self.assertEqual(
            wire_results[0]["locations"],
            [
                {
                    "physicalLocation": {
                        "artifactLocation": {"uri": "src/client.ts"},
                        "region": {"startLine": 1},
                    }
                }
            ],
        )
        self.assertIn("Fix:", wire_results[0]["message"]["text"])
        self.assertIn("src/client.ts:1", wire_results[0]["message"]["text"])

        # Every emitted SARIF result MUST carry a valid artifactLocation.uri (GitHub GH1001).
        for item in run["results"]:
            locs = item.get("locations") or []
            self.assertTrue(locs, f"SARIF result missing locations: {item}")
            uri = locs[0]["physicalLocation"]["artifactLocation"]["uri"]
            self.assertIsInstance(uri, str)
            self.assertTrue(uri.strip())
            self.assertTrue(item["message"]["text"].strip())

        # Evidence-less non-PASS checks are omitted from results (avoiding GH1001)
        # and preserved with full metadata under runs[0].properties.checks.
        self.assertEqual(
            [r for r in run["results"] if r["ruleId"] == "solpq/pq/crypto_assumptions"],
            [],
        )
        # PASS checks emit no results.
        self.assertEqual(
            [r for r in run["results"] if r["ruleId"] == "solpq/pq/off_curve"], []
        )

        props = run["properties"]
        self.assertEqual(props["repo"], "example/local")
        self.assertEqual(props["index"], "pq")
        self.assertEqual(props["head_sha"], head)
        self.assertIsInstance(props["source_score"], int)
        self.assertNotIn("base_sha", props)
        self.assertEqual(
            set(props["checks"]),
            {
                "off_curve",
                "wire_limit",
                "crypto_assumptions",
                "txv2_config",
                "sdk_readiness",
            },
        )
        self.assertEqual(props["checks"]["wire_limit"]["status"], "FAIL")
        self.assertEqual(props["checks"]["wire_limit"]["evidence_count"], 1)
        self.assertEqual(props["checks"]["crypto_assumptions"]["status"], "PARTIAL")
        self.assertEqual(props["checks"]["crypto_assumptions"]["evidence_count"], 0)
        self.assertTrue(props["checks"]["crypto_assumptions"]["summary"])

    def test_check_sarif_constellation_and_regression_exit_code(self):
        self.write(
            "src/client.ts",
            "estimateComputeUnits(message);\nsetComputeUnitLimit(200_000);\n",
        )
        base = self.commit("estimation first")
        self.write(
            "src/client.ts",
            "setComputeUnitLimit(200_000);\nestimateComputeUnits(message);\n",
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
            "--fail-on-regression",
            "--sarif",
        )
        self.assertEqual(done.returncode, 1, done.stderr)
        self.assertEqual(done.stderr, "")
        sarif = json.loads(done.stdout)
        run = sarif["runs"][0]
        driver = run["tool"]["driver"]
        self.assertEqual(
            [r["id"] for r in driver["rules"]],
            [
                "solpq/constellation/fee_efficiency",
                "solpq/constellation/dynamic_compute",
                "solpq/constellation/expiry_retry",
                "solpq/constellation/routing",
                "solpq/constellation/bundle_ordering",
            ],
        )
        for rule in driver["rules"]:
            key = rule["id"].split("/")[-1]
            self.assertEqual(rule["helpUri"], f"https://solpq.xyz/developers/#check-{key}")

        props = run["properties"]
        self.assertEqual(props["index"], "constellation")
        self.assertEqual(props["base_sha"], base)
        self.assertEqual(props["regressions"], ["dynamic_compute"])
        self.assertEqual(props["point_changes"]["dynamic_compute"], -10)
        self.assertEqual(props["checks"]["routing"]["status"], "UNOBSERVED")
        self.assertEqual(props["checks"]["routing"]["evidence_count"], 0)

        for item in run["results"]:
            uri = item["locations"][0]["physicalLocation"]["artifactLocation"]["uri"]
            self.assertTrue(uri.strip())

        dyn = [
            r for r in run["results"] if r["ruleId"] == "solpq/constellation/dynamic_compute"
        ]
        self.assertTrue(dyn)
        self.assertEqual(dyn[0]["level"], "warning")

    def test_check_sarif_and_json_are_mutually_exclusive(self):
        self.write("src/client.ts", "export const client = true;\n")
        self.commit("baseline")
        done = self.run_cli(
            "check", str(self.root), "--repo", "example/local", "--json", "--sarif"
        )
        self.assertEqual(done.returncode, 2)
        self.assertEqual(done.stdout, "")
        self.assertIn("--sarif", done.stderr)
        self.assertIn("--json", done.stderr)

    def test_sarif_uri_normalization_and_encoding(self):
        sys.path.insert(0, str(ROOT))
        import solpq

        self.assertEqual(
            solpq._sarif_uri(".github/workflows/ci.yml"), ".github/workflows/ci.yml"
        )
        self.assertEqual(solpq._sarif_uri("./src/a.ts"), "src/a.ts")
        self.assertEqual(solpq._sarif_uri("././.github/a.yml"), ".github/a.yml")
        self.assertEqual(solpq._sarif_uri("/src/a.ts"), "src/a.ts")
        self.assertEqual(
            solpq._sarif_uri("src/dir/file with spaces#1.ts"),
            "src/dir/file%20with%20spaces%231.ts",
        )
        self.assertEqual(solpq._sarif_uri("src\\win\\file.ts"), "src/win/file.ts")
        for invalid in (None, "", "   ", "/", "./", 123):
            with self.subTest(raw=invalid):
                self.assertIsNone(solpq._sarif_uri(invalid))

    def test_to_sarif_handles_non_positive_line_snippet_unobserved_and_bad_paths(self):
        sys.path.insert(0, str(ROOT))
        import solpq

        fake = {
            "repo": "example/local",
            "index": "constellation",
            "head_sha": "abc123",
            "source_score": 40,
            "files_scanned": 2,
            "checks": {
                "fee_efficiency": {
                    "status": "PASS",
                    "points": 20,
                    "summary": "ok",
                    "fix": "",
                    "evidence": [],
                },
                "dynamic_compute": {
                    "status": "FAIL",
                    "points": 0,
                    "summary": "Found issue.",
                    "fix": "Fix it.",
                    "evidence": [
                        {"file": "./src/file #1.ts", "line": 0, "snippet": "const MAX = 1232;"},
                        {"file": ".github/workflows/ci.yml", "line": 7, "snippet": "const CAP = 1232;"},
                        {"file": "   ", "line": 3},
                    ],
                },
                "expiry_retry": {
                    "status": "PARTIAL",
                    "points": 10,
                    "summary": "No evidence.",
                    "fix": "Add retries.",
                    "evidence": [],
                },
                "routing": {
                    "status": "UNOBSERVED",
                    "points": 0,
                    "summary": "",
                    "fix": "",
                    "evidence": [{"file": "src/router.ts", "line": 2}],
                },
                "bundle_ordering": {
                    "status": "UNOBSERVED",
                    "points": 0,
                    "summary": "None observed.",
                    "fix": "",
                    "evidence": [],
                },
            },
        }
        sarif = solpq.to_sarif(fake)
        run = sarif["runs"][0]
        results = run["results"]
        dyn = [r for r in results if r["ruleId"] == "solpq/constellation/dynamic_compute"]
        self.assertEqual(len(dyn), 2)
        self.assertEqual(
            dyn[0]["locations"][0]["physicalLocation"]["artifactLocation"]["uri"],
            "src/file%20%231.ts",
        )
        self.assertNotIn("region", dyn[0]["locations"][0]["physicalLocation"])
        self.assertIn("const MAX = 1232;", dyn[0]["message"]["text"])
        self.assertEqual(
            dyn[1]["locations"][0]["physicalLocation"]["artifactLocation"]["uri"],
            ".github/workflows/ci.yml",
        )
        self.assertEqual(
            dyn[1]["locations"][0]["physicalLocation"]["region"], {"startLine": 7}
        )
        # UNOBSERVED with evidence maps to "note" and never produces an empty message.
        routing = [r for r in results if r["ruleId"] == "solpq/constellation/routing"]
        self.assertEqual(len(routing), 1)
        self.assertEqual(routing[0]["level"], "note")
        self.assertTrue(routing[0]["message"]["text"].strip())
        # Evidence-less checks are in properties.checks, not results.
        self.assertEqual(
            [r for r in results if r["ruleId"] == "solpq/constellation/expiry_retry"], []
        )
        self.assertEqual(run["properties"]["checks"]["expiry_retry"]["status"], "PARTIAL")
        self.assertEqual(run["properties"]["checks"]["bundle_ordering"]["status"], "UNOBSERVED")

    def test_action_yml_valid_safe_and_executes_cleanly(self):
        action_path = ROOT / "action.yml"
        raw = action_path.read_text(encoding="utf-8")
        try:
            import yaml
        except ImportError:
            yaml = None
        if yaml is not None:
            doc = yaml.safe_load(raw)
            self.assertEqual(doc["runs"]["using"], "composite")
            for name in (
                "path",
                "repo",
                "base",
                "index",
                "fail-on-regression",
                "lean",
                "sarif-file",
                "python-version",
            ):
                self.assertIn(name, doc["inputs"])
            for name in ("source-score", "regressions", "sarif-path"):
                self.assertIn(name, doc["outputs"])
            run_steps = [s for s in doc["runs"]["steps"] if "run" in s]
            self.assertEqual(len(run_steps), 1)
            script = run_steps[0]["run"]
        else:
            for name in (
                "path:",
                "repo:",
                "base:",
                "index:",
                "fail-on-regression:",
                "lean:",
                "sarif-file:",
                "python-version:",
                "source-score:",
                "regressions:",
                "sarif-path:",
            ):
                self.assertIn(name, raw)
            marker = "      run: |\n"
            self.assertIn(marker, raw)
            lines = raw.split(marker, 1)[1].splitlines()
            script = "\n".join(line[8:] if line.startswith("        ") else line for line in lines)

        # Security invariant: never interpolate any GitHub expression inside run:.
        self.assertNotIn("${{", script)

        # Execute the composite bash step against a checkout whose path contains spaces.
        spaced_root = self.root / "my checkout dir"
        spaced_root.mkdir()
        def sgit(*args):
            return subprocess.run(
                ["git", "-C", str(spaced_root), *args],
                check=True,
                text=True,
                capture_output=True,
            )
        sgit("init", "-q")
        sgit("config", "user.name", "SolPQ tests")
        sgit("config", "user.email", "solpq-tests@example.invalid")
        sgit("config", "commit.gpgsign", "false")
        (spaced_root / "src").mkdir()
        (spaced_root / "src" / "client.ts").write_text("export const ok = true;\n", encoding="utf-8")
        sgit("add", "-A")
        sgit("commit", "-q", "-m", "clean baseline")
        base = sgit("rev-parse", "HEAD").stdout.strip()
        (spaced_root / "src" / "client.ts").write_text("const packet = 1232;\n", encoding="utf-8")
        sgit("add", "-A")
        sgit("commit", "-q", "-m", "introduce wire limit")

        gh_out = self.root / ".github-output-sarif"
        summary = self.root / ".github-step-summary"
        sarif_out = self.root / "my reports" / "solpq out.sarif"
        env = {
            **dict(os.environ),
            "GITHUB_OUTPUT": str(gh_out),
            "GITHUB_STEP_SUMMARY": str(summary),
            "SOLPQ_ACTION_PATH": str(ROOT),
            "INPUT_PATH": str(spaced_root),
            "INPUT_REPO": "example/local",
            "INPUT_BASE": base,
            "INPUT_INDEX": "pq",
            "INPUT_FAIL_ON_REGRESSION": "true",
            "INPUT_LEAN": "false",
            "INPUT_SARIF_FILE": str(sarif_out),
        }
        proc = subprocess.run(
            ["bash", "-c", script],
            cwd=ROOT,
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 1, proc.stderr)
        self.assertTrue(sarif_out.exists())
        sarif_doc = json.loads(sarif_out.read_text(encoding="utf-8"))
        self.assertEqual(sarif_doc["version"], "2.1.0")
        self.assertEqual(sarif_doc["runs"][0]["properties"]["regressions"], ["wire_limit"])
        outputs = dict(
            line.split("=", 1) for line in gh_out.read_text(encoding="utf-8").splitlines()
        )
        self.assertEqual(outputs["regressions"], "wire_limit")
        self.assertEqual(outputs["sarif-path"], str(sarif_out))
        self.assertTrue(outputs["source-score"].isdigit())
        summary_text = summary.read_text(encoding="utf-8")
        self.assertIn("Source score", summary_text)
        self.assertIn("Transaction size limits", summary_text)
        self.assertIn("wire_limit", summary_text)
        self.assertIn("1 regression", summary_text)
        self.assertNotIn("client.ts", summary_text)

        # fail-on-regression=false exits 0 on regression while still writing SARIF and outputs.
        gh_out_nofail = self.root / ".github-output-nofail"
        sarif_nofail = self.root / "my reports" / "nofail.sarif"
        proc_nofail = subprocess.run(
            ["bash", "-c", script],
            cwd=ROOT,
            env={
                **env,
                "GITHUB_OUTPUT": str(gh_out_nofail),
                "INPUT_FAIL_ON_REGRESSION": "false",
                "INPUT_SARIF_FILE": str(sarif_nofail),
            },
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(proc_nofail.returncode, 0, proc_nofail.stderr)
        self.assertTrue(sarif_nofail.exists())
        outputs_nofail = dict(
            line.split("=", 1) for line in gh_out_nofail.read_text(encoding="utf-8").splitlines()
        )
        self.assertEqual(outputs_nofail["regressions"], "wire_limit")

        # rc=2 (invalid base) exits 2 and leaves sarif-file absent.
        sarif_missing = self.root / "my reports" / "never-written.sarif"
        proc_err = subprocess.run(
            ["bash", "-c", script],
            cwd=ROOT,
            env={
                **env,
                "INPUT_BASE": "does-not-exist-ref",
                "INPUT_SARIF_FILE": str(sarif_missing),
            },
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(proc_err.returncode, 2)
        self.assertFalse(sarif_missing.exists())

        # Invalid boolean input exits 2.
        proc_bad_bool = subprocess.run(
            ["bash", "-c", script],
            cwd=ROOT,
            env={**env, "INPUT_FAIL_ON_REGRESSION": "yes"},
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(proc_bad_bool.returncode, 2)
        self.assertIn("must be 'true' or 'false'", proc_bad_bool.stderr)

        # Newline in sarif-file exits 2.
        proc_nl = subprocess.run(
            ["bash", "-c", script],
            cwd=ROOT,
            env={**env, "INPUT_SARIF_FILE": "a.sarif\ninjected=1"},
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(proc_nl.returncode, 2)
        self.assertIn("newline", proc_nl.stderr)

        # Default no-base JSON invocation (fail-on-regression=true with empty base must succeed).
        gh_out2 = self.root / ".github-output-json"
        env2 = {
            **env,
            "GITHUB_OUTPUT": str(gh_out2),
            "INPUT_BASE": "",
            "INPUT_SARIF_FILE": "",
        }
        proc2 = subprocess.run(
            ["bash", "-c", script],
            cwd=ROOT,
            env=env2,
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(proc2.returncode, 0, proc2.stderr)
        parsed = json.loads(proc2.stdout)
        outputs2 = dict(
            line.split("=", 1) for line in gh_out2.read_text(encoding="utf-8").splitlines()
        )
        self.assertEqual(int(outputs2["source-score"]), parsed["source_score"])
        self.assertEqual(outputs2["regressions"], "")
        self.assertEqual(outputs2["sarif-path"], "")
        summary_after_json = summary.read_text(encoding="utf-8")
        self.assertIn("No base", summary_after_json)
        self.assertGreater(len(summary_after_json), len(summary_text))


if __name__ == "__main__":
    unittest.main()
