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
        old = ROWS["anza-xyz/kit"]
        new = json.loads(json.dumps(old))
        new["head_sha"] = "0" * 40
        new["checks"]["wire_limit"]["evidence"] = []
        self.assertEqual(rescan.changes(old, new), [])
        new["checks"]["wire_limit"].update(status="FAIL", points=0)
        self.assertEqual(rescan.changes(old, new), ["wire_limit: PARTIAL to FAIL"])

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

    def test_replaces_one_row_and_keeps_the_rest(self):
        # BitGo is outside the Constellation index, so only one scan runs.
        repo = "BitGo/BitGoJS"
        new = json.loads(json.dumps(ROWS[repo]))
        new["checks"]["wire_limit"].update(status="FAIL", points=0)
        new["head_sha"] = "0" * 40
        status = {**ROWS[repo]["checks"]["wire_limit"]}["status"]
        saved, error, followups = self.run_main(
            lambda row: "0" * 40 if row["repo"] == repo else row["head_sha"],
            lambda item, binary: (new, f"{repo}: reader.ts changed since the V2 test"),
        )
        self.assertIsNone(error)
        self.assertEqual(followups, [{"repo": repo, "reason": "reader.ts changed since the V2 test."}])
        if status == "FAIL":
            self.assertEqual(saved, [])
            return
        self.assertEqual({r["repo"]: r["head_sha"] for r in saved[0]}, {**{k: v["head_sha"] for k, v in ROWS.items()}, repo: "0" * 40})

    def test_many_failures_save_nothing(self):
        def offline(row):
            raise RuntimeError("Could not resolve host")

        saved, error, followups = self.run_main(offline, None)
        self.assertIn("Nothing was saved", str(error))
        self.assertEqual((saved, followups), ([], None))


if __name__ == "__main__":
    unittest.main()
