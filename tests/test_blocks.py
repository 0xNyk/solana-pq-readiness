import csv
import gzip
import importlib.util
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "replay"
HAS_NUMPY = importlib.util.find_spec("numpy") and importlib.util.find_spec("requests")


@unittest.skipUnless(HAS_NUMPY, "needs numpy and requests")
class BlocksTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        sys.path.insert(0, str(ROOT))
        import blocks

        cls.blocks = blocks

    def decoded(self, **changes):
        keys = [bytes([1]) * 32, bytes([2]) * 32, self.blocks.CB, bytes([3]) * 32]
        limit = {"program_id_index": 2, "account_indexes": [], "data": b"\x02" + bytes(4)}
        call = {"program_id_index": 3, "account_indexes": [0, 1], "data": b"abc"}
        return {"version": 0, "static_keys": keys, "instructions": [limit, call], "num_required_signatures": 1,
                "num_readonly_signed": 0, "num_readonly_unsigned": 2, **changes}

    def test_moves_compute_budget_and_lookup_addresses_into_the_message(self):
        writable, readonly = bytes([4]) * 32, bytes([5]) * 32
        message, accounts, instructions = self.blocks.rebuild_message(self.decoded(), ([writable], [readonly]))
        self.assertEqual((accounts, instructions), (5, 1))
        self.assertEqual(message[:4], bytes([130, 1, 0, 2]))
        self.assertNotIn(self.blocks.CB, message)
        self.assertEqual(message[42 : 42 + 160], b"".join(bytes([i]) * 32 for i in (1, 2, 4, 3, 5)))
        # header, five accounts, compute and data limits, one instruction
        self.assertEqual(len(message), 42 + 160 + 8 + 4 + 2 + 3)
        self.assertEqual(message[-9:], bytes([3, 2, 3, 0, 0, 1]) + b"abc")

    def test_transaction_without_compute_budget_keeps_every_account(self):
        call = {"program_id_index": 3, "account_indexes": [0], "data": b""}
        _, accounts, instructions = self.blocks.rebuild_message(self.decoded(instructions=[call]), ([], []))
        self.assertEqual((accounts, instructions), (4, 1))

    def sizes(self, signers, one_off, unfunded):
        row = ["0", "0", "900", str(signers), str(one_off), "5", "1", "4600", "1", "p", "", "0", "", str(unfunded), ""]
        schemes = self.blocks.summarize([row], 1)["schemes"]["ml_dsa_44"]
        return {name: scenario["max"] - 4600 for name, scenario in schemes.items()}

    def test_wallet_scenario_leaves_new_account_keys_on_ed25519(self):
        one = 3734 + 65
        self.assertEqual(self.sizes(2, 1, 0), {"payer": one, "sponsored": one, "funded": one, "wallets": one, "all": 2 * 3734})

    def test_sponsored_scenario_keeps_the_fee_payer_on_ed25519(self):
        one, two = 3734 + 2 * 65, 2 * 3734 + 65
        self.assertEqual(self.sizes(3, 0, 1), {"payer": one, "sponsored": two, "funded": two, "wallets": 3 * 3734, "all": 3 * 3734})

    def test_largest_batch_is_removed_from_both_sides_of_the_share(self):
        base = ["0", "0", "900", "3", "0", "13", "8", "1100", "1", "p", "", "0", "s", "0", "prog"]
        rows = [base, base, [*base[:3], "1", *base[4:]], [*base[:5], "20", *base[6:]]]
        batch = self.blocks.largest_batch(rows, 1, 1)
        self.assertEqual((batch["count"], batch["over_12288"], batch["min"]), (2, 2, 1100 + 3 * 3734))
        self.assertEqual(batch["without"]["8192"], {"count": 1, "pct": 50.0})

    def test_inclusive_two_and_three_signer_limits(self):
        rows = [["0", "1", "0", str(n), "", "", "", str(cap - n * 3734 + delta)]
                for n, cap in [(2, 8192), (3, 12288)] for delta in (-1, 0, 1)]
        two, three = self.blocks.signer_limits(rows)
        self.assertEqual(two["over"]["8192"], 1)
        self.assertEqual(three["over"]["12288"], 1)
        self.assertEqual(three["over"]["12000"], 3)

    def test_base58_keeps_leading_zeros(self):
        self.assertEqual(self.blocks.b58encode(bytes(32)), "1" * 32)
        self.assertEqual(self.blocks.b58decode(self.blocks.b58encode(self.blocks.VOTE)), self.blocks.VOTE)

    def test_report_handles_fractional_days_and_rejects_non_positive_days(self):
        over = ["0", "0", "900", "3", "0", "13", "8", "1100", "1", "p1", "", "0", "sig1", "0", "prog"]
        fits = ["1", "0", "300", "1", "0", "4", "1", "300", "1", "p2", "", "0", "", "0", ""]
        sample = {
            "collected_at": "2026-12-25T00:00:00+00:00",
            "rpc": "https://example.invalid",
            "seed": 1,
            "days": 0.5,
            "window": [100, 200],
            "blocks": [{"slot": 100, "transactions": 1}, {"slot": 150, "transactions": 1}],
        }
        out = self.blocks.report(sample, [over, fits])
        group = out["groups"]["All non-vote transactions"]
        self.assertEqual(out["days"], 0.5)
        self.assertEqual(out["largest_batch"]["days"], 1)
        self.assertEqual(len(group["schemes"]["ml_dsa_44"]["wallets"]["over_8192_by_day"]), 1)

        # Fractional values above 1 round up to whole day buckets; integer days stay exact.
        self.assertEqual(
            len(self.blocks.summarize([over, fits], 2, 1.5)["schemes"]["ml_dsa_44"]["wallets"]["over_8192_by_day"]),
            2,
        )
        self.assertEqual(
            len(self.blocks.summarize([over, fits], 2, 7)["schemes"]["ml_dsa_44"]["wallets"]["over_8192_by_day"]),
            7,
        )

        for bad in (0, 0.0, -1, -0.5, float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                self.blocks.report({**sample, "days": bad}, [over, fits])
            with self.assertRaises(ValueError):
                self.blocks.summarize([over, fits], 2, bad)

        import subprocess

        for flag in ("0", "-0.5", "nan"):
            done = subprocess.run(
                [sys.executable, str(ROOT / "blocks.py"), "--days", flag],
                capture_output=True,
                text=True,
            )
            self.assertEqual(done.returncode, 2, done.stderr)
            self.assertIn("--days", done.stderr)

        from unittest.mock import patch

        def fake_rpc(method, _params):
            if method == "getSlot":
                return {"result": 1_000_000}
            return {"result": [{"numSlots": 150, "samplePeriodSecs": 60}]}

        with patch.object(self.blocks, "rpc", side_effect=fake_rpc):
            with self.assertRaisesRegex(ValueError, "too small"):
                self.blocks.collect(10, 1e-9)


class SavedStudyTests(unittest.TestCase):
    def test_rows_match_the_sampled_blocks(self):
        study = json.loads((ROOT / "blocks.json").read_text())
        with gzip.open(ROOT / "blocks.csv.gz", "rt", newline="") as file:
            rows = list(csv.DictReader(file))
        self.assertEqual(len(rows), sum(block["transactions"] for block in study["blocks"]))
        self.assertEqual(len({(row["block"], row["index"]) for row in rows}), len(rows))
        self.assertEqual(len({block["slot"] for block in study["blocks"]}), len(study["blocks"]))
        over = [row for row in rows if int(row["bytes"]) and int(row["message_bytes"]) + 3734 * int(row["signers"]) > 8192]
        by_signers = study["signer_limits"]
        self.assertEqual(sum(r["total"] for r in by_signers), len(rows))
        for cap in ("8192", "12000", "12288", "16384"):
            expected = sum(int(r["message_bytes"]) + 3734 * int(r["signers"]) > int(cap) for r in rows)
            self.assertEqual(sum(r["over"][cap] for r in by_signers), expected)
        self.assertTrue(all(row["signature"] for row in over))
        self.assertTrue(all(row["invoked"] for row in over))
        self.assertEqual(len(over), study["groups"]["All non-vote transactions"]["schemes"]["ml_dsa_44"]["all"]["over"]["8192"]["count"])


if __name__ == "__main__":
    unittest.main()
