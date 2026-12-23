import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from scripts import rescan

ROOT = Path(__file__).resolve().parents[1]
ROWS = {r["repo"]: r for r in json.loads((ROOT / "data/scoreboard.json").read_text())["repos"]}


def done(code, out="", err=""):
    return subprocess.CompletedProcess([], code, out, err)


class RescanTest(unittest.TestCase):
    def test_only_a_changed_result_counts(self):
        old = {"checks": {"wire_limit": {"status": "PARTIAL", "points": 10, "evidence": ["a"]}}}
        self.assertEqual(rescan.changes(old, {"checks": {"wire_limit": {"status": "PARTIAL", "points": 10, "evidence": []}}}), [])
        self.assertEqual(
            rescan.changes(old, {"checks": {"wire_limit": {"status": "FAIL", "points": 0}}}), ["wire_limit: PARTIAL to FAIL"]
        )

    def test_a_network_failure_is_not_a_missing_repository(self):
        row = ROWS["anza-xyz/kit"]
        for reply, expected in (
            (done(0, "abc123\trefs/heads/main\n"), "abc123"),
            (done(0), None),
            (done(128, err="fatal: could not read Username for 'https://github.com'"), None),
        ):
            with mock.patch.object(rescan.subprocess, "run", return_value=reply):
                self.assertEqual(rescan.head(row), expected)
        with mock.patch.object(rescan.subprocess, "run", return_value=done(128, err="Could not resolve host")):
            self.assertRaises(RuntimeError, rescan.head, row)

    def test_only_stable_newer_releases_need_a_retest(self):
        self.assertTrue(rescan.newer("8.10.0", "8.9.0"))
        for latest, tested in (("8.7.0", "8.7.0"), ("8.6.0", "8.7.0"), ("9.0.0-rc.1", "8.7.0"), ("9.0.0", "b60cf5c0")):
            self.assertFalse(rescan.newer(latest, tested))

    def run_main(self, heads, scan):
        """Run the script on copies of the data with GitHub and the scanner replaced."""
        with tempfile.TemporaryDirectory() as tmp:
            data = Path(tmp) / "data"
            data.mkdir()
            for name in ("scoreboard.json", "constellation.json"):
                (data / name).write_bytes((ROOT / "data" / name).read_bytes())
            before = {p.name: p.read_bytes() for p in data.iterdir()}
            saved = []
            with (
                mock.patch.object(rescan.audit, "DATA_DIR", data),
                mock.patch.object(rescan, "FOLLOWUPS", data / "followups.json"),
                mock.patch.object(rescan, "extractor"),
                mock.patch.object(rescan, "head", heads),
                mock.patch.object(rescan, "release", return_value=None),
                mock.patch.object(rescan, "scan_pq", scan),
                mock.patch.object(rescan.audit, "write_reports", lambda rows, now: saved.append(rows)),
                mock.patch("sys.argv", ["rescan.py", "--report", str(Path(tmp) / "report.md")]),
                mock.patch("builtins.print"),
            ):
                error = None
                try:
                    rescan.main()
                except SystemExit as stop:
                    error = stop
            self.assertEqual({n: (data / n).read_bytes() for n in before}, before)
            followups = data / "followups.json"
            return saved, error, json.loads(followups.read_text()) if followups.exists() else None

    def changed_row(self, repo):
        """The published row at a new commit with one other result."""
        new = json.loads(json.dumps(ROWS[repo]))
        check = new["checks"]["wire_limit"]
        check["status"] = "PARTIAL" if check["status"] == "FAIL" else "FAIL"
        new["head_sha"] = "0" * 40
        return lambda row: "0" * 40 if row["repo"] == repo else row["head_sha"], new

    # BitGo is outside the Constellation index, so only one scan runs.
    def test_replaces_one_row_and_keeps_the_rest(self):
        repo = "BitGo/BitGoJS"
        heads, new = self.changed_row(repo)
        saved, error, followups = self.run_main(heads, lambda item, binary: (new, None))
        self.assertEqual((error, followups), (None, []))
        expected = {name: row["head_sha"] for name, row in ROWS.items()} | {repo: "0" * 40}
        self.assertEqual({r["repo"]: r["head_sha"] for r in saved[0]}, expected)

    def test_a_changed_reader_keeps_the_old_row_until_it_is_retested(self):
        repo = "BitGo/BitGoJS"
        heads, new = self.changed_row(repo)
        saved, error, followups = self.run_main(
            heads, lambda item, binary: (new, f"{repo}: reader.ts changed since the V2 test")
        )
        self.assertEqual((saved, error), ([], None))
        self.assertEqual(followups, [{"repo": repo, "reason": "reader.ts changed since the V2 test."}])

    def test_a_row_whose_limit_covers_one_commit_waits_for_a_person(self):
        con = {r["repo"].lower() for r in json.loads((ROOT / "data/constellation.json").read_text())["repos"]}
        for claim in ("library_test", "no_reader"):
            repo = next(name for name, r in ROWS.items() if claim in r and name.lower() not in con)
            heads, new = self.changed_row(repo)
            # A person moved the claim to the new commit, so the row can move too.
            saved, _, followups = self.run_main(heads, lambda item, binary, new=new: (new, None))
            self.assertEqual((len(saved), followups), (1, []))
            # So can a row whose claim a person replaced with a V2 test of its own code.
            tested = {k: v for k, v in new.items() if k != claim} | {"runtime_evidence": {"passed": 4}}
            saved, _, followups = self.run_main(heads, lambda item, binary, new=tested: (new, None))
            self.assertEqual((len(saved), followups), (1, []))
            del new[claim]
            new.pop("untested_reason", None)  # It covers the same commit as the claim.
            saved, error, followups = self.run_main(heads, lambda item, binary, new=new: (new, None))
            self.assertEqual((saved, error), ([], None))
            self.assertEqual([f["repo"] for f in followups], [repo])
            self.assertIn("Read the new code", followups[0]["reason"])

    def test_many_failures_save_nothing(self):
        def offline(row):
            raise RuntimeError("Could not resolve host")

        saved, error, followups = self.run_main(offline, None)
        self.assertIn("Nothing was saved", str(error))
        self.assertEqual((saved, followups), ([], None))


if __name__ == "__main__":
    unittest.main()
