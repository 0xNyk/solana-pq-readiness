import io
import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts import interop_retest


class Response(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class RetestTests(unittest.TestCase):
    def complete_run(self, target, version, passed=None):
        contract = interop_retest.fixture_contract()
        passed = set(contract) if passed is None else passed
        outcomes = [
            {
                "transaction": transaction,
                "format": fmt,
                "result": "passed" if transaction in passed else "failed",
            }
            for transaction, fmt in contract.items()
        ]
        return {
            "package": target["package"],
            "version": version,
            "fixtures": len(outcomes),
            "passed": len(passed),
            "controls_passed": sum(
                row["result"] == "passed" and row["format"] != "v2" for row in outcomes
            ),
            "v2_passed": sum(
                row["result"] == "passed" and row["format"] == "v2" for row in outcomes
            ),
            "outcomes": outcomes,
            "failures": [],
            "complete": True,
            "diagnostics": [],
        }

    def test_targets_are_pinned_to_two_supported_sdk_families(self):
        targets = interop_retest.load_targets()
        self.assertEqual(
            {t["package"] for t in targets}, {"@solana/web3.js", "@solana/kit"}
        )
        self.assertTrue(all(t["baseline"] and t["preview"] for t in targets))

    def test_release_uses_github_metadata_only(self):
        seen = []

        def fetch(request, timeout):
            seen.append(
                (request.full_url, timeout, request.get_header("Authorization"))
            )
            return Response(
                json.dumps(
                    {
                        "tag_name": "v9.0.0",
                        "published_at": "2026-12-26T00:00:00Z",
                        "html_url": "https://github.com/x/y/releases/tag/v9",
                    }
                ).encode()
            )

        got = interop_retest.release(interop_retest.load_targets()[0], fetch)
        self.assertEqual(got["tag"], "v9.0.0")
        self.assertIn("/releases/latest", seen[0][0])
        self.assertEqual(seen[0][1], 20)

    def test_result_keeps_baseline_preview_and_requested_exact_version(self):
        target = interop_retest.load_targets()[0]
        good = lambda t, v, r: self.complete_run(t, v)
        with (
            patch.object(
                interop_retest,
                "release",
                return_value={"tag": "v4", "published_at": None, "url": "https://x"},
            ),
            patch.object(interop_retest, "run_probe", side_effect=good),
            patch.object(interop_retest, "affected_records", return_value=["a/b"]),
            patch.object(
                interop_retest,
                "expected_passes",
                return_value=set(interop_retest.fixture_contract()),
            ),
        ):
            got = interop_retest.result(
                target, ["3.2.1"], release_info={"tag": "v4", "npm_version": "3.2.1"}
            )
        self.assertEqual(
            [x["version"] for x in got["runs"]],
            ["3.2.1", target["baseline"], target["preview"]],
        )
        self.assertFalse(got["regression"])

    def test_exact_retest_leads_require_current_score_and_lockfile_identity(self):
        target = {"package": "@solana/kit"}
        scoreboard = {
            "repos": [
                {
                    "repo": "single/current",
                    "head_sha": "a" * 40,
                    "runtime_status": "UNTESTED",
                    "library_test": {
                        "package": "@solana/kit",
                        "version": "8.6.0",
                        "passed": 0,
                        "fixtures": 4,
                    },
                },
                {
                    "repo": "multiple/current",
                    "head_sha": "b" * 40,
                    "runtime_status": "UNTESTED",
                    "library_test": {
                        "package": "@solana/kit",
                        "version": "8.6.0",
                        "passed": 0,
                        "fixtures": 4,
                    },
                },
                {
                    "repo": "wrong/commit",
                    "head_sha": "c" * 40,
                    "runtime_status": "UNTESTED",
                    "library_test": {
                        "package": "@solana/kit",
                        "version": "8.6.0",
                        "passed": 0,
                        "fixtures": 4,
                    },
                },
            ]
        }
        records = {
            "records": [
                {
                    "repo": "single/current", "commit": "a" * 40,
                    "package": "@solana/kit", "tested_version": "8.6.0",
                    "status": "single", "versions": ["8.6.0"], "path": "pnpm-lock.yaml",
                },
                {
                    "repo": "multiple/current", "commit": "b" * 40,
                    "package": "@solana/kit", "tested_version": "8.6.0",
                    "status": "multiple", "versions": ["7.0.0", "8.6.0"], "path": "pnpm-lock.yaml",
                },
                {
                    "repo": "wrong/commit", "commit": "d" * 40,
                    "package": "@solana/kit", "tested_version": "8.6.0",
                    "status": "single", "versions": ["8.6.0"], "path": "pnpm-lock.yaml",
                },
                {
                    "repo": "removed/repository", "commit": "e" * 40,
                    "package": "@solana/kit", "tested_version": "8.6.0",
                    "status": "single", "versions": ["8.6.0"], "path": "pnpm-lock.yaml",
                },
                {
                    "repo": "single/current", "commit": "a" * 40,
                    "package": "@solana/kit", "tested_version": "8.6.0",
                    "status": "unresolved", "versions": ["8.6.0"], "path": "pnpm-lock.yaml",
                },
            ]
        }
        with (
            patch.object(interop_retest, "SCOREBOARD") as score,
            patch.object(interop_retest, "RESOLVED") as resolved,
        ):
            score.exists.return_value = True
            score.read_text.return_value = json.dumps(scoreboard)
            resolved.exists.return_value = True
            resolved.read_text.return_value = json.dumps(records)
            leads = interop_retest.exact_retest_leads(target, "8.6.0")
            expected = sorted({v for lead in leads for v in lead["versions"]})
            self.assertEqual(interop_retest.locked_versions(target), expected)
        self.assertEqual([lead["repo"] for lead in leads], ["multiple/current", "single/current"])
        self.assertEqual(leads[0]["status"], "multiple")
        self.assertEqual(leads[1]["tested_version"], "8.6.0")

    def test_locked_versions_only_select_exact_builds_once(self):
        locks = [{"versions": ["8.6.0", "latest", "^1", "", None, "8.3.0-beta.2"]},
                 {"versions": ["8.6.0", "8.1.0;command", "8.1.0"]}]
        with patch.object(interop_retest, "current_locks", return_value=locks):
            self.assertEqual(interop_retest.locked_versions({"package": "@solana/kit"}),
                             ["8.1.0", "8.3.0-beta.2", "8.6.0"])

    def test_locked_cli_deduplicates_baseline_latest_and_locked_versions(self):
        target = interop_retest.load_targets()[0]
        with (
            patch.object(sys, "argv", ["interop_retest.py", "--package", target["package"], "--locked"]),
            patch.object(interop_retest, "release", return_value={}),
            patch.object(interop_retest, "npm_latest", return_value=target["baseline"]),
            patch.object(interop_retest, "locked_versions", return_value=["1.2.3", target["baseline"]]),
            patch.object(interop_retest, "run_probe", side_effect=lambda t, v, r: self.complete_run(t, v)),
            patch.object(sys, "stdout", new_callable=io.StringIO) as stdout,
        ):
            interop_retest.main()
        groups = json.loads(stdout.getvalue())["runs"]
        self.assertEqual(len(groups), 1)
        self.assertCountEqual([row["version"] for row in groups[0]["runs"]],
                              ["1.2.3", target["baseline"], target["preview"]])

    def test_result_attaches_version_specific_retest_leads(self):
        target = interop_retest.load_targets()[0]
        with (
            patch.object(interop_retest, "run_probe", side_effect=lambda t, v, r: self.complete_run(t, v)),
            patch.object(interop_retest, "expected_passes", return_value=set()),
            patch.object(interop_retest, "affected_records", return_value=["family/context"]),
            patch.object(interop_retest, "exact_retest_leads", side_effect=lambda _, version: [{"repo": version}]),
        ):
            got = interop_retest.result(target, [], release_info={"npm_version": "3.2.1"})
        self.assertEqual(got["affected_repositories"], ["family/context"])
        self.assertEqual([run["exact_retest_leads"] for run in got["runs"]], [[{"repo": run["version"]}] for run in got["runs"]])

    def test_latest_or_pinned_preview_losing_a_fixture_is_a_regression(self):
        target = interop_retest.load_targets()[1]
        contract = interop_retest.fixture_contract()
        legacy = next(key for key, fmt in contract.items() if fmt == "legacy")
        v2 = next(key for key, fmt in contract.items() if fmt == "v2")

        def run(_, version, __):
            passed = {legacy, v2}
            if version == target["preview"]:
                passed = {legacy}
            if version == "9.0.0":
                passed = {legacy}
            return self.complete_run(target, version, passed)

        with (
            patch.object(interop_retest, "run_probe", side_effect=run),
            patch.object(interop_retest, "expected_passes", return_value={legacy, v2}),
            patch.object(interop_retest, "affected_records", return_value=[]),
        ):
            got = interop_retest.result(
                target, [], release_info={"tag": "v9", "npm_version": "9.0.0"}
            )
        self.assertTrue(got["regression"])
        self.assertEqual(
            {row["comparison"] for row in got["regressions"]}, {"stable", "preview"}
        )

    def test_missing_pinned_reference_cannot_silently_remove_a_gate(self):
        with patch.object(interop_retest, "RESULTS") as results:
            results.read_text.return_value = '{"tests":[]}'
            with self.assertRaisesRegex(ValueError, "reference results"):
                interop_retest.load_targets()

    def test_only_exact_package_versions(self):
        for version in ("latest", "1", "^1.2.3", "file:path", "1.0.0\n"):
            with self.assertRaises(ValueError):
                interop_retest.run_probe(interop_retest.load_targets()[1], version)

    def test_incomplete_probe_is_distinct_from_a_fixture_failure(self):
        target = interop_retest.load_targets()[1]
        with patch.object(
            interop_retest,
            "run_probe",
            side_effect=lambda t, v, r: {"version": v, "fixtures": 0},
        ):
            got = interop_retest.result(
                target, [], release_info={"npm_version": "9.0.0"}
            )
        self.assertIn("9.0.0", got["incomplete"])
        self.assertFalse(got["regression"])

    def test_validate_run_rejects_missing_or_substituted_fixture_output(self):
        target = interop_retest.load_targets()[0]
        run = self.complete_run(target, "3.2.1")
        run["outcomes"].pop()
        checked = interop_retest.validate_run(target, "3.2.1", run)
        self.assertFalse(checked["complete"])
        self.assertIn("every saved wire", " ".join(checked["diagnostics"]))

        run = self.complete_run(target, "3.2.1")
        run["outcomes"][0]["format"] = "v2"
        checked = interop_retest.validate_run(target, "3.2.1", run)
        self.assertFalse(checked["complete"])
        self.assertIn("format", " ".join(checked["diagnostics"]))

    def test_malformed_identity_cannot_replace_the_requested_baseline(self):
        target = interop_retest.load_targets()[0]
        version = target["baseline"]
        for field, value in (
            ("version", "0.0.0"),
            ("package", "wrong"),
            ("fixtures", False),
        ):
            checked = interop_retest.validate_run(
                target, version, {**self.complete_run(target, version), field: value}
            )
            self.assertFalse(checked["complete"])
            self.assertEqual(checked["version"], version)
            self.assertEqual(interop_retest.passed_fixtures(checked), set())
        bad = self.complete_run(target, version)
        bad["outcomes"][0]["transaction"] = []
        self.assertFalse(interop_retest.validate_run(target, version, bad)["complete"])

    def test_reviewed_exact_release_passes_are_compared(self):
        target = interop_retest.load_targets()[0]
        transaction = next(iter(interop_retest.fixture_contract()))
        calls = []

        def reviewed(_, version):
            calls.append(version)
            return {transaction} if version == "3.2.1" else set()

        with (
            patch.object(interop_retest, "reviewed_passes", side_effect=reviewed),
            patch.object(interop_retest, "expected_passes", return_value=set()),
            patch.object(interop_retest, "affected_records", return_value=[]),
            patch.object(
                interop_retest,
                "run_probe",
                side_effect=lambda t, v, r: self.complete_run(t, v),
            ),
        ):
            got = interop_retest.result(
                target,
                [],
                release_info={"npm_version": "3.2.1"},
            )
        self.assertFalse(got["regression"])
        self.assertIn("3.2.1", calls)

    def test_probe_install_is_isolated_and_disables_package_scripts(self):
        calls = []

        class Done:
            returncode = 0
            stdout = json.dumps(
                RetestTests().complete_run(interop_retest.load_targets()[1], "1.0.0")
            )
            stderr = ""

        def runner(args, **kwargs):
            calls.append((args, kwargs))
            return Done()

        got = interop_retest.run_probe(
            interop_retest.load_targets()[1], "1.0.0", runner
        )
        self.assertEqual(got["passed"], len(interop_retest.fixture_contract()))
        self.assertIn("--ignore-scripts", calls[0][0])
        self.assertNotIn("GITHUB_TOKEN", calls[0][1]["env"])
        self.assertTrue(calls[0][1]["cwd"] != ROOT)

    def test_web3_legacy_pin_is_required_only_for_the_affected_build(self):
        target = next(t for t in interop_retest.load_targets() if t["package"] == "@solana/web3.js")
        run = self.complete_run(target, "1.87.6")
        self.assertFalse(interop_retest.validate_run(target, "1.87.6", run)["complete"])
        run["installPin"] = "rpc-websockets@7.5.1"
        self.assertTrue(interop_retest.validate_run(target, "1.87.6", run)["complete"])
        run["version"] = "1.98.4"
        self.assertFalse(interop_retest.validate_run(target, "1.98.4", run)["complete"])

    def test_missing_module_diagnosis_survives_a_long_node_stack(self):
        install = subprocess.CompletedProcess([], 0)
        error = "Error: Cannot find module 'reader'\n" + "    at loader\n" * 50
        failure = subprocess.CompletedProcess([], 1, stderr=error)
        calls = iter([install, failure])
        run = interop_retest.run_probe(
            interop_retest.load_targets()[0], "1.0.0", lambda *a, **kw: next(calls)
        )
        self.assertFalse(run["complete"])
        self.assertIn("Cannot find module 'reader'", run["diagnostics"][0])

    def test_probe_timeout_and_non_json_are_incomplete_with_diagnostics(self):
        target = interop_retest.load_targets()[1]

        def timeout(*_, **__):
            raise subprocess.TimeoutExpired("npm", 120)

        run = interop_retest.run_probe(target, "1.0.0", timeout)
        self.assertFalse(run["complete"])
        self.assertIn("unavailable", run["diagnostics"][0])

        class Done:
            returncode = 0
            stderr = ""
            stdout = "not-json"

        run = interop_retest.run_probe(target, "1.0.0", lambda *_, **__: Done())
        self.assertFalse(run["complete"])
        self.assertIn("invalid probe JSON", run["diagnostics"][0])


if __name__ == "__main__":
    unittest.main()
