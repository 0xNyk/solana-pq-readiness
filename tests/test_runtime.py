import json
import unittest
from verification import runtime, check


class ParserScoreTests(unittest.TestCase):
    def setUp(self):
        self.results = json.loads((runtime.COMPAT / "results.json").read_text())
        self.wires = json.loads((runtime.COMPAT / "wires.json").read_text())

    def test_only_stable_versions_fail(self):
        failures = runtime.collect(self.results, self.wires)
        self.assertEqual(failures["anza-xyz/kit"]["versions"], ["8.7.0"])
        self.assertEqual(
            failures["solflare-wallet/solflare-sdk"]["decoder"], "web3.js 1.99.0"
        )
        for r in self.results["tests"]:
            if r["sdk"] == "@solana/kit" and r["version"] == "8.7.0":
                r["result"] = "ok"
        self.assertNotIn("anza-xyz/kit", runtime.collect(self.results, self.wires))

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

    def test_cap_never_raises_low_scores_or_changes_unmapped_projects(self):
        fields = runtime.score_fields("anza-xyz/kit", {"check": {"points": 20}})
        self.assertEqual(fields["score"], 20)
        fields = runtime.score_fields(
            "example/no-probe", {n: {"points": 20} for n in range(5)}
        )
        self.assertEqual(fields, {"score": 100, "grade": "BROAD"})

    def test_snapshot_rejects_missing_evidence_and_uncapped_total(self):
        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        r = next(r for r in rows if r["repo"] == "solflare-wallet/solflare-sdk")
        self.assertEqual((r["source_score"], r["score"]), (100, 40))
        r["score"], r["grade"] = 100, "BROAD"
        with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
            check.verify_snapshot(
                "scoreboard", dict(repos=[r], total_repos=1, avg_score=100)
            )
        del r["v2_failure"]
        with self.assertRaisesRegex(ValueError, "V2 evidence"):
            check.propositions("scoreboard", r)
