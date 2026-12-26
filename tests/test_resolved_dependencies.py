import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import resolve_dependencies as resolved


class ResolvedDependencyTests(unittest.TestCase):
    def test_pnpm_importer_captures_workspace_and_requirement(self):
        raw = """lockfileVersion: '9.0'

importers:
  packages/wallet:
    dependencies:
      '@solana/kit':
        specifier: ^8.6.0
        version: 8.6.0(typescript@5)

packages:
  '@solana/kit@8.6.0': {}
"""
        versions, importers = resolved.pnpm_versions(raw, "@solana/kit")
        self.assertEqual(versions, ["8.6.0"])
        self.assertEqual(
            importers, [{"workspace": "packages/wallet", "requirement": "^8.6.0"}]
        )

    def test_pnpm_versions_ignore_importer_specifier_without_package_record(self):
        raw = """importers:
  .:
    dependencies:
      '@solana/kit':
        specifier: ^8.6.0
        version: 8.6.0
"""
        self.assertEqual(resolved.pnpm_versions(raw, "@solana/kit")[0], [])

    def test_extractors_do_not_turn_resolution_into_application_result(self):
        raw = '{"packages":{"node_modules/@solana/kit":{"version":"8.6.0"}}}'
        versions, importers = resolved.npm_versions(raw, "@solana/kit")
        self.assertEqual(versions, ["8.6.0"])
        self.assertEqual(importers, [])

    def test_checked_in_snapshot_is_complete_and_valid(self):
        doc = json.loads((ROOT / "data" / "resolved-dependencies.json").read_text())
        resolved.verify(doc)
        self.assertEqual(sum(doc["counts"].values()), len(doc["records"]))

    def test_each_importer_keeps_its_own_requirement(self):
        raw = """importers:
  a:
    dependencies:
      '@solana/kit':
        specifier: ^7.0.0
  b:
    dependencies:
      '@solana/kit':
        specifier: ^8.1.0
"""
        self.assertEqual(
            [x["requirement"] for x in resolved.pnpm_versions(raw, "@solana/kit")[1]],
            ["^7.0.0", "^8.1.0"],
        )

    def test_outage_preserves_a_matching_reviewed_record(self):
        item = {
            "commit": "a" * 40,
            "label": "library tested",
            "reason": "A library was tested.",
            "library": {"package": "@solana/kit", "version": "8.6.0"},
        }
        previous = {
            "repo": "owner/repo",
            "commit": "a" * 40,
            "package": "@solana/kit",
            "tested_version": "8.6.0",
            "status": "single",
            "versions": ["8.6.0"],
        }
        with patch.object(resolved, "fetch", return_value=None):
            got = resolved.record(
                ("owner/repo", item, {"owner/repo": {"head_sha": "a" * 40}}, previous)
            )
        self.assertEqual(got, previous)


if __name__ == "__main__":
    unittest.main()
