import importlib.util
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if all(map(importlib.util.find_spec, ("numpy", "requests"))):
    sys.path.insert(0, str(ROOT / "replay"))
    import proposers
else:
    proposers = None
SAVED = json.loads((ROOT / "replay/proposers.json").read_text())
CAPACITY = json.loads((ROOT / "replay/capacity.json").read_text())


class SavedProposerTests(unittest.TestCase):
    def test_one_copy_repeats_the_capacity_study(self):
        for scheme in ("FN-DSA-512", "ML-DSA-44"):
            kept = CAPACITY["schemes"][scheme]["kept"]["agave"]
            one = SAVED["schemes"][scheme]["one"]["kept"]
            self.assertEqual([one["50"]["5 MiB"], one["100"]["5 MiB"]], [kept[0], kept[-1]])
        self.assertEqual(SAVED["blocks"], CAPACITY["full_blocks"])

    def test_more_copies_never_keep_more(self):
        for ways in SAVED["schemes"].values():
            for limit in ("50", "100"):
                one, two, three = (ways[w]["kept"][limit]["5 MiB"] for w in ("one", "two", "three"))
                self.assertTrue(one >= two >= three)
            for way in ways.values():
                self.assertEqual(way["kept_at_100m_by_share"], sorted(way["kept_at_100m_by_share"], reverse=True))
                self.assertEqual(way["kept_at_100m_by_share"][-1], way["kept"]["100"]["5 MiB"])


@unittest.skipIf(proposers is None, "needs numpy and requests")
class ProposerModelTests(unittest.TestCase):
    def test_a_transfer_by_hand(self):
        # A 156 B message with one ML-DSA-44 signer is 3,890 B, plus 56 B of entry overhead.
        size = lambda way: proposers.WAYS[way][1](156, 1, 2, 3734)
        self.assertEqual(size("one"), 3890 + 56)
        self.assertEqual(size("three"), 3 * (3890 + 56))
        # Half of 3,906 encrypted bytes, a 32 B key share and an 88 B header with two accounts, signature and key.
        self.assertEqual(size("private"), 3 * (1953 + 32 + 88 + 64 + 3734 + 56))
        self.assertEqual(size("one_signature"), 3 * (86 + 32 + 88 + 64 + 3734 + 56))
        self.assertEqual(size("late_check"), 3 * (1953 + 32 + 88 + 64 + 56))

    def test_saved_summary_matches_the_saved_rows(self):
        summary = json.loads(json.dumps(proposers.summarize(*proposers.load())))
        self.assertEqual(summary, {k: SAVED[k] for k in summary})


if __name__ == "__main__": unittest.main()
