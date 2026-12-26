import base64
import json
import shutil
import subprocess
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch

import audit
from compat.run import check_boundaries, check_merchants
from verification import check, runtime


class ParserScoreTests(unittest.TestCase):
    def setUp(self):
        self.results = json.loads((runtime.COMPAT / "results.json").read_text())
        self.wires = json.loads((runtime.COMPAT / "wires.json").read_text())

    def test_scored_builds_require_both_controls(self):
        for repo, package in runtime.PACKAGES.items():
            group = "wallets" if package == "@solflare-wallet/sdk" else "tests"
            rows = self.results[group]
            for w in self.wires:
                if w["format"] not in ("legacy", "v0"):
                    continue
                with self.subTest(repo=repo, control=w["format"]):
                    row = next(
                        r
                        for r in rows
                        if r["sdk"] == package
                        and (
                            r.get("transaction") == w["transaction"]
                            or r.get("subject") == f"{w['format']} {w['bytes']} B"
                        )
                    )
                    for replacement in (
                        [],
                        [row, row],
                        [dict(row, result="cannot read")],
                    ):
                        changed = [r for r in rows if r is not row] + replacement
                        with self.assertRaisesRegex(ValueError, "format control"):
                            runtime.collect(
                                {**self.results, group: changed}, self.wires
                            )

    def test_project_results_must_be_complete_and_match_the_manifest(self):
        rows = self.results["projects"]
        evidence = runtime.collect_projects(self.results, self.wires)
        self.assertEqual(len(evidence), len(runtime.PROJECTS))
        for repo in ("apfitzge/agave", "solana-foundation/explorer"):
            self.assertEqual(evidence[repo]["passed"], 4)
        self.assertEqual(evidence["anza-xyz/agave"]["unreadable"], 4)
        formats = {w["transaction"]: w["format"] for w in self.wires}
        control = next(r for r in rows if formats[r["transaction"]] == "v0")
        v2 = next(r for r in rows if formats[r["transaction"]] == "v2")
        for row, replacement, message in (
            (control, [], "missing outcomes"),
            (control, [dict(control, result="cannot read")], "format control"),
            (v2, [v2, v2], "duplicate fixture"),
            (v2, [dict(v2, transaction="other")], "unknown or duplicate"),
            (v2, [dict(v2, version="0.0.1")], "build differs"),
            (v2, [dict(v2, project="other/repo")], "build differs"),
            (v2, [dict(v2, result="skipped")], "unknown result"),
            (v2, [dict(v2, result="ok", error="warning")], "has an error"),
        ):
            changed = [r for r in rows if r is not row] + replacement
            with self.subTest(message=message):
                with self.assertRaisesRegex(ValueError, message):
                    runtime.collect_projects(
                        {**self.results, "projects": changed}, self.wires
                    )

    def test_selective_project_retest_keeps_its_row_timestamp_only(self):
        fresh = deepcopy(self.results)
        tested_at = "2026-12-26T10:11+00:00"
        for section in ("projects", "sizes"):
            key = "project" if section == "projects" else "sized"
            for row in fresh[section]:
                if row[key] == "solana-foundation/explorer":
                    row["tested_at"] = tested_at

        evidence = runtime.collect_projects(fresh, self.wires)
        self.assertEqual(evidence["solana-foundation/explorer"]["tested_at"], tested_at)
        self.assertEqual(evidence["solana-foundation/explorer"]["size_probes"]["tested_at"], tested_at)
        self.assertEqual(
            evidence["apfitzge/agave"]["tested_at"], self.results["tested_at"]
        )

    def test_selective_project_retest_rejects_bad_or_mixed_timestamps(self):
        for value in ("2026-12-26", "not-a-date"):
            changed = deepcopy(self.results)
            for row in changed["projects"]:
                if row["project"] == "solana-foundation/explorer":
                    row["tested_at"] = value
            with self.subTest(value=value), self.assertRaisesRegex(
                ValueError, "tested_at|timezone|isoformat"
            ):
                runtime.collect_projects(changed, self.wires)

        mixed = deepcopy(self.results)
        explorer = [
            row for row in mixed["projects"] if row["project"] == "solana-foundation/explorer"
        ]
        explorer[0]["tested_at"] = "2026-12-26T10:11+00:00"
        explorer[1]["tested_at"] = "2026-12-26T10:12+00:00"
        with self.assertRaisesRegex(ValueError, "timestamp"):
            runtime.collect_projects(mixed, self.wires)

    def test_every_project_is_pinned_and_probes_use_the_same_commits(self):
        for repo, project in runtime.PROJECTS.items():
            with self.subTest(repo=repo):
                self.assertTrue(project.get("lock") or project.get("objects"))
        for folder, repo in (
            ("jet", "rpcpool/yellowstone-jet"),
            ("edgenet", "apfitzge/agave"),
        ):
            cargo = (runtime.COMPAT / folder / "Cargo.toml").read_text()
            self.assertRegex(
                cargo, f'rev = "{runtime.PROJECTS[repo]["version"]}[0-9a-f]+"'
            )
        self.assertIn(
            runtime.PROJECTS["rpcpool/yellowstone-jet"]["commit"],
            (runtime.COMPAT / "jet/Cargo.toml").read_text(),
        )

    def test_a_reader_that_returns_nothing_can_fail_but_never_pass(self):
        rows = self.results["projects"]
        formats = {w["transaction"]: w["format"] for w in self.wires}
        velocity = [r for r in rows if r["project"] == "velocity-exchange/protocol-v2"]
        self.assertEqual(
            {r["result"] for r in velocity if formats[r["transaction"]] in ("legacy", "v0")},
            {"read only"},
        )
        changed = [
            dict(r, result="read only") if r in velocity and formats[r["transaction"]] == "v2" else r
            for r in rows
        ]
        evidence = runtime.collect_projects(
            {**self.results, "projects": changed}, self.wires
        )["velocity-exchange/protocol-v2"]
        self.assertEqual((evidence["passed"], evidence["unreadable"]), (0, 0))

    def test_untested_reasons_hold_for_one_commit_and_replace_no_result(self):
        for repo, why in runtime.UNSCORED.items():
            self.assertNotIn(repo, runtime.PROJECTS)
            self.assertNotIn(repo, runtime.NO_READER)
            self.assertEqual(
                runtime.runtime_fields(repo, why["commit"]),
                {
                    "runtime_status": "UNTESTED",
                    "untested_reason": why["reason"],
                    **({"library_test": runtime.libraries()[repo]} if "library" in why else {}),
                },
            )
            self.assertEqual(
                runtime.runtime_fields(repo, "0" * 40), {"runtime_status": "UNTESTED"}
            )

    def test_a_library_test_needs_every_fixture_and_never_scores(self):
        self.assertEqual(
            set(runtime.libraries()), {r for r, why in runtime.UNSCORED.items() if "library" in why}
        )
        for repo in runtime.libraries():
            status = runtime.runtime_fields(repo, runtime.UNSCORED[repo]["commit"])
            self.assertEqual(status["runtime_status"], "UNTESTED")
            self.assertNotIn("runtime_evidence", status)
        rows = self.results["carriers"]
        for changed in (rows[1:], [dict(rows[0], result="maybe"), *rows[1:]], [*rows, rows[0]]):
            with self.assertRaises(ValueError):
                runtime.collect_libraries({**self.results, "carriers": changed}, self.wires)

    def test_library_test_accepts_read_only_without_counting_as_pass(self):
        formats = {w["transaction"]: w["format"] for w in self.wires}
        rows = self.results["carriers"]
        v1 = next(
            r for r in rows if r["sdk"] == "@solana/web3.js" and r["version"] == "1.99.0" and formats[r["transaction"]] == "v1"
        )
        v2 = next(
            r for r in rows if r["sdk"] == "@solana/web3.js" and r["version"] == "1.99.0" and formats[r["transaction"]] == "v2"
        )
        control = next(
            r for r in rows if r["sdk"] == "@solana/web3.js" and r["version"] == "1.99.0" and formats[r["transaction"]] == "v0"
        )
        # V1 decode-ok / serialize-throws emits "read only" and must be accepted.
        with_v1_read_only = [dict(r, result="read only") if r is v1 else r for r in rows]
        evidence = runtime.collect_libraries({**self.results, "carriers": with_v1_read_only}, self.wires)
        self.assertTrue(evidence)
        # Negative case: "read only" on a V2 fixture never counts as a pass.
        with_v2_read_only = [dict(r, result="read only") if r is v2 else r for r in rows]
        v2_evidence = runtime.collect_libraries({**self.results, "carriers": with_v2_read_only}, self.wires)
        for info in v2_evidence.values():
            if (info["package"], info["version"]) == ("@solana/web3.js", "1.99.0"):
                self.assertEqual(info["passed"], 0)
        # Negative case: format controls (legacy/v0) must still require "ok".
        with_control_read_only = [dict(r, result="read only") if r is control else r for r in rows]
        with self.assertRaisesRegex(ValueError, "format control"):
            runtime.collect_libraries({**self.results, "carriers": with_control_read_only}, self.wires)

    @unittest.skipUnless(shutil.which("node"), "needs node")
    def test_libraries_probe_distinguishes_read_only_from_cannot_read(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            lib_dir = root / "libraries"
            nm = lib_dir / "node_modules"
            nm.mkdir(parents=True)
            wires = [
                {"transaction": "tx-legacy", "format": "legacy", "wire": base64.b64encode(b"\x01ok").decode()},
                {"transaction": "tx-v0", "format": "v0", "wire": base64.b64encode(b"\x80ok").decode()},
                {"transaction": "tx-v1", "format": "v1", "wire": base64.b64encode(b"\x81v1").decode()},
                {"transaction": "tx-v2", "format": "v2", "wire": base64.b64encode(b"\x82v2").decode()},
                {"transaction": "tx-diff", "format": "v2", "wire": base64.b64encode(b"\x99df").decode()},
            ]
            (root / "wires.json").write_text(json.dumps(wires))
            (lib_dir / "probe.mjs").write_text((runtime.COMPAT / "libraries/probe.mjs").read_text())
            (lib_dir / "package.json").write_text(
                json.dumps(
                    {
                        "name": "probe-test",
                        "type": "module",
                        "dependencies": {
                            "web3js-1.99.0": "npm:@solana/web3.js@1.99.0",
                            "kit-8.6.0": "npm:@solana/kit@8.6.0",
                            "micro-sol-signer": "0.8.2",
                        },
                    }
                )
            )
            (nm / "web3js-1.99.0").mkdir()
            (nm / "web3js-1.99.0/package.json").write_text('{"name":"web3js-1.99.0","main":"index.cjs"}')
            (nm / "web3js-1.99.0/index.cjs").write_text(
                """
exports.VersionedTransaction = {
  deserialize(bytes) {
    if (bytes[0] === 0x82) throw new Error("Reached end of buffer unexpectedly");
    return {
      serialize() {
        if (bytes[0] === 0x81) throw new Error("Serialization of version 1 transaction messages is not supported");
        if (bytes[0] === 0x99) return new Uint8Array([0x00, 0x00, 0x00]);
        return bytes;
      },
    };
  },
};
"""
            )
            (nm / "kit-8.6.0").mkdir()
            (nm / "kit-8.6.0/package.json").write_text('{"name":"kit-8.6.0","main":"index.cjs"}')
            (nm / "kit-8.6.0/index.cjs").write_text(
                """
exports.getTransactionDecoder = () => ({ decode: (bytes) => ({ messageBytes: bytes }) });
exports.getTransactionVersionDecoder = () => ({
  decode: (msg) => { if (msg[0] === 0x82) throw new Error("Unsupported version"); return 0; },
});
exports.getCompiledTransactionMessageDecoder = () => ({ decode: () => ({}) });
exports.getTransactionEncoder = () => ({
  encode: (tx) => {
    if (tx.messageBytes[0] === 0x81) throw new Error("Encode v1 unsupported");
    if (tx.messageBytes[0] === 0x99) return new Uint8Array([0x00]);
    return tx.messageBytes;
  },
});
"""
            )
            (nm / "micro-sol-signer").mkdir()
            (nm / "micro-sol-signer/package.json").write_text('{"name":"micro-sol-signer","type":"module","main":"index.mjs"}')
            (nm / "micro-sol-signer/index.mjs").write_text(
                """
export const TransactionRaw = {
  decode(bytes) {
    if (bytes[0] === 0x82) throw new Error("Cannot decode v2");
    return bytes;
  },
  encode(tx) {
    if (tx[0] === 0x81) throw new Error("Cannot encode v1");
    if (tx[0] === 0x99) return new Uint8Array([0x00]);
    return tx;
  },
};
"""
            )
            done = subprocess.run(
                ["node", str(lib_dir / "probe.mjs")],
                capture_output=True,
                text=True,
                check=True,
                timeout=30,
            )
            rows = [json.loads(line) for line in done.stdout.splitlines()]
            by_key = {(r["sdk"], r["transaction"]): r for r in rows}
            for sdk in ("@solana/web3.js", "@solana/kit", "micro-sol-signer"):
                self.assertEqual(by_key[(sdk, "tx-legacy")]["result"], "ok", sdk)
                self.assertEqual(by_key[(sdk, "tx-v0")]["result"], "ok", sdk)
                self.assertEqual(by_key[(sdk, "tx-v1")]["result"], "read only", sdk)
                self.assertTrue(by_key[(sdk, "tx-v1")]["error"], sdk)
                self.assertEqual(by_key[(sdk, "tx-v2")]["result"], "cannot read", sdk)
                self.assertEqual(by_key[(sdk, "tx-diff")]["result"], "different bytes", sdk)
                self.assertEqual(by_key[(sdk, "tx-diff")]["error"], "", sdk)

    def test_size_results_stay_out_of_the_score_and_must_be_complete(self):
        proof = runtime.measurements()["solana-foundation/explorer"]
        self.assertEqual(
            proof["size_probes"]["exact_at_limit"],
            {"8192": {"passed": 2, "tested": 2}, "12288": {"passed": 3, "tested": 3}},
        )
        self.assertEqual(proof["fixtures"], 4)
        rows = self.results["sizes"]
        for changed in (rows[1:], [*rows, rows[0]], [dict(rows[0], sized="a/b"), *rows[1:]]):
            with self.assertRaises(ValueError):
                runtime.collect_projects({**self.results, "sizes": changed}, self.wires)

    def test_selective_sdk_and_library_retests_keep_build_timestamps(self):
        fresh = deepcopy(self.results)
        kit_date = "2026-12-26T10:13+00:00"
        kit = runtime.collect(self.results, self.wires)["anza-xyz/kit"]
        for row in fresh["tests"]:
            if row["sdk"] == kit["package"] and row["version"] == kit["version"]:
                row["tested_at"] = kit_date
        evidence = runtime.collect(fresh, self.wires)
        self.assertEqual(evidence["anza-xyz/kit"]["tested_at"], kit_date)
        self.assertEqual(
            evidence["solana-foundation/solana-web3.js"]["tested_at"],
            self.results["tested_at"],
        )

        library_date = "2026-12-26T10:14+00:00"
        library = runtime.UNSCORED["allbridge-io/allbridge-core-js-sdk"]["library"]
        for row in fresh["carriers"]:
            if row["sdk"] == library["package"] and row["version"] == library["version"]:
                row["tested_at"] = library_date
        libraries = runtime.collect_libraries(fresh, self.wires)
        self.assertEqual(libraries["allbridge-io/allbridge-core-js-sdk"]["tested_at"], library_date)

    def test_repositories_without_a_reader_keep_the_untested_score(self):
        tested = {r.lower() for r in runtime.PROJECTS} | set(runtime.PACKAGES)
        self.assertFalse(tested & {r.lower() for r in runtime.NO_READER})
        # Every tx-lifecycle entry must be pinned to the exact commit in compat/no-reader.json.
        valid_roles = {"wallet", "tx_sdk", "indexer", "runtime"}
        for repo, entry in runtime.TX_LIFECYCLE.items():
            self.assertIn(repo, runtime.NO_READER, repo)
            self.assertEqual(entry["commit"], runtime.NO_READER[repo], repo)
            self.assertIn(entry["role"], valid_roles, repo)
            self.assertTrue(isinstance(entry["reason"], str) and entry["reason"].strip(), repo)
        for repo, commit in runtime.NO_READER.items():
            self.assertRegex(commit, r"^[0-9a-f]{40}$")
            expected = {"runtime_status": "UNTESTED", "no_reader": {"commit": commit}}
            if repo in runtime.TX_LIFECYCLE:
                expected["tx_lifecycle"] = runtime.TX_LIFECYCLE[repo]
            else:
                expected["source_only"] = True
            self.assertEqual(runtime.runtime_fields(repo), expected)
            self.assertEqual(
                runtime.runtime_fields(repo, "0" * 40), {"runtime_status": "UNTESTED"}
            )

    def test_tx_lifecycle_mismatch_with_no_reader_fails_closed(self):
        repo = "anza-xyz/wallet-adapter"
        bumped = "f" * 40
        stale_no_reader = {**runtime.NO_READER, repo: bumped}
        with patch.object(runtime, "NO_READER", stale_no_reader):
            with self.assertRaisesRegex(ValueError, "differs from compat/no-reader.json"):
                runtime.runtime_fields(repo, bumped)
        orphan_lifecycle = {
            **runtime.TX_LIFECYCLE,
            "example/orphan": {"commit": bumped, "role": "wallet", "reason": "Orphan entry."},
        }
        with patch.object(runtime, "TX_LIFECYCLE", orphan_lifecycle):
            with self.assertRaisesRegex(ValueError, "missing from compat/no-reader.json"):
                runtime.validate_tx_lifecycle()
        # Even at an unpinned commit, a tx-lifecycle repo never silently flips to source_only.
        unpinned = runtime.runtime_fields(repo, "0" * 40)
        self.assertNotIn("source_only", unpinned)

    def test_editing_a_pin_without_retesting_is_rejected(self):
        changed = deepcopy(runtime.PROJECTS)
        changed["anza-xyz/agave"]["lock"] = ["other"]
        with patch.object(runtime, "PROJECTS", changed):
            with self.assertRaisesRegex(ValueError, "projects.json changed"):
                runtime.collect_projects(self.results, self.wires)

    def test_refresh_checks_the_pins(self):
        item = ("Core", "example/app", "App", None)
        with (
            patch.object(audit, "score_checkout", return_value={"repo": item[1]}),
            patch.object(audit, "extractor"),
            patch.object(audit, "verify_sources", return_value={}),
            patch.object(audit, "verify_pins", side_effect=ValueError("stale")) as pins,
        ):
            with self.assertRaisesRegex(ValueError, "stale"):
                audit.audit_repo(item)
        self.assertEqual(pins.call_args[0][0], item[1])

    def test_changed_parser_stops_a_refresh(self):
        lock = 'name = "view"\nversion = "1.0.0"\nsource = "a"\n'
        entry = "[[package]]\n" + lock + 'dependencies = []\n\n'
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            git = ["git", "-C", folder, "-c", "user.name=t", "-c", "user.email=t@t"]
            git += ["-c", "commit.gpgsign=false"]
            (root / "reader.ts").write_text("one")
            (root / "Cargo.lock").write_text(entry)
            subprocess.run([*git, "init", "-q"], check=True)
            subprocess.run([*git, "add", "."], check=True)
            subprocess.run([*git, "commit", "-qm", "x"], check=True)
            oid = subprocess.run(
                [*git, "rev-parse", "HEAD:reader.ts"],
                check=True, capture_output=True, text=True,
            ).stdout.strip()
            project = {"lock": [lock], "objects": {"reader.ts": oid}}
            with patch.object(runtime, "PROJECTS", {"Example/App": project}):
                runtime.verify_pins("example/app", root)
                runtime.verify_pins("example/other", root)
                for changed in (
                    entry.replace("1.0.0", "1.0.1"),
                    entry.replace('source = "a"\n', ""),
                    entry + entry.replace("1.0.0", "2.0.0"),
                    entry.replace("dependencies", 'checksum = "b"\ndependencies'),
                    entry.replace('"view"', '"other"'),
                ):
                    (root / "Cargo.lock").write_text(changed)
                    with self.assertRaisesRegex(ValueError, "Cargo.lock changed"):
                        runtime.verify_pins("example/app", root)
                (root / "Cargo.lock").write_text(
                    entry.replace("1.0.0", "0.9.0") + entry
                )
                runtime.verify_pins("example/app", root)
                project["objects"]["reader.ts"] = "0" * 40
                with self.assertRaisesRegex(ValueError, "reader.ts changed"):
                    runtime.verify_pins("Example/App", root)

    def test_direct_and_diagnostic_coverage(self):
        evidence = runtime.collect(self.results, self.wires)
        for repo in ["jito-labs/jito-ts", "anza-xyz/wallet-standard"]:
            self.assertEqual(evidence[repo]["unreadable"], 4)
            self.assertEqual(runtime.runtime_fields(repo)["runtime_status"], "FAILED")
        self.assertNotIn("solana-foundation/pay", evidence)
        merchants = self.results["merchants"]
        check_merchants(merchants, self.wires)
        for changed in [
            [],
            merchants[:-1],
            merchants + merchants,
            [dict(merchants[0], version="other"), *merchants[1:]],
        ]:
            with self.assertRaisesRegex(ValueError, "merchant"):
                check_merchants(changed, self.wires)
        for row in self.results["merchants"]:
            self.assertEqual(
                row["result"],
                "cannot read" if row["format"] == "v2" else "verification error",
            )

    def test_boundary_matrix_matches_exact_locked_builds_and_sizes(self):
        rows = json.loads((runtime.COMPAT / "boundaries.json").read_text())["tests"]
        check_boundaries(rows)
        for invalid in [
            rows[:-1],
            rows + [rows[0]],
            [dict(r, version="0.0.0") for r in rows],
            [dict(rows[0], boundary="unrecognized"), *rows[1:]],
            [dict(rows[0], bytes=8189), *rows[1:]],
        ]:
            with self.assertRaises(ValueError):
                check_boundaries(invalid)

    def test_offline_probes_match_exact_build_and_score_12kib(self):
        proof = runtime.measurements()["anza-xyz/kit"]
        release = proof["size_probes"]["exact_at_limit"]
        preview = proof["experimental"][0]["size_probes"]["exact_at_limit"]
        self.assertEqual(release["8192"], {"passed": 0, "tested": 2})
        self.assertEqual(preview["8192"], {"passed": 2, "tested": 2})
        self.assertEqual(preview["12288"], {"passed": 0, "tested": 3})
        self.assertEqual(
            runtime.runtime_fields("anza-xyz/kit")["runtime_status"], "FAILED"
        )
        self.assertNotIn("size_probes", runtime.measurements()["kevinheavey/solders"])
        self.assertTrue(
            runtime.kib12_passed(
                "solana-foundation/explorer",
                runtime.measurements()["solana-foundation/explorer"],
            )
        )
        self.assertFalse(
            runtime.kib12_passed("anza-xyz/kit", proof)
        )
        # Strict type guards reject booleans and non-dict structures in kib12/pq_runtime.
        for bad in (
            None,
            "not-a-dict",
            {"size_probes": {"exact_at_limit": {"12288": {"tested": True, "passed": True}}}},
            {"size_probes": {"exact_at_limit": {"12288": {"tested": 0, "passed": 0}}}},
            {"size_probes": "bad"},
        ):
            self.assertFalse(runtime.kib12_passed("example/app", bad), bad)
        for bad in (
            None,
            "not-a-dict",
            {"pq_runtime": {"tested": True, "passed": True}},
            {"pq_runtime": {"tested": 0, "passed": 0}},
            {"pq_runtime": "bad"},
        ):
            self.assertFalse(runtime.pq_runtime_passed("example/app", bad), bad)
        # v2_failure strips pq_runtime alongside outcomes/experimental/size_probes.
        failed_with_pq = {**proof, "pq_runtime": {"tested": 1, "passed": 0}}
        with patch.object(
            runtime, "measurements", return_value={"anza-xyz/kit": failed_with_pq}
        ):
            self.assertNotIn("pq_runtime", runtime.runtime_fields("anza-xyz/kit")["v2_failure"])

    def test_boundary_builds_cannot_disappear_or_cross_versions(self):
        profile = json.loads((runtime.COMPAT / "boundaries.json").read_text())
        evidence = runtime.collect(self.results, self.wires)
        package = "@solana/web3.js"
        proof = runtime.attach_boundaries(deepcopy(evidence), profile)[
            "solana-foundation/solana-web3.js"
        ]
        self.assertEqual(proof["version"], "3.2.1")
        self.assertEqual(proof["size_probes"]["exact_at_limit"]["8192"]["passed"], 0)
        self.assertEqual(
            proof["experimental"][0]["size_probes"]["exact_at_limit"]["8192"]["passed"],
            2,
        )
        profile["tests"] = [r for r in profile["tests"] if r["sdk"] != package]
        with self.assertRaisesRegex(ValueError, "Incomplete SDK boundary matrix"):
            runtime.attach_boundaries(evidence, profile)

    def test_all_rows_have_verified_breakdowns(self):
        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        measured = set()
        for row in rows:
            expected = runtime.score_fields(row["repo"], row["checks"], row["head_sha"])
            self.assertEqual({key: row[key] for key in expected}, expected)
            if row.get("source_only"):
                self.assertEqual(row["grade"], "SOURCE")
                self.assertEqual(row["runtime_points"], 0)
                self.assertEqual(row["kib12_points"], 0)
                self.assertEqual(row["pq_runtime_points"], 0)
                if any(
                    row["checks"][k]["status"] == "FAIL"
                    for k in ("off_curve", "wire_limit", "crypto_assumptions")
                ):
                    self.assertLessEqual(row["score"], 60)
            elif row["runtime_status"] != "PASSED":
                self.assertLessEqual(row["score"], 50)
                self.assertNotEqual(row["grade"], "BROAD")
            if row["runtime_status"] != "UNTESTED":
                measured.add(row["repo"].lower())
        self.assertEqual(measured, set(runtime.measurements()))
        self.assertEqual(
            measured,
            (set(runtime.PACKAGES) | {repo.lower() for repo in runtime.PROJECTS})
            - {repo.lower() for repo in runtime.UNSCORED},
        )
        self.assertEqual(
            runtime.runtime_fields("example/not-in-compat")["runtime_status"],
            "UNTESTED",
        )
        fields = runtime.score_fields(
            "example/not-in-compat", {name: {"points": 20} for name in range(5)}
        )
        self.assertEqual(fields["source_score"], 100)
        self.assertEqual(fields["score"], 50)
        self.assertEqual(
            (fields["kib12_points"], fields["pq_runtime_points"]), (0, 0)
        )
        self.assertEqual((fields["grade"], fields["max_score"]), ("MODERATE", 100))

    def test_library_and_no_reader_rows_follow_their_own_limits(self):
        checks = {
            k: {"status": "PASS", "points": 20}
            for k in ("off_curve", "wire_limit", "crypto_assumptions", "txv2_config", "sdk_readiness")
        }
        library = runtime.score_fields("LiteSVM/litesvm", checks)
        self.assertEqual(
            (library["score"], library["grade"], library["max_score"]),
            (30, "LIMITED", 100),
        )
        self.assertEqual(library["runtime_status"], "UNTESTED")
        # Track 2 source-only repo scores out of 100 and caps at 60 on breakage FAIL.
        nothing = runtime.score_fields("codama-idl/codama", checks)
        self.assertEqual(
            (nothing["score"], nothing["grade"], nothing["max_score"], nothing.get("source_only")),
            (100, "SOURCE", 100, True),
        )
        broken = {**checks, "crypto_assumptions": {"status": "FAIL", "points": 0}}
        capped_t2 = runtime.score_fields("codama-idl/codama", broken)
        self.assertEqual((capped_t2["source_score"], capped_t2["score"], capped_t2["grade"]), (80, 60, "SOURCE"))
        # Track 1 tx-lifecycle no_reader repo stays capped at 50/100.
        lifecycle = runtime.score_fields("anza-xyz/wallet-adapter", checks)
        self.assertEqual(
            (lifecycle["score"], lifecycle["grade"], lifecycle["max_score"], lifecycle.get("source_only")),
            (50, "SOURCE", 100, None),
        )
        self.assertIn("tx_lifecycle", lifecycle)
        self.assertEqual(check.average([library, nothing, lifecycle]), 30)
        self.assertEqual(check.average([nothing]), 100)
        # A library that reads V2 lifts the limit but earns nothing.
        read = {"LiteSVM/litesvm": {**runtime.libraries()["LiteSVM/litesvm"], "passed": 4}}
        with patch.object(runtime, "libraries", return_value=read):
            self.assertEqual(runtime.score_fields("LiteSVM/litesvm", checks)["score"], 50)

    def test_newest_stable_build_must_pass_on_its_own(self):
        versions = [
            ("1.9.0", "ok"),
            ("1.10.0", "cannot read"),
            ("2.0.0-experimental", "ok"),
        ]
        fixtures = [w["transaction"] for w in self.wires if w["format"] == "v2"]
        self.results["tests"] = [
            {"sdk": "example", "version": v, "transaction": tx, "result": result}
            for v, result in versions
            for tx in fixtures
        ]
        self.results["tests"].extend(
            {
                "sdk": "example",
                "version": v,
                "transaction": w["transaction"],
                "result": "ok",
            }
            for v, _ in versions
            for w in self.wires
            if w["format"] in ("legacy", "v0")
        )
        suite = deepcopy(runtime.SUITE)
        suite["builds"] = {"example": [v for v, _ in versions]}
        with (
            patch.object(runtime, "PACKAGES", {"example/client": "example"}),
            patch.object(runtime, "SUITE", suite),
        ):
            evidence = runtime.collect(self.results, self.wires)["example/client"]
            self.assertEqual(evidence["version"], "1.10.0")
            self.assertEqual(evidence["unreadable"], len(fixtures))
            self.assertEqual(
                evidence["experimental"],
                [{"version": "2.0.0-experimental", "passed": len(fixtures)}],
            )
            for outcome in ("read only", "different bytes", "blind signing", "ok"):
                self.results["tests"][len(fixtures)]["result"] = outcome
                measurements = runtime.collect(self.results, self.wires)
                with patch.object(runtime, "measurements", return_value=measurements):
                    fields = runtime.score_fields(
                        "example/client", {n: {"points": 20} for n in range(5)}
                    )
                    self.assertEqual(
                        (
                            fields["runtime_status"],
                            fields["runtime_points"],
                            fields["kib12_points"],
                            fields["pq_runtime_points"],
                            fields["score"],
                        ),
                        ("PARTIAL", 0, 0, 0, 50),
                    )

    def test_untested_perfect_source_cannot_claim_runtime_credit(self):
        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        row = next(
            r
            for r in rows
            if r["source_score"] == 100 and r["runtime_status"] == "UNTESTED"
        )
        row.update(score=100, grade="BROAD", runtime_points=20, kib12_points=10, pq_runtime_points=20)
        with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
            check.verify_snapshot(
                "scoreboard", {"repos": [row], "total_repos": 1, "avg_score": 100}
            )
        row["runtime_status"] = "PASSED"
        with self.assertRaisesRegex(ValueError, "V2 evidence"):
            check.propositions("scoreboard", row)

    def test_incomplete_or_duplicate_results_stop_scoring(self):
        fixture = next(w["transaction"] for w in self.wires if w["format"] == "v2")
        tests = self.results["tests"]
        sample = next(
            r for r in tests if r["sdk"] == "gill" and r["transaction"] == fixture
        )
        tests.remove(sample)
        with self.assertRaisesRegex(ValueError, "missing V2"):
            runtime.collect(self.results, self.wires)
        tests.extend([sample, sample])
        with self.assertRaisesRegex(ValueError, "duplicate V2"):
            runtime.collect(self.results, self.wires)

    def test_failure_ceiling_never_raises_a_low_score(self):
        fields = runtime.score_fields("anza-xyz/kit", {"check": {"points": 20}})
        self.assertEqual(fields["score"], 10)

    def test_complete_stable_pass_receives_runtime_points(self):
        evidence = {
            "package": "@solana/kit",
            "versions": ["8.7.0"],
            "version": "8.7.0",
            "fixtures": 4,
            "passed": 4,
            "unreadable": 0,
            "tested_at": "2026-12-23T01:43+00:00",
        }
        with patch.object(
            runtime, "measurements", return_value={"anza-xyz/kit": evidence}
        ):
            fields = runtime.score_fields(
                "anza-xyz/kit", {name: {"points": 20} for name in range(5)}
            )
        self.assertEqual(fields["runtime_status"], "PASSED")
        self.assertEqual(
            (
                fields["source_points"],
                fields["runtime_points"],
                fields["kib12_points"],
                fields["pq_runtime_points"],
                fields["score"],
            ),
            (50, 20, 0, 0, 70),
        )
        # Adding 12 KiB probes (+10) and PQ runtime (+20) reaches 100/100.
        full_evidence = {
            **evidence,
            "size_probes": {
                "tested_at": "2026-12-23T01:43+00:00",
                "exact_at_limit": {
                    "8192": {"passed": 2, "tested": 2},
                    "12288": {"passed": 3, "tested": 3},
                },
            },
            "pq_runtime": {
                "tested": 6,
                "passed": 6,
                "positive_passed": 3,
                "negative_rejected": 3,
                "outcomes": [
                    {"vector": "mldsa44_single_v2", "expected": "verify", "result": "verified", "bytes": 3902},
                    {"vector": "mldsa44_two_signer_12kib", "expected": "verify", "result": "verified", "bytes": 8730},
                    {"vector": "mixed_ed25519_mldsa44_v2", "expected": "verify", "result": "verified", "bytes": 4017},
                    {"vector": "mldsa44_forged_signature", "expected": "reject", "result": "rejected", "bytes": 3902},
                    {"vector": "mldsa44_tampered_message", "expected": "reject", "result": "rejected", "bytes": 3902},
                    {"vector": "mldsa44_wrong_pubkey", "expected": "reject", "result": "rejected", "bytes": 3902},
                ],
            },
        }
        with patch.object(
            runtime, "measurements", return_value={"anza-xyz/kit": full_evidence}
        ):
            full_fields = runtime.score_fields(
                "anza-xyz/kit", {name: {"points": 20} for name in range(5)}
            )
        self.assertEqual(
            (
                full_fields["source_points"],
                full_fields["runtime_points"],
                full_fields["kib12_points"],
                full_fields["pq_runtime_points"],
                full_fields["score"],
                full_fields["grade"],
            ),
            (50, 20, 10, 20, 100, "BROAD"),
        )
        # An 8 KiB cap prevents 12 KiB credit even if parser size probes pass.
        agave_head = runtime.KIB12_CAPS["apfitzge/agave"]["commit"]
        with patch.object(
            runtime, "measurements", return_value={"apfitzge/agave": full_evidence}
        ):
            capped_fields = runtime.score_fields(
                "apfitzge/agave",
                {name: {"points": 20} for name in range(5)},
                agave_head,
            )
        self.assertEqual(capped_fields["kib12_points"], 0)
        self.assertEqual(capped_fields["score"], 90)

        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        row = next(r for r in rows if r["repo"] == "solana-foundation/kora")
        for passed, status, score in [(4, "PASSED", 65), (3, "PARTIAL", 45)]:
            probe = dict(row["runtime_evidence"], passed=passed, unreadable=0)
            probe["outcomes"] = [
                {**outcome, "result": "ok" if i < passed else "read only"}
                for i, outcome in enumerate(probe["outcomes"])
            ]
            with patch.object(
                runtime, "measurements", return_value={row["repo"]: probe}
            ):
                row.pop("v2_failure", None)
                row.update(runtime.score_fields(row["repo"], row["checks"]))
                self.assertEqual((row["runtime_status"], row["score"]), (status, score))
                check.verify_snapshot(
                    "scoreboard", {"repos": [row], "total_repos": 1, "avg_score": score}
                )

    def test_invalid_fixture_metadata_fails_closed(self):
        wires = deepcopy(self.wires)
        fixture = next(w for w in wires if w["format"] == "v2")
        fixture["bytes"] += 1
        with self.assertRaisesRegex(ValueError, "Invalid V2 fixture metadata"):
            runtime.collect(self.results, wires)

    def test_fixture_bytes_must_match_the_pinned_suite(self):
        wires = deepcopy(self.wires)
        fixture = next(w for w in wires if w["format"] == "v2")
        raw = bytearray(base64.b64decode(fixture["wire"]))
        raw[-1] ^= 1
        fixture["wire"] = base64.b64encode(raw).decode()
        with self.assertRaisesRegex(ValueError, "fixture bytes"):
            runtime.collect(self.results, wires)

    def test_missing_build_from_runtime_results_fails_closed(self):
        results = deepcopy(self.results)
        results["tests"] = [
            row
            for row in results["tests"]
            if not (row["sdk"] == "@solana/kit" and row["version"] == "8.7.0")
        ]
        with self.assertRaisesRegex(ValueError, "missing or unexpected build"):
            runtime.collect(results, self.wires)

    def test_wallet_decode_only_result_cannot_earn_a_round_trip_pass(self):
        results = deepcopy(self.results)
        rows = [
            row for row in results["wallets"] if row["sdk"] == "@solflare-wallet/sdk"
        ]
        for row in rows:
            if row["subject"].startswith("v2 "):
                row["result"] = "read"
        evidence = runtime.collect(results, self.wires)["solflare-wallet/solflare-sdk"]
        self.assertEqual(evidence["passed"], 0)
        self.assertEqual(evidence["unreadable"], 0)
        with patch.object(
            runtime,
            "measurements",
            return_value={"solflare-wallet/solflare-sdk": evidence},
        ):
            self.assertEqual(
                runtime.score_fields(
                    "solflare-wallet/solflare-sdk",
                    {name: {"points": 20} for name in range(5)},
                )["runtime_status"],
                "PARTIAL",
            )

    def test_passing_result_with_error_is_rejected(self):
        results = deepcopy(self.results)
        row = next(
            row
            for row in results["tests"]
            if row["sdk"] == "gill"
            and row["version"] == "0.14.0"
            and row["transaction"]
            in {w["transaction"] for w in self.wires if w["format"] == "v2"}
        )
        row["result"] = "ok"
        row["error"] = "decoder warning"
        with self.assertRaisesRegex(ValueError, "passing outcome has an error"):
            runtime.collect(results, self.wires)

    def test_wrong_decoder_version_is_rejected_even_if_consistent(self):
        for row in self.results["wallets"]:
            if row["sdk"] == "@solflare-wallet/sdk":
                row["check"] = "reads signed transaction (web3.js 0.0.0)"
        with self.assertRaisesRegex(ValueError, "wallet lockfile"):
            runtime.collect(self.results, self.wires)

    def test_lean_recounts_the_individual_outcomes(self):
        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        row = next(r for r in rows if r["repo"] == "anza-xyz/kit")
        evidence = row["runtime_evidence"]
        evidence["outcomes"][0]["result"] = "ok"
        # Simulate a Python tally bug while keeping the published totals unchanged.
        with patch.object(
            runtime, "measurements", return_value={row["repo"]: evidence}
        ):
            with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
                check.verify_snapshot(
                    "scoreboard",
                    {"repos": [row], "total_repos": 1, "avg_score": row["score"]},
                )

    def test_missing_timezone_fails_closed(self):
        results = deepcopy(self.results)
        results["tested_at"] = results["tested_at"].replace("+00:00", "")
        with self.assertRaisesRegex(ValueError, "Missing test timezone"):
            runtime.collect(results, self.wires)

    def test_snapshot_rejects_missing_evidence_and_uncapped_total(self):
        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        r = next(r for r in rows if r["repo"] == "solana-foundation/kora")
        self.assertEqual((r["source_score"], r["score"]), (90, 30))
        r["score"], r["grade"] = 100, "BROAD"
        with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
            check.verify_snapshot(
                "scoreboard", {"repos": [r], "total_repos": 1, "avg_score": 100}
            )
        del r["v2_failure"]
        with self.assertRaisesRegex(ValueError, "V2 evidence"):
            check.propositions("scoreboard", r)

    @staticmethod
    def _full_pq_runtime():
        return {
            "tested": 6,
            "passed": 6,
            "positive_passed": 3,
            "negative_rejected": 3,
            "outcomes": [
                {"vector": "mldsa44_single_v2", "expected": "verify", "result": "verified", "bytes": 3902},
                {"vector": "mldsa44_two_signer_12kib", "expected": "verify", "result": "verified", "bytes": 8730},
                {"vector": "mixed_ed25519_mldsa44_v2", "expected": "verify", "result": "verified", "bytes": 4017},
                {"vector": "mldsa44_forged_signature", "expected": "reject", "result": "rejected", "bytes": 3902},
                {"vector": "mldsa44_tampered_message", "expected": "reject", "result": "rejected", "bytes": 3902},
                {"vector": "mldsa44_wrong_pubkey", "expected": "reject", "result": "rejected", "bytes": 3902},
            ],
        }

    def test_pq_runtime_full_suite_and_negative_controls(self):
        base_evidence = {
            "package": "@solana/kit",
            "versions": ["8.7.0"],
            "version": "8.7.0",
            "fixtures": 4,
            "passed": 4,
            "unreadable": 0,
            "tested_at": "2026-12-23T01:43+00:00",
            "size_probes": {
                "tested_at": "2026-12-23T01:43+00:00",
                "exact_at_limit": {
                    "8192": {"passed": 2, "tested": 2},
                    "12288": {"passed": 3, "tested": 3},
                },
            },
        }
        perfect_checks = {name: {"points": 20} for name in range(5)}

        # 1. Baseline 80/100 (no pq_runtime) -> adding full 6/6 pq_runtime reaches 100/100 BROAD.
        with patch.object(runtime, "measurements", return_value={"anza-xyz/kit": base_evidence}):
            baseline = runtime.score_fields("anza-xyz/kit", perfect_checks)
        self.assertEqual((baseline["pq_runtime_points"], baseline["score"], baseline["grade"]), (0, 80, "BROAD"))

        with_full_pq = {**base_evidence, "pq_runtime": self._full_pq_runtime()}
        with patch.object(runtime, "measurements", return_value={"anza-xyz/kit": with_full_pq}):
            full = runtime.score_fields("anza-xyz/kit", perfect_checks)
        self.assertEqual((full["pq_runtime_points"], full["score"], full["grade"]), (20, 100, "BROAD"))

        # 2. Failing a single negative control (forged signature accepted!) earns 0 PQ runtime points.
        forged_accepted = deepcopy(self._full_pq_runtime())
        forged_accepted["outcomes"][3]["result"] = "verified"
        forged_accepted["passed"] = 5
        forged_accepted["negative_rejected"] = 2
        with patch.object(
            runtime,
            "measurements",
            return_value={"anza-xyz/kit": {**base_evidence, "pq_runtime": forged_accepted}},
        ):
            failed_neg = runtime.score_fields("anza-xyz/kit", perfect_checks)
        self.assertEqual((failed_neg["pq_runtime_points"], failed_neg["score"]), (0, 80))

        # Lying about passed=6 when a negative control accepted forged sig also earns 0 points.
        forged_lied = deepcopy(self._full_pq_runtime())
        forged_lied["outcomes"][3]["result"] = "verified"
        self.assertFalse(runtime.pq_runtime_passed("anza-xyz/kit", {**base_evidence, "pq_runtime": forged_lied}))

        # 3. Fewer than 4 vectors, missing negative controls, duplicate vectors, or mismatched counts earn 0.
        short_suite = deepcopy(self._full_pq_runtime())
        short_suite["outcomes"] = short_suite["outcomes"][:3]
        short_suite.update(tested=3, passed=3, positive_passed=3, negative_rejected=0)

        only_positives = {
            "tested": 4,
            "passed": 4,
            "positive_passed": 4,
            "negative_rejected": 0,
            "outcomes": [
                {"vector": f"pos_{i}", "expected": "verify", "result": "verified", "bytes": 3902}
                for i in range(4)
            ],
        }
        only_negatives = {
            "tested": 4,
            "passed": 4,
            "positive_passed": 0,
            "negative_rejected": 4,
            "outcomes": [
                {"vector": f"neg_{i}", "expected": "reject", "result": "rejected", "bytes": 3902}
                for i in range(4)
            ],
        }
        non_dict_outcome = deepcopy(self._full_pq_runtime())
        non_dict_outcome["outcomes"][0] = "not-a-dict"
        bool_bytes_outcome = deepcopy(self._full_pq_runtime())
        bool_bytes_outcome["outcomes"][0]["bytes"] = True
        whitespace_vector = deepcopy(self._full_pq_runtime())
        whitespace_vector["outcomes"][0]["vector"] = "   "
        error_outcome = deepcopy(self._full_pq_runtime())
        error_outcome["outcomes"][3]["result"] = "error"
        mismatched_len = deepcopy(self._full_pq_runtime())
        mismatched_len["tested"] = 7
        mismatched_len["passed"] = 7

        duplicate_vec = deepcopy(self._full_pq_runtime())
        duplicate_vec["outcomes"][1]["vector"] = duplicate_vec["outcomes"][0]["vector"]

        for label, bad_pq in (
            ("fewer than 4 vectors", short_suite),
            ("no negative controls", only_positives),
            ("no positive controls", only_negatives),
            ("non-dict outcome", non_dict_outcome),
            ("boolean bytes", bool_bytes_outcome),
            ("whitespace-only vector", whitespace_vector),
            ("error outcome result", error_outcome),
            ("mismatched outcome length", mismatched_len),
            ("duplicate vector id", duplicate_vec),
            ("missing outcomes list", {"tested": 6, "passed": 6}),
        ):
            with self.subTest(case=label):
                self.assertFalse(
                    runtime.pq_runtime_passed("anza-xyz/kit", {**base_evidence, "pq_runtime": bad_pq})
                )

        # 4. Missing V2 8 KiB pass (PARTIAL or FAILED) blocks +20 PQ runtime points even with 6/6 PQ vectors.
        for fixtures, passed, unreadable, expected_status, expected_score in (
            (4, 3, 0, "PARTIAL", 50),
            (4, 0, 4, "FAILED", 30),
        ):
            non_passing_v2 = {
                **with_full_pq,
                "fixtures": fixtures,
                "passed": passed,
                "unreadable": unreadable,
            }
            with patch.object(
                runtime, "measurements", return_value={"anza-xyz/kit": non_passing_v2}
            ):
                blocked = runtime.score_fields("anza-xyz/kit", perfect_checks)
            self.assertEqual(blocked["runtime_status"], expected_status)
            self.assertEqual(blocked["pq_runtime_points"], 0)
            self.assertEqual(blocked["score"], expected_score)

    def test_lean_verifies_and_recounts_pq_runtime_outcomes(self):
        rows = json.loads((check.ROOT / "data/scoreboard.json").read_text())["repos"]
        row = next(r for r in rows if r["repo"] == "solana-foundation/explorer")
        full_pq = self._full_pq_runtime()

        # Full 6/6 PQ outcomes verify cleanly in Lean and add +20 points.
        with_pq = deepcopy(row["runtime_evidence"])
        with_pq["pq_runtime"] = full_pq
        updated = deepcopy(row)
        with patch.object(runtime, "measurements", return_value={row["repo"]: with_pq}):
            updated.update(runtime.score_fields(row["repo"], row["checks"], row["head_sha"]))
            self.assertEqual(updated["pq_runtime_points"], 20)
            self.assertEqual(updated["score"], row["score"] + 20)
            check.verify_snapshot(
                "scoreboard",
                {"repos": [updated], "total_repos": 1, "avg_score": updated["score"]},
            )

        # Tampering one negative outcome to "verified" while keeping passed=6 must fail in Lean.
        lied = deepcopy(with_pq)
        lied["pq_runtime"]["outcomes"][3]["result"] = "verified"
        lied["pq_runtime"]["negative_rejected"] = 2
        updated_lied = deepcopy(updated)
        updated_lied["runtime_evidence"] = lied
        with patch.object(runtime, "measurements", return_value={row["repo"]: lied}):
            with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
                check.verify_snapshot(
                    "scoreboard",
                    {"repos": [updated_lied], "total_repos": 1, "avg_score": updated_lied["score"]},
                )

        # Fewer than 4 vectors (even if 1 pos + 1 neg both pass) must be rejected by Lean.
        too_few = deepcopy(with_pq)
        too_few["pq_runtime"] = {
            "tested": 2,
            "passed": 2,
            "positive_passed": 1,
            "negative_rejected": 1,
            "outcomes": [full_pq["outcomes"][0], full_pq["outcomes"][3]],
        }
        updated_short = deepcopy(updated)
        updated_short["runtime_evidence"] = too_few
        with patch.object(runtime, "measurements", return_value={row["repo"]: too_few}):
            with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
                check.verify_snapshot(
                    "scoreboard",
                    {"repos": [updated_short], "total_repos": 1, "avg_score": updated_short["score"]},
                )

        # Positive-only or negative-only suites must be rejected by Lean's matchesPqEvidence.
        for label, outcomes, pos_p, neg_r in (
            (
                "positive-only",
                [{"vector": f"pos_{i}", "expected": "verify", "result": "verified", "bytes": 3902} for i in range(4)],
                4,
                0,
            ),
            (
                "negative-only",
                [{"vector": f"neg_{i}", "expected": "reject", "result": "rejected", "bytes": 3902} for i in range(4)],
                0,
                4,
            ),
        ):
            with self.subTest(case=label):
                skewed = deepcopy(with_pq)
                skewed["pq_runtime"] = {
                    "tested": 4,
                    "passed": 4,
                    "positive_passed": pos_p,
                    "negative_rejected": neg_r,
                    "outcomes": outcomes,
                }
                updated_skewed = deepcopy(updated)
                updated_skewed["runtime_evidence"] = skewed
                with patch.object(runtime, "measurements", return_value={row["repo"]: skewed}):
                    with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
                        check.verify_snapshot(
                            "scoreboard",
                            {"repos": [updated_skewed], "total_repos": 1, "avg_score": updated_skewed["score"]},
                        )
