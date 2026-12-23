import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = [
    ROOT / "app/reports/Receipts.tsx",
    ROOT / "app/reports/EcosystemMatrix.tsx",
    ROOT / "app/reports/Community.tsx",
    ROOT / "lib/receipts.ts",
    ROOT / "app/Evidence.tsx",
]


class ReceiptCopyTest(unittest.TestCase):
    def test_new_copy_has_no_em_or_en_dashes(self):
        for path in FILES:
            text = path.read_text(encoding="utf-8")
            self.assertNotIn("\u2014", text, path.name)
            self.assertNotIn("\u2013", text, path.name)

    def test_receipts_keep_measured_and_modeled_numbers(self):
        text = " ".join(
            (ROOT / "app/reports/Receipts.tsx").read_text(encoding="utf-8").split()
        )
        for snippet in (
            "5.01x",
            "2,291",
            "457",
            "526.5 us",
            "233.7 us",
            "175.9 us",
            "60.8 us",
            "150,000",
            "0/100",
            "16.8%",
            "34,034,726",
            "34,034,727",
            "2,048 B",
            "14,208 B",
            "8,036 B",
            "7,200 B",
            "37.3%",
            "5,283 B",
            "12.5x",
            "225.8 ms",
            "303.9 ms",
            "353.5 us",
            "355.0 us",
            "231.1 ms",
            "209.0 ms",
            "636.9 ms",
            "585.0 ms",
            "2.61x",
            "2.10 GiB",
            "681.1 ms",
            "14.5 ms",
            "240.9 KiB",
            "221.9 ms",
            "208.5 ms",
            "2,420 B signature",
            "three 44 B headers",
            "XMSS signatures",
            "Modeled",
            "Measured",
            "13/13",
            "008d6ffe",
            "96.6 us",
            "late-proof-across-rotation",
            "QAVVI_FIXTURES_DIR",
            "f9087295",
            "simd-0772-verifier",
        ):
            self.assertIn(snippet, text, snippet)

    def test_community_lists_the_simd_0772_verifier(self):
        text = " ".join(
            (ROOT / "app/reports/Community.tsx").read_text(encoding="utf-8").split()
        )
        for snippet in (
            "0xNyk/simd-0772-verifier",
            "13/13 tests",
            "008d6ffe",
            "late-proof-across-rotation",
            "QAVVI_FIXTURES_DIR",
            "fips204 v0.4.6",
        ):
            self.assertIn(snippet, text, snippet)


if __name__ == "__main__":
    unittest.main()
