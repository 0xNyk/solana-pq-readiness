import base64
import importlib.util
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if all(map(importlib.util.find_spec, ("numpy", "requests"))):
    sys.path.insert(0, str(ROOT / "replay"))
    import fees
else:
    fees = None
SAVED = json.loads((ROOT / "replay/fees.json").read_text())
# The site's inspector is tested against the same file.
FIXTURE = json.loads((ROOT / "tests/fixtures/requested-costs.json").read_text())


class SavedFeeTests(unittest.TestCase):
    def test_bigger_signatures_and_blocks_cost_more(self):
        for limit in ("50", "100"):
            for kind in SAVED["kinds"]:
                times = [SAVED["schemes"][s][limit][kind]["times"] for s in ("FN-DSA-512", "ML-DSA-44", "SLH-DSA-128s")]
                self.assertEqual(times, sorted(times))
                self.assertTrue(all(t == sorted(t) and t[0] >= 1 for t in times))
        for scheme in SAVED["schemes"].values():
            self.assertLess(scheme["50"]["all"]["times"][0], scheme["100"]["all"]["times"][0])
            self.assertLess(scheme["times_10_mib"][0], scheme["50"]["all"]["times"][0])
        low, high = SAVED["times_p50_range"]
        self.assertTrue(low <= SAVED["schemes"]["ML-DSA-44"]["50"]["all"]["times"][0] <= high)
        self.assertAlmostEqual(sum(v["share_pct"] for k, v in SAVED["kinds"].items() if k != "all"), 100, delta=0.3)


@unittest.skipIf(fees is None, "needs numpy and requests")
class FeeModelTests(unittest.TestCase):
    def test_saved_summary_matches_the_saved_rows(self):
        summary = json.loads(json.dumps(fees.summarize(fees.load())))
        self.assertEqual(summary, {k: SAVED[k] for k in summary})

    def test_priority_by_hand(self):
        import numpy as np
        # One signer, a 200 B message, 300 B today, no priority fee and 10,000 units requested in total.
        row = [[7, i, 1, 0, 300, 200, 1, 1, 0, 0, 9000, 100, 10_000, 1000, 0] for i in range(2)]
        row[1][-1] = 5_000  # creates an account
        sample = fees.Sample(np.array(row))
        # 50M units over 5 MiB price a byte at 9.53 units, and a new account byte at one.
        self.assertEqual(sample.cost(sample.bytes).tolist(), [10_000 + 2_861, 15_000 + 2_861])
        self.assertEqual(sample.cost(sample.sizes("ML-DSA-44")).tolist(), [10_000 + 37_517, 15_000 + 37_517])
        self.assertEqual(sample.reward.tolist(), [2500, 2500])

    def test_costs_worked_out_by_hand(self):
        for name, case in FIXTURE["by_hand"].items():
            raw = base64.b64decode(case["wire"])
            d = fees.replay.decode_wire_transaction(raw)
            r = fees.requested(d, raw)
            self.assertEqual([r["cost"], fees.allocated(d), r["fee"], r["signatures"]], [case[k] for k in ("cost", "new_data", "fee", "signatures")], name)

    def test_requested_costs_match_the_fixture(self):
        found = {}
        for signature, example in json.loads((ROOT / "public/replay-examples.json").read_text()).items():
            raw = base64.b64decode(example["transaction"])
            d = fees.replay.decode_wire_transaction(raw)
            found[signature] = [fees.requested(d, raw)["cost"], fees.allocated(d)]
        self.assertEqual(found, FIXTURE["examples"])

    def test_rows_must_match_what_the_chain_charged(self):
        # It asks for 1,000 units and two pages, uses 400 and one page, and pays 2 lamports a unit on top of 5,000.
        case = FIXTURE["by_hand"]["limit, price and loaded data"]
        meta = {"fee": 7000, "computeUnitsConsumed": 400, "costUnits": 1024 + 400 + 8, "err": None, "loadedAddresses": {}, "preBalances": [9000, 1], "postBalances": [2000, 1]}
        tx = {"transaction": [case["wire"], "base64"], "version": "legacy", "meta": meta}
        row = dict(zip(fees.FIELDS, fees.measure(5, 2, tx, True)))
        self.assertEqual([row[k] for k in ("slot", "index", "random", "priority_fee", "compute_limit", "compute_used", "requested_cost")], [5, 2, 1, 2000, 1000, 400, 2040])
        for wrong in ({"fee": 7001}, {"costUnits": 1433}, {"costUnits": 1416}):
            with self.assertRaises(ValueError): fees.measure(5, 2, {**tx, "meta": {**meta, **wrong}}, True)

    def test_rank_drop_by_hand(self):
        import numpy as np
        # Three transactions with equal pay fill the block. The cheapest one doubles its cost and falls behind one of them.
        rows = [[7, i, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, cost, 20_000_000, 0] for i, cost in enumerate((100_000, 150_000, 300_000))]
        sample = fees.Sample(np.array(rows))
        drop = sample.drop(np.array([100_000 * fees.ENTRY_BYTES // fees.BLOCK_COST, 0, 0]))
        self.assertEqual([round(v, 1) for v in drop], [33.3, 0, 0])


if __name__ == "__main__": unittest.main()
