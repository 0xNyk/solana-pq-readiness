import json
import unittest
from copy import deepcopy
from unittest.mock import patch

from compat.run import check_boundaries
from verification import check, runtime


class ParserScoreTests(unittest.TestCase):
    def setUp(self):
        self.results = json.loads((runtime.COMPAT / "results.json").read_text())
        self.wires = json.loads((runtime.COMPAT / "wires.json").read_text())

    def test_boundary_matrix_matches_exact_locked_builds_and_sizes(self):
        rows = json.loads((runtime.COMPAT / "boundaries.json").read_text())["tests"]
        check_boundaries(rows)
        for invalid in [
            rows[:-1],
            rows + [rows[0]],
            [dict(r, version="0.0.0") for r in rows],
            [dict(rows[0], boundary="unrecognized"), *rows[1:]],
            [dict(rows[0], bytes=8189), *rows[1:]],
        ]:
            with self.assertRaises(ValueError):
                check_boundaries(invalid)

    def test_all_rows_have_verified_breakdowns(self):
        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        measured = set()
        for row in rows:
            expected = runtime.score_fields(row["repo"], row["checks"])
            self.assertEqual({key: row[key] for key in expected}, expected)
            if row["runtime_status"] != "PASSED":
                self.assertLessEqual(row["score"], 70)
                self.assertNotEqual(row["grade"], "BROAD")
            if row["runtime_status"] != "UNTESTED":
                measured.add(row["repo"].lower())
        self.assertEqual(measured, set(runtime.PACKAGES))
        self.assertEqual(
            runtime.runtime_fields("example/not-in-compat")["runtime_status"],
            "UNTESTED",
        )
        fields = runtime.score_fields(
            "example/not-in-compat", {name: {"points": 20} for name in range(5)}
        )
        self.assertEqual(fields["source_score"], 100)
        self.assertEqual(fields["score"], 70)
        self.assertEqual(fields["grade"], "MODERATE")

    def test_newest_stable_build_must_pass_on_its_own(self):
        versions = [
            ("1.9.0", "ok"),
            ("1.10.0", "cannot read"),
            ("2.0.0-experimental", "ok"),
        ]
        fixtures = [w["transaction"] for w in self.wires if w["format"] == "v2"]
        self.results["tests"] = [
            {"sdk": "example", "version": v, "transaction": tx, "result": result}
            for v, result in versions
            for tx in fixtures
        ]
        with patch.object(runtime, "PACKAGES", {"example/client": "example"}):
            evidence = runtime.collect(self.results, self.wires)["example/client"]
            self.assertEqual(evidence["version"], "1.10.0")
            self.assertEqual(evidence["unreadable"], len(fixtures))
            for outcome in ("read only", "different bytes", "blind signing", "ok"):
                self.results["tests"][len(fixtures)]["result"] = outcome
                measurements = runtime.collect(self.results, self.wires)
                with patch.object(runtime, "measurements", return_value=measurements):
                    fields = runtime.score_fields(
                        "example/client", {n: {"points": 20} for n in range(5)}
                    )
                    self.assertEqual(
                        (
                            fields["runtime_status"],
                            fields["runtime_points"],
                            fields["score"],
                        ),
                        ("PARTIAL", 0, 70),
                    )

    def test_untested_perfect_source_cannot_claim_runtime_credit(self):
        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        row = next(
            r
            for r in rows
            if r["source_score"] == 100 and r["runtime_status"] == "UNTESTED"
        )
        row.update(score=100, grade="BROAD", runtime_points=30)
        with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
            check.verify_snapshot(
                "scoreboard", {"repos": [row], "total_repos": 1, "avg_score": 100}
            )
        row["runtime_status"] = "PASSED"
        with self.assertRaisesRegex(ValueError, "V2 evidence"):
            check.propositions("scoreboard", row)

    def test_incomplete_or_duplicate_results_stop_scoring(self):
        fixture = next(w["transaction"] for w in self.wires if w["format"] == "v2")
        tests = self.results["tests"]
        sample = next(
            r for r in tests if r["sdk"] == "gill" and r["transaction"] == fixture
        )
        tests.remove(sample)
        with self.assertRaisesRegex(ValueError, "missing V2"):
            runtime.collect(self.results, self.wires)
        tests.extend([sample, sample])
        with self.assertRaisesRegex(ValueError, "duplicate V2"):
            runtime.collect(self.results, self.wires)

    def test_failure_ceiling_never_raises_a_low_score(self):
        fields = runtime.score_fields("anza-xyz/kit", {"check": {"points": 20}})
        self.assertEqual(fields["score"], 14)
        fields = runtime.score_fields(
            "example/no-probe", {n: {"points": 20} for n in range(5)}
        )
        self.assertEqual(fields["score"], 70)
        self.assertEqual(fields["runtime_status"], "UNTESTED")

    def test_complete_stable_pass_receives_runtime_points(self):
        evidence = {
            "package": "@solana/kit",
            "versions": ["8.7.0"],
            "version": "8.7.0",
            "fixtures": 4,
            "passed": 4,
            "unreadable": 0,
            "tested_at": "2026-12-23T01:43+00:00",
        }
        with patch.object(
            runtime, "measurements", return_value={"anza-xyz/kit": evidence}
        ):
            fields = runtime.score_fields(
                "anza-xyz/kit", {name: {"points": 20} for name in range(5)}
            )
        self.assertEqual(fields["runtime_status"], "PASSED")
        self.assertEqual(
            (fields["source_points"], fields["runtime_points"], fields["score"]),
            (70, 30, 100),
        )

        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        row = next(r for r in rows if r["repo"] == "solflare-wallet/solflare-sdk")
        for passed, status, score in [(4, "PASSED", 100), (3, "PARTIAL", 70)]:
            probe = dict(row["runtime_evidence"], passed=passed, unreadable=0)
            with patch.object(
                runtime, "measurements", return_value={row["repo"]: probe}
            ):
                row.pop("v2_failure", None)
                row.update(runtime.score_fields(row["repo"], row["checks"]))
                self.assertEqual((row["runtime_status"], row["score"]), (status, score))
                check.verify_snapshot(
                    "scoreboard", {"repos": [row], "total_repos": 1, "avg_score": score}
                )

    def test_invalid_fixture_metadata_fails_closed(self):
        wires = deepcopy(self.wires)
        fixture = next(w for w in wires if w["format"] == "v2")
        fixture["bytes"] += 1
        with self.assertRaisesRegex(ValueError, "Invalid V2 fixture metadata"):
            runtime.collect(self.results, wires)

    def test_missing_timezone_fails_closed(self):
        results = deepcopy(self.results)
        results["tested_at"] = results["tested_at"].replace("+00:00", "")
        with self.assertRaisesRegex(ValueError, "Missing test timezone"):
            runtime.collect(results, self.wires)

    def test_snapshot_rejects_missing_evidence_and_uncapped_total(self):
        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        r = next(r for r in rows if r["repo"] == "solflare-wallet/solflare-sdk")
        self.assertEqual((r["source_score"], r["score"]), (100, 40))
        r["score"], r["grade"] = 100, "BROAD"
        with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
            check.verify_snapshot(
                "scoreboard", {"repos": [r], "total_repos": 1, "avg_score": 100}
            )
        del r["v2_failure"]
        with self.assertRaisesRegex(ValueError, "V2 evidence"):
            check.propositions("scoreboard", r)
