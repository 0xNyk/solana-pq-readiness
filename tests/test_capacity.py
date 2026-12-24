import importlib.util
import json
import sys
import unittest
from pathlib import Path

if all(map(importlib.util.find_spec, ("numpy", "requests"))):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "replay"))
    import capacity
else:
    capacity = None
SAVED = json.loads((Path(__file__).resolve().parents[1] / "replay/capacity.json").read_text())


class SavedCapacityTests(unittest.TestCase):
    def test_kept_throughput_falls_with_compute_and_rises_with_data(self):
        for scheme in SAVED["schemes"].values():
            for kept in scheme["kept"].values():
                self.assertEqual(kept, sorted(kept, reverse=True))
            agave, firedancer, old = (scheme["kept"][k] for k in ("agave", "firedancer", "agave-old"))
            self.assertTrue(all(a <= b <= c for a, b, c in zip(agave, firedancer, old)))
            self.assertTrue(all(a <= b for a, b in zip(old, scheme["kept"]["agave-proposed"])))
            low, high = scheme["kept_at_100m_range"]
            self.assertTrue(low <= agave[-1] <= high)
        self.assertEqual(sum(SAVED["full_blocks_by_day"]), SAVED["full_blocks"])


@unittest.skipIf(capacity is None, "needs numpy and requests")
class CapacityModelTests(unittest.TestCase):
    def test_firedancer_limit_matches_its_formula_by_hand(self):
        # 512 FEC sets less 1 first, 3 last and 2 reserved leave 253 batches of 61,624 - 4,144 B.
        self.assertEqual(capacity.firedancer_bytes(4096), 253 * 57_480)
        # The default 8,000 KiB is 6,809 shreds or 212 sets, which leave 103 batches of 61,624 - 8,240 B.
        self.assertEqual(capacity.FIREDANCER_SHREDS, 6_809)
        self.assertEqual(capacity.LEADERS[2]["bytes"], 103 * 53_384)
        # The proposed Agave limit is 508 sets of 30,816 B.
        self.assertEqual(capacity.LEADERS[3]["bytes"], 508 * 30_816)

    def test_saved_summary_matches_the_saved_rows(self):
        summary = json.loads(json.dumps(capacity.summarize(capacity.load())))
        self.assertEqual(summary, {k: SAVED[k] for k in summary})

    def test_one_full_block(self):
        import numpy as np
        # 500 single-signer transactions that fill 50M units exactly.
        table = np.array([[10, i, 300, 1, 200, i, 100_000] for i in range(500)])
        sample = capacity.Sample(table, (0, 69))
        self.assertEqual(list(sample.full), [0])
        need = sample.density(sample.sizes("ML-DSA-44"))[0] * 100e6
        self.assertAlmostEqual(need, 1000 * (200 + 3734 + 56))
        self.assertEqual(capacity.kept(need, need / 2), 0.5)
        self.assertEqual(capacity.kept(need, need * 2), 1)


if __name__ == "__main__": unittest.main()
