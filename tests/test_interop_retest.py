import io
import json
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
        good = lambda t, v, r: {
            "version": v,
            "passed": 4,
            "controls_passed": 3,
            "v2_passed": 1,
            "outcomes": [{"transaction": "x", "result": "passed"}],
        }
        with (
            patch.object(
                interop_retest,
                "release",
                return_value={"tag": "v4", "published_at": None, "url": "https://x"},
            ),
            patch.object(interop_retest, "run_probe", side_effect=good),
            patch.object(interop_retest, "affected_records", return_value=["a/b"]),
            patch.object(interop_retest, "expected_passes", return_value={"x"}),
        ):
            got = interop_retest.result(
                target, ["3.2.1"], release_info={"tag": "v4", "npm_version": "3.2.1"}
            )
        self.assertEqual(
            [x["version"] for x in got["runs"]],
            ["3.2.1", target["baseline"], target["preview"]],
        )
        self.assertFalse(got["regression"])

    def test_latest_or_pinned_preview_losing_a_fixture_is_a_regression(self):
        target = interop_retest.load_targets()[1]

        def run(_, version, __):
            passed = {"legacy", "v2a"}
            if version == target["preview"]:
                passed = {"legacy"}
            if version == "9.0.0":
                passed = {"legacy"}
            return {
                "version": version,
                "passed": len(passed),
                "controls_passed": 1,
                "v2_passed": int("v2a" in passed),
                "outcomes": [{"transaction": x, "result": "passed"} for x in passed],
            }

        with (
            patch.object(interop_retest, "run_probe", side_effect=run),
            patch.object(
                interop_retest, "expected_passes", return_value={"legacy", "v2a"}
            ),
            patch.object(interop_retest, "affected_records", return_value=[]),
        ):
            got = interop_retest.result(
                target, [], release_info={"tag": "v9", "npm_version": "9.0.0"}
            )
        self.assertTrue(got["regression"])
        self.assertEqual(
            {row["comparison"] for row in got["regressions"]}, {"stable", "preview"}
        )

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

    def test_probe_install_is_isolated_and_disables_package_scripts(self):
        calls = []

        class Done:
            returncode = 0
            stdout = '{"package":"@solana/kit","version":"1","fixtures":4,"passed":4,"failures":[]}'
            stderr = ""

        def runner(args, **kwargs):
            calls.append((args, kwargs))
            return Done()

        got = interop_retest.run_probe(
            interop_retest.load_targets()[1], "1.0.0", runner
        )
        self.assertEqual(got["passed"], 4)
        self.assertIn("--ignore-scripts", calls[0][0])
        self.assertNotIn("GITHUB_TOKEN", calls[0][1]["env"])
        self.assertTrue(calls[0][1]["cwd"] != ROOT)


if __name__ == "__main__":
    unittest.main()
