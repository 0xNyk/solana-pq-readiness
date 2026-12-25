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


if __name__ == "__main__":
    unittest.main()
