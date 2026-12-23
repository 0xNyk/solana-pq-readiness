import importlib.util
import json
import sys
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
if all(map(importlib.util.find_spec, ("numpy", "requests"))):
    sys.path.insert(0, str(ROOT / "replay"))
    import inclusion
else:
    inclusion = None
SAVED = json.loads((ROOT / "replay/inclusion.json").read_text())


class SavedInclusionTests(unittest.TestCase):
    def test_results_follow_the_rules(self):
        for table in SAVED["results"].values():
            for share, worlds in table.items():
                # Without a price on size, a partial switch changes nothing while the block has bytes to spare.
                if share != "100": self.assertEqual(*worlds["old_rule"]["all"])
                self.assertLess(worlds["new_rule"]["all"][1], worlds["new_rule"]["all"][0])
                self.assertLess(worlds["less_compute"]["all"][1], worlds["less_compute_today"]["all"][1])
        before, after = SAVED["results"]["2"]["10"]["new_rule"]["all"]
        low, high = SAVED["ranges_at_2x"]["10"]["new_rule"]
        self.assertTrue(low <= after - before <= high < 0)
        # The page says small calls keep their place, and that a tighter request stops helping when all do it.
        self.assertLess(abs(SAVED["results"]["2"]["10"]["new_rule"]["small"][1] - SAVED["results"]["2"]["10"]["new_rule"]["small"][0]), 1)
        # A larger data limit removes nearly all of the loss in a 100M block.
        small, large = (SAVED["variants"][v]["100"]["new_rule"] for v in ("100M block", "100M block with 10 MiB of data"))
        self.assertGreater(small[0] - small[1], 25)
        self.assertLess(large[0] - large[1], 1)
        for demand in ("1.25", "1.5"):
            self.assertLess(*reversed(SAVED["results"][demand]["100"]["less_compute"]["all"]))


