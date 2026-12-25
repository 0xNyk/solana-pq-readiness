import json
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import audit
import constellation as scan
from verification.check import average
from verification.source import extractor, verify_sources


class ConstellationTests(unittest.TestCase):
    def score(self, files):
        with tempfile.TemporaryDirectory() as folder:
            for name, body in files.items():
                file = Path(folder) / name
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_text(body)
            return scan.analyze(Path(folder), "example/sdk", "a" * 40)["checks"]

    def test_partial_signals_do_not_combine_across_files(self):
        c = self.score(
            {
                "price.ts": "ComputeBudgetProgram.setComputeUnitPrice(config)",
                "limit.ts": "ComputeBudgetProgram.setComputeUnitLimit(args)",
            }
        )
        self.assertEqual(c["fee_efficiency"]["points"], 10)
        self.assertEqual(c["dynamic_compute"]["points"], 0)

    def test_pairs_with_source_provenance(self):
        c = self.score(
            {
                "client.ts": """const cu = simulation.value.unitsConsumed;
ComputeBudgetProgram.setComputeUnitLimit({units: cu});
ComputeBudgetProgram.setComputeUnitPrice({microLamports: price});
const height = lifetime.lastValidBlockHeight;
await rpc.sendRawTransaction(tx, {maxRetries: 3});
await client.sendTransactionToProposers(tx, proposers);
await client.getBundleStatuses(ids);
await rpc.getSignatureStatuses(signatures);"""
            }
        )
        self.assertEqual(sum(r["points"] for r in c.values()), 100)
        self.assertEqual([e["line"] for e in c["dynamic_compute"]["evidence"]], [1, 2])

    def test_skip_noise_and_no_credit_for_bundle_submission(self):
        c = self.score(
            {
                "src/thing.test.ts": "setComputeUnitPrice(x)",
                "tests/send.rs": "set_compute_unit_price(price);",
                "src/gen/rpc.ts": "getBundleStatuses(ids);",
                "src/main.ts": """/* setComputeUnitLimit(x)
setComputeUnitPrice(x) */
const text = "getSignatureStatuses() getBundleStatuses()";
client.sendBundle(bundle); // onBundleResult(cb)
const options = { maxRetries: 2 };""",
            }
        )
        self.assertTrue(all(r["status"] == "UNOBSERVED" for r in c.values()))

    def test_rust_and_ignore_decoded_fields(self):
        c = self.score(
            {
                "foo.rs": """let cu = estimate_compute_units(&tx);
let ix = ComputeBudgetInstruction::set_compute_unit_limit(cu);
let fee = ComputeBudgetInstruction::set_compute_unit_price(5);
let targets = self.unique_leader_tpu_sockets(fanout);"""
            }
        )
        self.assertEqual(c["fee_efficiency"]["points"], 20)
        self.assertEqual(c["dynamic_compute"]["points"], 20)
        self.assertEqual(c["routing"]["points"], 10)
        c = self.score(
            {
                "header.ts": "const config = {computeUnitLimit: 200000, priorityFeeLamports: 1n};"
            }
        )
        self.assertEqual(c["fee_efficiency"]["points"], 0)

    def test_ignore_unrelated_wrappers_and_dummies(self):
        c = self.score(
            {
                "client.ts": """
function confirm() { rpc.confirmTransaction(sig); }
function simulate() { rpc.simulateBundle(b); }
const dummy = [
  ComputeBudgetProgram.setComputeUnitLimit({units: 0}),
  ComputeBudgetProgram.setComputeUnitPrice({microLamports: 0n}),
];
rpc.sendTransaction(tx, {maxRetries: 0n});
"""
            }
        )
        self.assertEqual(c["bundle_ordering"]["points"], 10)
        self.assertEqual(c["fee_efficiency"]["points"], 0)
        self.assertEqual(c["expiry_retry"]["points"], 0)
        c = self.score(
            {
                "client.ts": """
function setPrice() { return setComputeUnitPrice(p); }
function setLimit() { return setComputeUnitLimit(cu); }
"""
            }
        )
        self.assertEqual(c["fee_efficiency"]["points"], 10)

    def test_ignore_tests_and_handle_rpc_strings(self):
        c = self.score(
            {
                "client.rs": """#[cfg(test)] mod tests { fn test() { set_compute_unit_price(p); } }
fn build() { set_compute_unit_limit(cu); }
// method: "simulateBundle"
fn send() { rpc.request("getBundleStatuses", ids); rpc.get_signature_statuses(ids); }
"""
            }
        )
        self.assertEqual(c["fee_efficiency"]["points"], 10)
        self.assertEqual(c["bundle_ordering"]["points"], 20)
        self.assertEqual(c["bundle_ordering"]["evidence"][0]["line"], 4)

    def test_estimation_after_maximum_limit_does_not_count_as_adjustment(self):
        c = self.score(
            {"sim.ts": "setComputeUnitLimit(MAX_CU); const cu = result.unitsConsumed;"}
        )
        self.assertEqual(c["dynamic_compute"]["points"], 10)
        c = self.score(
            {
                "size.ts": "setComputeUnitLimit({units: 1}); setComputeUnitPrice({microLamports: 1});"
            }
        )
        self.assertLess(c["fee_efficiency"]["points"], 20)

    def test_decimal_compute_multiplier_is_not_a_one_unit_placeholder(self):
        for body in (
            "const cu = sim.unitsConsumed; setComputeUnitLimit({units: 1.1 * cu}); setComputeUnitPrice({microLamports: 100});",
            "const cu = sim.unitsConsumed; setComputeUnitLimit(1.2 * cu); setComputeUnitPrice(100);",
            "const cu = sim.unitsConsumed; setComputeUnitLimit({units: 1 + cu}); setComputeUnitPrice({microLamports: 0.5 * fee});",
        ):
            with self.subTest(body=body):
                c = self.score({"src/fee.ts": body})
                self.assertEqual(c["fee_efficiency"]["points"], 20)
                self.assertEqual(c["dynamic_compute"]["points"], 20)
        for placeholder in (
            "setComputeUnitLimit({units: 1});",
            "setComputeUnitLimit({units: 1n});",
            "setComputeUnitLimit(1);",
            "setComputeUnitLimit(1, tx);",
            "setComputeUnitLimit({units: 0});",
            "setComputeUnitPrice({microLamports: 0n});",
        ):
            with self.subTest(placeholder=placeholder):
                c = self.score({"src/size.ts": placeholder})
                self.assertEqual(c["fee_efficiency"]["points"], 0)
        self.assertEqual(
            self.score({"src/size.rs": "fn f() { set_compute_unit_limit(1u32); }"})["fee_efficiency"]["points"],
            0,
        )

    def test_rust_lifetimes_on_one_line_do_not_hide_constellation_signals(self):
        c = self.score(
            {
                "src/send.rs": "fn build<'a>(cu: u32) { set_compute_unit_limit(cu); let _: &'a u8; }\n"
            }
        )
        self.assertEqual(c["fee_efficiency"]["points"], 10)

    def test_unclosed_escaped_quotes_mask_in_linear_time(self):
        for suffix in ("", '\nrpc.request("getBundleStatuses", ids);'):
            with self.subTest(suffix=bool(suffix)):
                hostile = 'fn f() { set_compute_unit_limit(cu); "' + r'\"' * 20000 + suffix + "\n}\n"
                start = time.monotonic()
                hits = scan.signals(hostile, rust=True)
                elapsed = time.monotonic() - start
                self.assertLess(elapsed, 1.0)
                self.assertTrue(any("limit" in s for s in hits))

    def test_only_repositories_without_client_code_leave_the_average(self):
        def row(code, repo="example/repo"):
            with tempfile.TemporaryDirectory() as d:
                (Path(d) / "a.rs").write_text(code)
                return scan.analyze(Path(d), repo, "0" * 40)

        nothing = row("fn transaction() {}")
        self.assertTrue(nothing["no_client"])
        self.assertNotIn("no_client", row("fn transaction() {}", "temporalxyz/nozomi-sdk"))
        for call in (
            "send_and_confirm_transaction_with_spinner",
            "send_and_confirm_transaction_with_spinner_and_commitment",
            "send_and_confirm_transaction_with_spinner_and_config",
            "signAndSendTransaction",
            "signAndSendTransactions",
        ):
            with self.subTest(call=call):
                sender = row(f"fn main() {{ client.{call}(&tx); }}")
                self.assertNotIn("no_client", sender)
                self.assertEqual(sender["scanner_inputs"], [["send"]])
        # The declaration and an unrelated option give no retry credit.
        for code in (
            "fn send_and_confirm_transaction_with_spinner(max_retries: Some(5)) {}",
            "fn main() { client.signAndSendTransaction(&tx); let c = Config { max_retries: Some(5) }; }",
        ):
            self.assertEqual(row(code)["score"], 0)
        paid = row("fn main() { set_compute_unit_price(5); }")
        self.assertEqual(average([nothing, paid]), 10)
        self.assertEqual(average([nothing]), 0)

    def test_storing_measured_compute_is_not_an_estimate(self):
        for code, points in (
            ("logs[i].unitsConsumed = Number(match.units);", 0),
            ("if (result.unitsConsumed == limit) stop();", 10),
            ("const cu = result.unitsConsumed;", 10),
        ):
            with self.subTest(code=code):
                self.assertEqual(self.score({"src/logs.ts": code})["dynamic_compute"]["points"], points)

    def test_go(self):
        budget = "fees.SetComputeUnitPrice(tx, p)\nfees.SetComputeUnitLimit(tx, res.UnitsConsumed)\n"
        checks = self.score({"client.go": "package c\nfunc f() {\n" + budget + "}\n"})
        self.assertEqual(checks["fee_efficiency"]["status"], "PASS")
        send = (
            "bh := latest.LastValidBlockHeight\n"
            "c.SendTransactionWithOpts(ctx, tx, rpc.TransactionOpts{MaxRetries: %s})\n"
        )
        for retries, status in (("&n", "PASS"), ("nil", "PARTIAL")):
            with self.subTest(retries=retries):
                checks = self.score({"client.go": "package c\nfunc f() {\n" + send % retries + "}\n"})
                self.assertEqual(checks["expiry_retry"]["status"], status)
        empty = self.score({"client.go": "package c\n", "client_test.go": "package c\nfunc f() {\n" + budget + "}\n"})
        self.assertEqual({c["points"] for c in empty.values()}, {0})

    def test_ignore_method_declarations(self):
        c = self.score(
            {
                "sdk.ts": """interface Service {
    sendTransactionToProposers(tx: Transaction): Promise<void>;
    onBundleResult(cb: Callback): void;
}
class Client {
    async isBlockhashValid(hash) { return false; }
}"""
            }
        )
        self.assertTrue(all(check["points"] == 0 for check in c.values()))

    def test_incomplete_run_preserves_snapshot(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "data.json"
            path.write_text("prior")
            with (
                patch.object(
                    scan.concurrent.futures,
                    "ProcessPoolExecutor",
                    scan.concurrent.futures.ThreadPoolExecutor,
                ),
                patch.object(scan, "scan_repo", side_effect=TimeoutError()),
                self.assertRaises(TimeoutError),
            ):
                scan.refresh([{"repo": "test/sdk"}], path)
            self.assertEqual(path.read_text(), "prior")

    def test_server_code_is_not_a_client_signal(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for folder in (*scan.SERVER_CODE, "client/", "sdk/rpc/src/"):
                (root / folder).mkdir(parents=True)
                (root / folder / "lib.rs").write_text("fn a() { rpc.is_blockhash_valid(&hash); }")
            self.assertEqual(
                [rel for rel, _ in scan.source_files(root)], ["client/lib.rs", "sdk/rpc/src/lib.rs"]
            )
            row = {"repo": "a/b", **scan.analyze(root, "a/b", "0" * 40)}
            # Lean selects the files on its own and has to agree.
            verify_sources(extractor(), root, "constellation", row)
            self.assertEqual(row["score"], 10)

    def test_a_folder_limited_repository_is_cloned_even_with_checkouts(self):
        repo = "Mythic-Project/solana-program-library"
        row = dict.fromkeys(("name", "category", "url", "stars", "language", "default_branch"), "")
        result = {"score": 0, "files_scanned": 1}
        with (
            patch.object(audit, "clone_snapshot", return_value="0" * 40) as clone,
            patch.object(scan, "analyze", return_value=result),
            patch.object(scan, "verify_sources", return_value={}),
        ):
            done = scan.scan_repo({**row, "repo": repo}, Path("/missing"), None)
        self.assertEqual(clone.call_args.args[3], ["governance"])
        self.assertEqual(done["scanned_paths"], ["governance"])

    def test_a_reviewed_sender_needs_its_file(self):
        row = json.loads((audit.DATA_DIR / "scoreboard.json").read_text())["repos"]
        row = next(r for r in row if r["repo"] == "temporalxyz/nozomi-sdk")
        with patch.object(audit, "clone_snapshot", return_value="0" * 40):
            with self.assertRaisesRegex(ValueError, "go/nozomi.go is gone"):
                scan.scan_repo(row, None, None)

    def test_all_repos_scored_and_evidence_pinned(self):
        d = json.loads((audit.DATA_DIR / "constellation.json").read_text())
        repos = d["repos"]
        self.assertEqual(d["total_repos"], len(audit.REPOS))
        self.assertCountEqual(
            [row["repo"].lower() for row in repos], [r[1].lower() for r in audit.REPOS]
        )
        self.assertEqual(
            d["avg_score"], average(repos)
        )
        for r in repos:
            if r.get("no_client"):
                self.assertEqual((r["score"], r["scanner_inputs"]), (0, []))
                self.assertNotIn(r["repo"], scan.SENDERS)
        self.assertLessEqual(set(scan.SENDERS), {r["repo"] for r in repos})
        for r in repos:
            self.assertEqual(r["score"], sum(c["points"] for c in r["checks"].values()))
            self.assertEqual(
                set(r["checks"]),
                {
                    "fee_efficiency",
                    "dynamic_compute",
                    "expiry_retry",
                    "routing",
                    "bundle_ordering",
                },
            )
            for c in r["checks"].values():
                self.assertEqual(
                    c["points"],
                    {"PASS": 20, "PARTIAL": 10, "UNOBSERVED": 0}[c["status"]],
                )
                self.assertEqual(bool(c["points"]), bool(c["evidence"]))
                for e in c["evidence"]:
                    self.assertTrue(
                        e["url"].startswith(
                            f"https://github.com/{r['repo']}/blob/{r['head_sha']}/"
                        )
                    )
                    self.assertTrue(e["url"].endswith(f"#L{e['line']}"))
