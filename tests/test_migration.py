import json
import unittest
from pathlib import Path

from scripts import migration

SAVED = json.loads((Path(__file__).resolve().parents[1] / "data/migration.json").read_text())
PARAMS = """
SLOT_PARAMS_200MS: SlotParams = SlotParams {
    cost_tracker_limits: CostTrackerLimits::new(12_000_000, 30_000_000, 50_000_000),
    max_entry_bytes_per_slot: 5_242_880,
};
"""


class MigrationTests(unittest.TestCase):
    def test_saved_file_matches_its_inputs(self):
        inputs = {k: SAVED[k] for k in ("checked_at", "limits", "observed", "deposit_lamports")}
        self.assertEqual(migration.build(inputs), SAVED)

    def test_the_100m_feature_scales_the_short_slot_limit(self):
        scaled = PARAMS + "x.saturating_mul(100).saturating_div(60)"
        self.assertEqual(migration.block_limits(scaled, True), {"compute_units": 50_000_000, "account_compute_units": 20_000_000, "entry_bytes": 5_242_880})
        self.assertEqual(migration.block_limits(PARAMS, False)["compute_units"], 30_000_000)
        with self.assertRaises(ValueError):
            migration.block_limits(PARAMS, True)

    def test_whole_transactions_per_slot_set_the_time(self):
        proof = next(p for p in SAVED["paths"] if p["id"] == "prove" and p["scheme"] == "ML-DSA-44")
        self.assertEqual(proof["per_slot"], 50_000_000 // proof["compute_units"])
        self.assertAlmostEqual(proof["seconds"]["100"][0], -(-1_000_000 // proof["per_slot"]) * 0.2, 1)
        for path in SAVED["paths"]:
            self.assertGreaterEqual(path["seconds"]["25"][2], 4 * path["seconds"]["100"][2] * 0.99)

    def test_transfer_size_matches_the_signed_v2_fixture(self):
        wires = json.loads((Path(__file__).resolve().parents[1] / "compat/wires.json").read_text())
        sizes = {p["scheme"]: p["bytes"] for p in SAVED["paths"] if p["id"] == "transfer"}
        self.assertEqual(sizes, {"ML-DSA-44": min(w["bytes"] for w in wires if w["format"] == "v2"), "FN-DSA-512": 3_898 - 3_734 + 1_565})

    def test_costs_are_what_the_sources_add_up_to(self):
        register, ml, fn = SAVED["paths"][:3]
        # 2,357 create + 150 transfer + 720 signature + 600 write locks + 11 data
        self.assertEqual((register["compute_units"], register["bytes"]), (3_838, 286))
        # Verification plus 3,732 B or 1,563 B of data at 4 B per CU.
        self.assertEqual((ml["compute_units"], fn["compute_units"]), (3_838 + 1_277_217 + 933, 3_838 + 221_085 + 390))
        self.assertEqual(SAVED["sponsored_per_slot"], 20_000_000 // 4_558)


if __name__ == "__main__":
    unittest.main()