@unittest.skipIf(inclusion is None, "needs numpy and requests")
class FillTests(unittest.TestCase):
    def land(self, rank, requested, charged=None, sizes=None, allocated=None, accounts=None, arrive=None, steps=1, **options):
        import numpy as np
        n = len(rank)
        landed, used, sent = inclusion.fill_block(rank, np.array(arrive or [0.0] * n), requested, charged or requested, sizes or [200] * n, allocated or [0] * n, accounts or [[]] * n, steps=steps, **options)
        return landed.tolist(), used, sent

    def test_rank_decides_when_compute_runs_out(self):
        landed, used, _ = self.land([1, 3, 2], [20_000_000, 30_000_000, 20_000_000])
        self.assertEqual((landed, used), ([False, True, True], 50_000_000))

    def test_unused_compute_goes_to_later_transactions(self):
        # Each asks for 20M and uses 5M. One step holds two of them. Four steps fit all four, 80M asked for in a 50M block.
        many = dict(rank=[4, 3, 2, 1], requested=[20_000_000] * 4, charged=[5_000_000] * 4)
        self.assertEqual(self.land(**many)[0], [True, True, False, False])
        self.assertEqual(self.land(**many, steps=4, pace=1)[0], [True] * 4)

    def test_budget_is_released_over_the_first_150_ms(self):
        # A third of the block is free after 50 ms, all of it after 150 ms, and later arrivals find it full.
        ten = dict(rank=list(range(12, 0, -1)), requested=[5_000_000] * 12, steps=4)
        self.assertEqual(sum(self.land(**ten)[0]), 10)
        late = [0.0] * 11 + [0.8]
        self.assertFalse(self.land(**{**ten, "rank": list(range(1, 13))}, arrive=late)[0][11])
        self.assertTrue(self.land(**{**ten, "rank": list(range(1, 13))}, arrive=late, pace=1)[0][11])

    def test_ties_go_to_the_first_to_arrive(self):
        self.assertEqual(self.land([1, 1], [40_000_000] * 2, arrive=[0.2, 0.1])[0], [False, True])

    def test_rejected_transactions_wait_for_the_next_slot(self):
        # The second one misses the account limit while the first runs, and is not tried again in this block.
        landed, *_ = self.land([2, 1], [15_000_000] * 2, charged=[1_000_000] * 2, accounts=[[7], [7]], steps=4, pace=0.25)
        self.assertEqual(landed, [True, False])

    def test_an_account_gets_unused_compute_back(self):
        landed, *_ = self.land([2, 1], [15_000_000] * 2, charged=[1_000_000] * 2, accounts=[[7], [7]], arrive=[0.0, 1.0], steps=4)
        self.assertEqual(landed, [True, True])

    def test_rank_counts_size_and_new_accounts(self):
        import numpy as np
        from types import SimpleNamespace
        pool = SimpleNamespace(reward=np.array([2500]), allocated=np.array([165]))
        rank = lambda sized, limit=50_000_000, *size: int(inclusion.Pool.rank(pool, np.array([0]), np.array([10_000]), np.array([1000]), sized, limit, *size)[0])
        self.assertEqual(rank(False), 2_500_000_000 // 10_001)
        self.assertEqual(rank(True), 2_500_000_000 // (10_000 + 165 + 9536 + 1))
        self.assertEqual(rank(True, 100_000_000), 2_500_000_000 // (10_000 + 330 + 19073 + 1))
        self.assertEqual(rank(True, 100_000_000, 2 * inclusion.fees.ENTRY_BYTES), 2_500_000_000 // (10_000 + 330 + 9536 + 1))

    def test_one_account_cannot_take_over_20m(self):
        landed, *_ = self.land([3, 2, 1], [10_100_000] * 3, accounts=[[7], [7], [8]])
        self.assertEqual(landed, [True, False, True])

    def test_bytes_and_new_accounts_have_their_own_limits(self):
        limit = inclusion.fees.ENTRY_BYTES
        self.assertEqual(self.land([2, 1], [1000] * 2, sizes=[limit - 300, 300])[0], [True, False])
        self.assertEqual(self.land([2, 1], [1000] * 2, allocated=[40_000_000, 20_000_000])[0], [True, False])
        self.assertEqual(self.land([2, 1], [1000] * 2, sizes=[limit - 300, 300], entry_bytes=2 * limit)[0], [True, True])
        # Only half of the bytes are free at the halfway step, so the second waits and a better one takes its place.
        half = limit // 2 - 100
        self.assertEqual(self.land([2, 1, 3], [1000] * 3, sizes=[half] * 3, arrive=[0.0, 0.0, 1.0], steps=2, pace=1)[0], [True, False, True])

    def test_late_transactions_miss_nothing_they_can_afford(self):
        self.assertEqual(self.land([1, 2], [1000] * 2, arrive=[0.0, 1.0], steps=4)[0], [True, True])

    def pool(self):
        """Two blocks of two transactions. Each payer sends one, and half a block of compute pays for one."""
        import numpy as np
        pool = object.__new__(inclusion.Pool)
        pool.payer, pool.block = np.arange(4), np.array([0, 0, 1, 1])
        pool.kind, pool.allocated = np.zeros(4, int), np.zeros(4, int)
        pool.accounts = [[]] * 4
        pool.requested, pool.charged, pool.less = np.full(4, 25_000_000), np.full(4, 25_000_000), np.full(4, 5_000_000)
        pool.reward, pool.old, pool.new = np.array([4, 3, 2, 1]) * 10**6, np.full(4, 200), np.full(4, 4000)
        return pool

    def test_each_comparison_changes_one_thing(self):
        import numpy as np
        pool, calls, real = self.pool(), [], inclusion.fill_block
        def spy(rank, arrive, requested, charged, sizes, *rest):
            calls.append((rank, requested, sizes)); return real(rank, arrive, requested, charged, sizes, *rest)
        with mock.patch.object(inclusion, "fill_block", spy):
            out = pool.trial(0, 2, 0, waiting=True)
        runs = dict(zip(inclusion.WORLDS, calls[-len(inclusion.WORLDS):]))  # everyone switches
        asked = {w: set(r[1]) for w, r in runs.items()}
        sizes = {w: set(r[2]) for w, r in runs.items()}
        self.assertEqual(asked, {"old_rule": {25_000_000}, "new_rule": {25_000_000}, "less_compute": {5_000_000}, "less_compute_today": {5_000_000}})
        self.assertEqual(sizes, {"old_rule": {4000}, "new_rule": {4000}, "less_compute": {4000}, "less_compute_today": {200}})
        # The two baselines keep every request and size, and only the second one ranks by size.
        self.assertEqual([(set(r), set(z)) for _, r, z in calls[:2]], [({25_000_000}, {200})] * 2)
        self.assertGreater(calls[0][0][0], calls[1][0][0])
        self.assertEqual(out[2, 1].sum(0).tolist(), [4, 2, 2])

    def test_a_trial_uses_its_own_data_limit(self):
        pool, limit = self.pool(), inclusion.fees.ENTRY_BYTES
        pool.requested = pool.charged = pool.less = pool.requested // 25
        pool.old[:] = pool.new[:] = limit // 2 - 100
        landed = lambda **o: pool.trial(0, 0.07, 0, waiting=True, **o)[2, 1].sum(0).tolist()
        self.assertEqual(landed(), [4, 2, 2])
        self.assertEqual(landed(entry_bytes=2 * limit), [4, 4, 4])

    def test_a_redrawn_set_of_blocks_uses_only_those_blocks(self):
        pool, seen, real = self.pool(), [], inclusion.fill_block
        def spy(rank, *rest):
            seen.append(rank); return real(rank, *rest)
        with mock.patch.object(inclusion, "fill_block", spy):
            pool.trial(0, 2, 0, waiting=True, sample=[1, 1])
        self.assertEqual(len(set(seen[0])), 2)
        self.assertEqual(max(seen[0]), 2 * 10**12 // 25_000_001)

    def test_saved_results_match_the_model(self):
        with inclusion.ProcessPoolExecutor(4) as pool:
            table = inclusion.table(pool, SAVED["blocks"], 2)
        self.assertEqual(json.loads(json.dumps(table)), SAVED["results"]["2"])


if __name__ == "__main__": unittest.main()
