import copy
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import audit
from scripts import coverage

ROOT = Path(__file__).resolve().parents[1]
CLIENTS = json.loads((ROOT / "data/clients.json").read_text())
MANIFEST = json.loads((ROOT / "data/benchmarks.json").read_text())


class ClientTests(unittest.TestCase):
    def test_saved_table_matches_the_reviewed_sources(self):
        saved = {c["id"]: (c["gossip"], c["repo"], c["index"], c["note"]) for c in CLIENTS["clients"]}
        self.assertEqual(saved, coverage.SOURCES)

    def test_indexed_clients_have_a_scored_validator_row(self):
        rows = {r["repo"]: r for r in json.loads((ROOT / "data/scoreboard.json").read_text())["repos"]}
        for client in CLIENTS["clients"]:
            for repo in client["index"]:
                self.assertEqual(rows[repo]["category"], "Validators & Runtime", repo)
                self.assertIn(repo, audit.VALIDATOR_RUNTIME_REPOS)
            if not client["index"]:
                self.assertTrue(client["note"], client["name"])

    def test_every_vote_account_lands_in_exactly_one_group(self):
        nodes = [
            {"pubkey": "a", "clientId": "Agave"},
            {"pubkey": "b", "clientId": "Unknown(16)"},
            {"pubkey": "c", "clientId": "Unknown(999)"},
        ]
        votes = {
            "current": [
                {"nodePubkey": "a", "activatedStake": 50},
                {"nodePubkey": "b", "activatedStake": 25},
                {"nodePubkey": "c", "activatedStake": 15},
                {"nodePubkey": "a", "activatedStake": 0},
            ],
            "delinquent": [{"nodePubkey": "gone", "activatedStake": 10}],
        }
        names = {i: source[0] for i, source in coverage.SOURCES.items()}
        table = coverage.build(names, nodes, votes, 1, "2026-01-01T00:00:00Z")
        found = {c["gossip"]: (c["stake_pct"], c["validators"]) for c in table["clients"] + table["other"] if c["validators"]}
        self.assertEqual(found, {
            "Agave": (50.0, 1), "MithrilHarmonic": (25.0, 1), "Unknown(999)": (15.0, 1), "Not in gossip": (10.0, 1),
        })
        self.assertEqual(table["indexed_stake_pct"], 75.0)

    def test_an_unreviewed_client_id_stops_the_refresh(self):
        names = {i: source[0] for i, source in coverage.SOURCES.items()} | {17: "New client"}
        with self.assertRaisesRegex(ValueError, "17"):
            coverage.build(names, [], {"current": [], "delinquent": []}, 1, "")


class BenchmarkTests(unittest.TestCase):
    def test_sources_are_pinned(self):
        ids = [b["id"] for b in MANIFEST["benchmarks"]]
        self.assertEqual(len(ids), len(set(ids)))
        for benchmark in MANIFEST["benchmarks"]:
            self.assertTrue(benchmark["figures"] and benchmark["raw"], benchmark["id"])
            for raw in benchmark["raw"]:
                self.assertRegex(raw["commit"], r"^[0-9a-f]{40}$")
                self.assertRegex(raw["sha256"], r"^[0-9a-f]{64}$")
            for figure in benchmark["figures"]:
                self.assertIn(figure["kind"], {"measured", "modeled", "exact"})
        for test in MANIFEST["local"]:
            self.assertTrue((ROOT / test["file"]).is_file(), test["id"])

    def test_receipts_quote_the_verified_figures(self):
        text = " ".join((ROOT / "app/reports/Receipts.tsx").read_text().split())
        for benchmark in MANIFEST["benchmarks"]:
            # ValidatorSpeed.tsx reads its figures from the result files. coverage.spec.ts checks the built page.
            if benchmark["section"] in (None, "validator-speed"):
                continue
            section = text.split(f'id="{benchmark["section"]}"')[1].split("</section>")[0]
            for figure in benchmark["figures"]:
                self.assertIn(figure["value"], section, figure["label"])

    def test_figures_are_formatted_from_raw_values(self):
        raw = [{"a": {"b": [2291, 457]}, "rate": 0.3732}]
        for figure, expected in (
            ({"path": ["a", "b", 0]}, "2,291"),
            ({"path": ["a", "b", 0], "over": ["a", "b", 1], "digits": 2, "unit": "x"}, "5.01x"),
            ({"path": ["rate"], "scale": 100, "digits": 1, "unit": "%"}, "37.3%"),
        ):
            self.assertEqual(coverage.shown(figure, raw), expected)


class KeepRowTests(unittest.TestCase):
    def test_a_kept_row_drops_stale_labels_and_runtime(self):
        rows = {r["repo"]: r for r in json.loads((ROOT / "data/scoreboard.json").read_text())["repos"]}
        for repo in ("rpcpool/yellowstone-jet", "harmonic/samba", "anza-xyz/agave"):
            stale = copy.deepcopy(rows[repo])
            stale.update(category="Old", name="Old", review_note="Old", v2_failure="Old", runtime_evidence=["Old"], runtime_status="PASSED", score=100)
            item = next(i for i in audit.REPOS if i[1] == repo)
            self.assertEqual(audit.keep_row(stale, item), rows[repo])

    def test_a_new_branch_forces_a_rescan(self):
        row = {"default_branch": "main"}
        self.assertTrue(audit.reusable(row, ("", "a/b", "", None)))
        self.assertTrue(audit.reusable(row, ("", "a/b", "", "main")))
        self.assertFalse(audit.reusable(row, ("", "a/b", "", "v2")))
        self.assertFalse(audit.reusable(None, ("", "a/b", "", None)))

    def test_missing_only_rescans_new_repos_and_changed_branches(self):
        items = [i for i in audit.REPOS if i[1] in ("harmonic/samba", "harmonic/salsa", "anza-xyz/agave")]
        rows = [r for r in json.loads((ROOT / "data/scoreboard.json").read_text())["repos"] if r["repo"] in ("harmonic/samba", "anza-xyz/agave")]
        next(r for r in rows if r["repo"] == "harmonic/samba")["default_branch"] = "old"
        scanned = []

        def scan(item):
            scanned.append(item[1])
            return {"repo": item[1], "score": 0, "grade": "MINIMAL", "files_scanned": 1}

        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / "scoreboard.json").write_text(json.dumps({"repos": rows}))
            with patch.multiple(audit, DATA_DIR=Path(tmp), REPOS=items, audit_repo=scan, extractor=lambda: None, write_reports=lambda *_: None):
                audit.main(only_missing=True)
        self.assertEqual(sorted(scanned), ["harmonic/salsa", "harmonic/samba"])

    def test_a_kept_row_changes_only_labels_and_runtime(self):
        rows = json.loads((ROOT / "data/scoreboard.json").read_text())["repos"]
        items = {i[1].lower(): i for i in audit.REPOS}
        for before in rows:
            after = audit.keep_row(copy.deepcopy(before), items[before["repo"].lower()])
            self.assertEqual(after, before, before["repo"])


if __name__ == "__main__":
    unittest.main()
