import base64
import importlib.util
import struct
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1] / "replay"
HAS_DEPS = importlib.util.find_spec("numpy") and importlib.util.find_spec("requests")


def build_v1_tx(config_mask, config_values, instructions=None, keys=None):
    if keys is None:
        keys = [bytes([1]) * 32, bytes([2]) * 32, bytes([3]) * 32]
    if instructions is None:
        instructions = [(2, [0, 1], b"abcd")]
    out = bytearray([0x81, 1, 0, 1])
    out += struct.pack("<I", config_mask)
    out += bytes(32)  # recent blockhash
    out += bytes([len(instructions), len(keys)])
    for key in keys:
        out += key
    out += config_values
    for prog, accts, data in instructions:
        out += struct.pack("<BBH", prog, len(accts), len(data))
    for _, accts, data in instructions:
        out += bytes(accts) + data
    out += bytes(64)  # 1 Ed25519 signature
    return bytes(out)


@unittest.skipUnless(HAS_DEPS, "needs numpy and requests")
class ReplayMetricsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        sys.path.insert(0, str(ROOT))
        import replay

        cls.replay = replay

    def test_v1_nocb_includes_mandatory_compute_and_loaded_data_limits(self):
        cases = [
            (0b00000, b"", 8),
            (0b00011, struct.pack("<Q", 5000), 16),
            (0b00100, struct.pack("<I", 200_000), 8),
            (0b01000, struct.pack("<I", 1 << 20), 8),
            (0b00111, struct.pack("<QI", 5000, 200_000), 16),
            (0b01011, struct.pack("<QI", 5000, 1 << 20), 16),
            (0b11111, struct.pack("<QIII", 5000, 200_000, 1 << 20, 65_536), 20),
        ]
        for mask, cfg_bytes, expected_cfg in cases:
            with self.subTest(mask=bin(mask)):
                decoded = self.replay.decode_wire_transaction(build_v1_tx(mask, cfg_bytes))
                metrics = self.replay.compute_txv2_metrics(decoded)
                self.assertEqual(metrics["config_bytes"], expected_cfg)
                self.assertEqual(metrics["wire_a_no_cb_strip"], metrics["wire_a"])
                self.assertEqual(metrics["wire_b_no_cb_strip"], metrics["wire_b"])
                self.assertEqual(metrics["wire_c_no_cb_strip"], metrics["wire_c"])

    def test_v0_nocb_keeps_mandatory_8b_config_and_compute_budget_instruction(self):
        cb = self.replay.COMPUTE_BUDGET_PUBKEY_BYTES
        decoded = {
            "version": 0,
            "num_required_signatures": 1,
            "static_keys": [bytes([1]) * 32, cb, bytes([3]) * 32],
            "num_static_keys": 3,
            "instructions": [
                {"program_id_index": 1, "account_indexes": [], "data": b"\x03" + struct.pack("<Q", 100)},
                {"program_id_index": 2, "account_indexes": [0], "data": b"xy"},
            ],
            "alt_resolved_accounts": 0,
            "alt_section_bytes": 0,
            "v1_config_bytes": None,
            "v1_config_mask": None,
        }
        metrics = self.replay.compute_txv2_metrics(decoded)
        # Native moves SetComputeUnitPrice into 16B config and drops the 32B key + 13B ix.
        # Naive port keeps the 32B key + 13B ix and sets only mandatory 8B config (+37B net).
        self.assertEqual(metrics["config_bytes"], 16)
        self.assertEqual(metrics["wire_a_no_cb_strip"] - metrics["wire_a"], 32 + 13 - 8)

    def _rpc_tx(self, slot=100, err=None):
        wire = base64.b64encode(build_v1_tx(0b00000, b"")).decode()
        return {
            "slot": slot,
            "blockTime": 1_700_000_000,
            "version": 1,
            "transaction": [wire, "base64"],
            "meta": {"computeUnitsConsumed": 500, "fee": 5000, "err": err},
        }

    def test_pagination_forwards_archive_fallback(self):
        proto = {"key": "demo", "name": "Demo", "addresses": ["Addr1"], "target": 2}
        sig_pages = [
            [{"signature": "sig1", "err": {"Custom": 1}}],
            [{"signature": "sig1", "err": {"Custom": 1}}],
            [{"signature": "sig2", "err": None}],
        ]
        tx_calls = []

        def fake_fetch_tx(sig, try_archive_fallback=False):
            tx_calls.append((sig, try_archive_fallback))
            return self._rpc_tx(slot=100 if sig == "sig1" else 101)

        with (
            patch.object(self.replay, "fetch_signatures", side_effect=sig_pages),
            patch.object(self.replay, "fetch_transaction", side_effect=fake_fetch_tx),
            patch.object(self.replay.time, "sleep"),
        ):
            rows = self.replay.collect_protocol_txs(proto, set())

        self.assertEqual(len(rows), 2)
        self.assertEqual(tx_calls, [("sig1", True), ("sig2", True)])
        self.assertEqual({r["signature"] for r in rows}, {"sig1", "sig2"})
        for row in rows:
            self.assertEqual(row["protocol_key"], "demo")
            self.assertEqual(row["tx_version"], "1")
            self.assertIn("wire_a", row)
            self.assertTrue(row["succeeded"])

    def test_pagination_keeps_archive_fallback_false_when_not_needed(self):
        proto = {"key": "demo", "name": "Demo", "addresses": ["Addr1"], "target": 2}
        sig_pages = [
            [{"signature": "sig1", "err": None}, {"signature": "sig2", "err": None}],
            [{"signature": "sig3", "err": None}],
        ]
        tx_calls = []

        def fake_fetch_tx(sig, try_archive_fallback=False):
            tx_calls.append((sig, try_archive_fallback))
            if sig == "sig2":
                return None
            return self._rpc_tx(slot=200)

        with (
            patch.object(self.replay, "fetch_signatures", side_effect=sig_pages),
            patch.object(self.replay, "fetch_transaction", side_effect=fake_fetch_tx),
            patch.object(self.replay.time, "sleep"),
        ):
            rows = self.replay.collect_protocol_txs(proto, set())

        self.assertEqual(len(rows), 2)
        self.assertIn(("sig3", False), tx_calls)
        self.assertTrue(all(flag is False for _, flag in tx_calls))


if __name__ == "__main__":
    unittest.main()
