"""Offline contract tests for the downstream interoperability comparison."""

from __future__ import annotations

import contextlib
import copy
import io
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts import downstream

PROBES = (
    "wallets",
    "pay",
    "helius",
    "providers",
    "go-firehose",
    "yellowstone",
    "c",
    "views",
    "agave",
    "shredstream",
)


class DownstreamTests(unittest.TestCase):
    def test_all_selected_probes_match_the_checked_in_baseline(self):
        for folder in PROBES:
            with self.subTest(folder=folder):
                rows = downstream.baseline(folder)
                self.assertGreater(rows, [], folder)
                result = downstream.compare(folder, copy.deepcopy(rows))
                self.assertEqual(result["status"], "unchanged", result)
                self.assertEqual(result["changes"], [], result)

    def test_reordering_rows_and_changing_diagnostic_text_is_unchanged(self):
        rows = downstream.baseline("wallets")
        changed = copy.deepcopy(rows)[::-1]
        changed[0]["error"] = "different wording from the same parser"
        result = downstream.compare("wallets", changed)
        self.assertEqual(result["status"], "unchanged", result)
        self.assertEqual(result["changes"], [], result)

    def test_changed_valid_result_is_reported_with_its_identity(self):
        rows = downstream.baseline("providers")
        changed = copy.deepcopy(rows)
        changed[0]["result"] = (
            "different bytes" if changed[0]["result"] == "ok" else "ok"
        )
        result = downstream.compare("providers", changed)
        self.assertEqual(result["status"], "changed", result)
        self.assertTrue(result["changes"], result)
        self.assertIn("transaction", str(result["changes"][0]))

    def test_changed_invalid_vector_verdict_is_reported(self):
        rows = downstream.baseline("c")
        changed = copy.deepcopy(rows)
        invalid = next(row for row in changed if "vector" in row)
        invalid["refused_by"] = "accepted"
        result = downstream.compare("c", changed)
        self.assertEqual(result["status"], "changed", result)
        self.assertTrue(result["changes"], result)

    def test_missing_or_duplicate_fixture_is_incomplete(self):
        rows = downstream.baseline("helius")
        missing = copy.deepcopy(rows[:-1])
        duplicate = copy.deepcopy(rows + [rows[0]])
        for candidate in (missing, duplicate):
            with self.subTest(length=len(candidate)):
                result = downstream.compare("helius", candidate)
                self.assertEqual(result["status"], "incomplete", result)
                self.assertEqual(result["changes"], [], result)

    def test_wrong_version_is_a_changed_release(self):
        rows = downstream.baseline("pay")
        changed = copy.deepcopy(rows)
        changed[0]["version"] = "0.0.0-unexpected"
        result = downstream.compare("pay", changed)
        self.assertEqual(result["status"], "incomplete", result)
        self.assertEqual(result["changes"], [], result)
        self.assertEqual(result["reason"], "fixture or version mismatch")

    def test_check_can_select_one_named_probe(self):
        output = io.StringIO()
        with (
            patch.object(
                sys, "argv", ["downstream.py", "--check", "--probe", "wallets"]
            ),
            contextlib.redirect_stdout(output),
        ):
            self.assertEqual(downstream.main(), 0)
        report = json.loads(output.getvalue())
        self.assertEqual(report["mode"], "baseline")
        self.assertEqual([row["probe"] for row in report["runs"]], ["wallets"])

    def test_group_and_probe_cannot_be_combined(self):
        with (
            patch.object(
                sys,
                "argv",
                ["downstream.py", "--check", "--group", "node", "--probe", "wallets"],
            ),
            self.assertRaises(SystemExit) as failure,
        ):
            downstream.main()
        self.assertEqual(failure.exception.code, 2)


if __name__ == "__main__":
    unittest.main()
