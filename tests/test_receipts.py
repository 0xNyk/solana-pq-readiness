import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = [
    ROOT / "app/reports/Receipts.tsx",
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
            "13.33x",
            "3,361.7 KiB",
            "252.2 KiB",
            "Modeled",
            "Measured",
        ):
            self.assertIn(snippet, text, snippet)


if __name__ == "__main__":
    unittest.main()
