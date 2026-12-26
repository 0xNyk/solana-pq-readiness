import io
import json
import re
import subprocess
import tempfile
import time
import unittest
from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

import audit


class RepositoryIdentityTest(unittest.TestCase):
    def test_anchor_redirect_preserves_public_report_name(self):
        slug = "solana-foundation/anchor"
        info = {
            "id": 325891672,
            "full_name": "new-owner/anchor",
            "html_url": "https://github.com/new-owner/anchor",
            "default_branch": "master",
            "stargazers_count": 1,
        }
        with patch("audit.subprocess.run") as request:
            request.return_value.stdout = json.dumps(info)
            meta = audit.gh_meta(slug, None)
            self.assertEqual(meta["full_name"], slug)
            self.assertEqual(meta["html_url"], "https://github.com/" + slug)
            request.return_value.stdout = json.dumps(dict(info, id=1))
            with self.assertRaisesRegex(ValueError, "repository ID"):
                audit.gh_meta(slug, None)


class ReportsTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        self.snapshot = root / "scoreboard.json"
        self.summary = root / "AUDIT_SUMMARY.md"
        self.snapshot.write_bytes((audit.DATA_DIR / self.snapshot.name).read_bytes())
        self.original = json.loads(self.snapshot.read_text())
        self.expected_summary = (audit.BASE_DIR / self.summary.name).read_text()
        self.enterContext(patch.multiple(audit, DATA_DIR=root, BASE_DIR=root))
        self.enterContext(redirect_stdout(io.StringIO()))
        self.enterContext(redirect_stderr(io.StringIO()))

    def test_round_trip(self):
        timestamp = datetime.fromisoformat(self.original["generated_at"])
        audit.write_reports(self.original["repos"], timestamp)
        self.assertEqual(json.loads(self.snapshot.read_text()), self.original)
        self.assertEqual(self.summary.read_text(), self.expected_summary)

    def test_summary_write_failure_keeps_previous_snapshot(self):
        write = Path.write_text

        def fail_summary(path, *args, **kwargs):
            if path.name == self.summary.name:
                raise OSError("disk full")
            return write(path, *args, **kwargs)

        with patch.object(Path, "write_text", fail_summary), self.assertRaises(OSError):
            audit.write_reports(self.original["repos"], datetime(2025, 1, 1))
        self.assertEqual(json.loads(self.snapshot.read_text()), self.original)

    def test_partial_refresh_preserves_both_files(self):
        self.summary.write_text("unchanged")
        with patch.object(audit, "REPOS", audit.REPOS[:2]), patch.object(
            audit, "audit_repo", side_effect=[self.original["repos"][0], TimeoutError()]
        ), self.assertRaises(SystemExit):
            audit.main()
        self.assertEqual(json.loads(self.snapshot.read_text()), self.original)
        self.assertEqual(self.summary.read_text(), "unchanged")


class MissingRepositoryTest(unittest.TestCase):
    def test_only_a_404_keeps_the_last_verified_result(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            row = json.loads((audit.DATA_DIR / "scoreboard.json").read_text())["repos"][0]
            (root / "scoreboard.json").write_text(json.dumps({"repos": [row]}))
            item = ("Core SDKs & Frameworks", row["repo"], row["name"], None)
            for stderr, kept in (("gh: Not Found (HTTP 404)", True), ("gh: Server Error (HTTP 502)", False)):
                error = subprocess.CalledProcessError(1, "gh", stderr=stderr)
                with patch.multiple(audit, DATA_DIR=root, REPOS=[item]), patch.object(
                    audit, "audit_repo", side_effect=error
                ), patch.object(audit, "write_reports") as write, redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
                    if kept:
                        audit.main()
                        self.assertIn("404", write.call_args.args[0][0]["source_note"])
                    else:
                        with self.assertRaises(SystemExit):
                            audit.main()


class ScannerRegressionTest(unittest.TestCase):
    """Keep the source scanner's narrow matches stable as rules evolve."""

    def score_fixture(self, files: dict[str, str], *, full_name="example/repo"):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        for relative, contents in files.items():
            path = root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(contents, encoding="utf-8")

        meta = {
            "full_name": full_name,
            "stars": 1,
            "default_branch": "main",
            "pushed_at": "2026-12-21",
            "language": "TypeScript",
            "html_url": f"https://github.com/{full_name}",
        }
        item = ("Core SDKs & Frameworks", full_name, "Fixture", None)
        with patch.object(audit, "gh_meta", return_value=meta), patch.object(
            audit, "clone_snapshot", return_value="0123456789abcdef"
        ):
            return audit.score_checkout(item, root)

    def test_local_optional_ata_default_is_followed_through_a_barrel(self):
        result = self.score_fixture(
            {
                "src/helper.ts": (
                    "export function getAssociatedTokenAddress(mint, owner, "
                    "allowOwnerOffCurve: boolean = true) { return owner; }\n"
                ),
                "src/index.ts": 'export * from "./helper";\n',
                "src/consumer.ts": (
                    'import { getAssociatedTokenAddress } from "./index";\n'
                    "getAssociatedTokenAddress(mint, owner);\n"
                ),
            }
        )
        self.assertEqual(result["checks"]["off_curve"]["status"], "PASS")

    def test_external_ata_default_without_opt_in_stays_unsafe(self):
        result = self.score_fixture(
            {
                "src/consumer.ts": (
                    'import { getAssociatedTokenAddress } from "@solana/spl-token";\n'
                    "getAssociatedTokenAddress(mint, owner);\n"
                )
            }
        )
        self.assertEqual(result["checks"]["off_curve"]["status"], "FAIL")

    def test_explicit_false_ata_opt_in_stays_unsafe(self):
        result = self.score_fixture(
            {"src/consumer.ts": "getAssociatedTokenAddress(mint, owner, false);\n"}
        )
        self.assertEqual(result["checks"]["off_curve"]["status"], "FAIL")

    def test_off_curve_error_names_in_non_executable_contexts_are_ignored(self):
        result = self.score_fixture(
            {
                "src/errors.ts": (
                    'import { TokenOwnerOffCurveError } from "./types";\n'
                    "export class TokenOwnerOffCurveError extends Error {\n"
                    '    name = "TokenOwnerOffCurveError";\n'
                    "}\n"
                ),
                "src/consumer.ts": (
                    "// TokenOwnerOffCurveError is a public error name.\n"
                    'const errorName = "TokenOwnerOffCurveError";\n'
                    'const example = "if (!isOnCurve(owner)) throw new Error()";\n'
                    "/* if (!PublicKey.isOnCurve(owner)) return false; */\n"
                    "if (invalidMint) throw new TokenOwnerOffCurveError();\n"
                ),
            }
        )
        self.assertEqual(result["checks"]["off_curve"]["status"], "PASS")

    def test_multiline_optional_off_curve_guard_is_not_a_rejection(self):
        result = self.score_fixture(
            {
                "src/ata.ts": (
                    "function validate(owner, allowOwnerOffCurve = false) {\n"
                    "    if (\n"
                    "        !allowOwnerOffCurve &&\n"
                    "        !PublicKey.isOnCurve(owner)\n"
                    "    ) {\n"
                    "        throw new TokenOwnerOffCurveError();\n"
                    "    }\n"
                    "}\n"
                )
            }
        )
        self.assertEqual(result["checks"]["off_curve"]["status"], "PASS")

    def test_unrelated_throw_after_curve_check_is_not_a_rejection(self):
        result = self.score_fixture(
            {"src/consumer.ts": "if (!isOnCurve(owner)) { log(owner); }\n"
             "if (expired) throw new Error('expired');\n"}
        )
        self.assertEqual(result["checks"]["off_curve"]["status"], "PASS")

    def test_nested_callbacks_and_conditionals_do_not_reject_every_owner(self):
        for body in (
            "const report = () => { throw new Error(); }; allow(owner);",
            "if (allow) accept(); else throw new Error();",
            "if (strict) { return false; }",
        ):
            with self.subTest(body=body):
                result = self.score_fixture(
                    {"src/consumer.ts": "if (!isOnCurve(owner)) { " + body + " }"}
                )
                self.assertEqual(result["checks"]["off_curve"]["status"], "PASS")

    def test_curve_rejection_after_logging_remains_unsafe(self):
        result = self.score_fixture(
            {
                "src/reject.ts": (
                    "function reject(owner) {\n"
                    "    if (!PublicKey.isOnCurve(owner)) {\n"
                    "        log(owner);\n"
                    "        throw new TokenOwnerOffCurveError();\n"
                    "    }\n"
                    "}\n"
                )
            }
        )
        self.assertEqual(result["checks"]["off_curve"]["status"], "FAIL")

    def test_unrelated_optional_check_does_not_hide_curve_rejection(self):
        result = self.score_fixture(
            {
                "src/reject.ts": (
                    "function getAssociatedTokenAddress(mint, owner, "
                    "allowOwnerOffCurve: boolean = true) { return owner; }\n"
                    "function reject(owner, allowOwnerOffCurve) {\n"
                    "    if (allowOwnerOffCurve) return owner;\n"
                    "    if (!PublicKey.isOnCurve(owner)) {\n"
                    '        throw new Error("off curve");\n'
                    "    }\n"
                    "}\n"
                )
            }
        )
        self.assertEqual(result["checks"]["off_curve"]["status"], "FAIL")

    def test_source_walk_ignores_symlinked_code(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        (root / "real.ts").write_text("const source = true;\n", encoding="utf-8")
        (root / "linked.ts").symlink_to(root / "real.ts")
        self.assertEqual([relative for relative, _ in audit.walk_source_files(root)], ["real.ts"])

    def test_bare_transaction_version_flags_are_not_evidence(self):
        result = self.score_fixture(
            {
                "src/config.ts": (
                    "export const enable_tx_v1 = true;\n"
                    "export const enable_tx_v2 = true;\n"
                )
            }
        )
        self.assertEqual(result["checks"]["wire_limit"]["evidence"], [])
        self.assertEqual(result["checks"]["txv2_config"]["evidence"], [])

    def test_fee_config_evidence_uses_executable_code(self):
        for file, body in {
            "fee.rs": """
                let ix = ComputeBudgetInstruction::set_compute_unit_limit(units); // ConfigMask
                #[cfg(test)]
                mod tests {
                    fn example() { TransactionConfig::empty().with_priority_fee(100); }
                }
            """,
            "fee.ts": """
                const note = "TransactionV2.setConfig(config)";
                /* example
                   TransactionV2.setConfig(config);
                */
                ComputeBudgetProgram.setComputeUnitLimit(args);
            """,
        }.items():
            with self.subTest(file=file):
                check = self.score_fixture({file: body})["checks"]["txv2_config"]
                self.assertEqual(check["points"], 0)
                self.assertIn("ComputeBudget", check["evidence"][0]["snippet"])

    def test_web3js_transaction_v2_resource_limit_setters_count_as_header_config(self):
        prefix = "ComputeBudgetProgram.setComputeUnitLimit(args);\n"
        for body in (
            "tx.setPriorityFeeLamports(1000n);",
            "tx\n  .setComputeUnitLimit(200000);",
            "tx.setHeapSize?.(65536);",
            "build().setComputeUnitLimit(200000);",
            "tx.setComputeUnitLimit(200000);",
            "tx.setLoadedAccountsDataSizeLimit(2097152);",
            "tx.setHeapSize(256 * 1024);",
            "await tx.estimateAndSetResourceLimits();",
        ):
            with self.subTest(body=body):
                check = self.score_fixture({"src/fees.ts": "const tx = new TransactionV2();\n" + prefix + body})[
                    "checks"
                ]["txv2_config"]
                self.assertEqual(check["points"], 20)
        # The legacy program has the same method names, and so do builders that wrap it.
        v2 = "const tx = new TransactionV2();\n"
        for body in (
            v2 + "ComputeBudgetProgram\n  .setComputeUnitLimit(args);",
            v2 + "import { ComputeBudgetProgram as Budget } from '@solana/web3.js';\nBudget.setComputeUnitLimit(args);",
            v2 + "web3.ComputeBudgetProgram.setComputeUnitLimit(args);",
            v2 + "const { ComputeBudgetProgram: Budget } = require('web3');\nBudget.setComputeUnitLimit(args);",
            v2 + "const Budget = web3.ComputeBudgetProgram;\nBudget.setLoadedAccountsDataSizeLimit(args);",
            v2 + "ComputeBudgetProgram?.setComputeUnitLimit(args);",
            "builder.setComputeUnitLimit(5);",
            "canvas.setHeapSize(5);",
        ):
            with self.subTest(body=body):
                check = self.score_fixture({"src/fees.ts": prefix + body})["checks"]["txv2_config"]
                self.assertEqual(check["points"], 0)
        legacy = self.score_fixture({"src/fees.ts": prefix})["checks"]["txv2_config"]
        self.assertEqual(legacy["points"], 0)
        self.assertIn("setPriorityFeeLamports", legacy["fix"])

    def test_fee_config_ignores_test_only_legacy_calls_and_preserves_lines(self):
        fixture = {
            "fee.rs": "#[test]\nfn test_ix() { ComputeBudgetInstruction::set_compute_unit_limit(5); }",
            "fee.ts": "const example = 'ComputeBudgetProgram.setComputeUnitLimit(args)';",
        }
        check = self.score_fixture(fixture)["checks"]["txv2_config"]
        self.assertEqual(check["evidence"], [])
        fixture["fee.rs"] += "\nlet fee = v1_message.config.priority_fee.unwrap_or(0);"
        check = self.score_fixture(fixture)["checks"]["txv2_config"]
        self.assertEqual(check["points"], 20)
        self.assertEqual([e["line"] for e in check["evidence"]], [3])

    def test_kit_header_config_requires_a_setter_or_a_configured_message(self):
        prefix = (
            "ComputeBudgetProgram.setComputeUnitLimit(args);\n"
            "type Config = Pick<TransactionConfig, 'priorityFeeLamports'>;\n"
            "const computeUnitLimit = 200000;\n"
        )
        for body, points in (
            ("const tx = setTransactionMessageConfig(config, message);", 20),
            ("const tx = setTransactionMessagePriorityFeeLamports(fee, message);", 20),
            ("const tx = setTransactionMessagePriorityFeeLamports(undefined, message);", 0),
            ("const tx = setTransactionMessageComputeUnitPrice(price, message);", 0),
            ("const tx = Object.freeze({\nversion: 1, feePayer, instructions, config: Object.freeze(config) });", 20),
            ("const tx = {version: 1, feePayer, instructions, config};", 20),
            ("const tx = {version: 0, feePayer, instructions, config};", 0),
            ("const tx = {version: 1, feePayer, instructions, config: {}};", 0),
            ("const tx = setTransactionMessageConfig({}, message);", 0),
            ("const tx = {version: 1, feePayer, instructions: [{config: other}]};", 0),
            ("const tx = {version: 1}; const unrelated = {feePayer, instructions, config};", 0),
            ("declare function setTransactionMessageConfig(config: Config, m: Message): Message;", 0),
            ("// setTransactionMessageConfig(config, message)", 0),
        ):
            with self.subTest(body=body):
                result = self.score_fixture({"src/kit.ts": prefix + body})
                self.assertEqual(result["checks"]["txv2_config"]["points"], points)

    def test_sdk_ignores_non_key_buffers_without_hiding_legacy_calls(self):
        source = """
            import BN from 'bn.js';
            const bytes = decode(new BN(tag).toBuffer());
            const image = await sharp(path)
                .resize(width, height)
                .jpeg({ quality: 86 })
                .toBuffer();
            const example = "PublicKey.findProgramAddressSync(args)";
        """
        files = {
            "src/kit.ts": "import \'@solana/kit\';", "package.json": '{"dependencies":{"@solana/kit":"^5.0.0"}}',
            "src/client.ts": source,
        }
        self.assertEqual(self.score_fixture(files)["checks"]["sdk_readiness"]["points"], 20)
        for legacy in ("owner.toBuffer()", "PublicKey.findProgramAddressSync(args)"):
            with self.subTest(legacy=legacy):
                files["src/client.ts"] = source + f"consume(new BN(tag).toBuffer(), {legacy});"
                check = self.score_fixture(files)["checks"]["sdk_readiness"]
                self.assertEqual(check["points"], 10)
                self.assertEqual([e["line"] for e in check["evidence"]], [9])

    def test_sdk_ignores_buffers_with_an_argument(self):
        files = {"src/kit.ts": "import \'@solana/kit\';", "package.json": '{"dependencies":{"@solana/kit":"^5.0.0"}}'}
        for call, points in (
            ("TAG.toBuffer('le')", 20),
            ('TAG.toBuffer("le", 8)', 20),
            ("owner.toBuffer()", 10),
            ("TAG.toBuffer('le').equals(owner.toBuffer())", 10),
            ("m('a long string', /* note */ TAG.toBuffer('le'))", 20),
            ("log('zzzzzzzzzzzzzzzzzz'); new BN(x).toBuffer('le'), owner.toBuffer()", 10),
            ("owner.toBuffer( )", 10),
            ("x.toBuffer('le'); owner.toBuffer( )", 10),
        ):
            with self.subTest(call=call):
                files["src/client.ts"] = f"const bytes = {call};"
                self.assertEqual(self.score_fixture(files)["checks"]["sdk_readiness"]["points"], points)

    VERSIONED_SIZING = {
        "client/src/constant.rs": "pub const MAX_TRANSACTION_SIZE: usize = 1232;\n",
        "client/src/transaction/limits.rs": """
            use crate::{constant::MAX_TRANSACTION_SIZE, error::Error};
            fn max_transaction_size(message: &VersionedMessage) -> usize {
                match message {
                    VersionedMessage::V1(_) => v1::MAX_TRANSACTION_SIZE,
                    _ => MAX_TRANSACTION_SIZE,
                }
            }
        """,
    }

    def test_validator_name_cannot_clear_an_unresolved_wire_cap(self):
        for repo in audit.VALIDATOR_RUNTIME_REPOS:
            row = self.score_fixture({
                "src/rpc.rs": "const MAX_BASE64_SIZE: usize = 5464;\nif size > 1232 { return; }"
            }, full_name=repo)
            self.assertTrue(row["scanner_inputs"]["hardCap"])
            self.assertTrue(row["scanner_inputs"]["sizeSupport"])
            self.assertEqual(row["checks"]["wire_limit"]["status"], "PARTIAL")

    def test_version_aware_legacy_size_constant_is_not_a_wire_hardcap(self):
        check = self.score_fixture(self.VERSIONED_SIZING)["checks"]["wire_limit"]
        self.assertEqual(check["points"], 20)
        self.assertIn("V1", check["evidence"][0]["snippet"])
        self.assertNotIn("8,192", check["summary"])

    def test_unguarded_limit_still_flags_with_version_dispatch(self):
        for limit in ("MAX_TRANSACTION_SIZE", "1232"):
            with self.subTest(limit=limit):
                result = self.score_fixture({
                    **self.VERSIONED_SIZING,
                    "client/src/check.rs": f"fn reject(size: usize) -> bool {{ size > {limit} }}",
                })
                check = result["checks"]["wire_limit"]
                self.assertLess(check["points"], 20)
                self.assertIn(limit, check["evidence"][0]["snippet"])

    def test_shared_legacy_limit_in_another_crate_still_flags(self):
        for consumer in (
            "fn reject(size: usize) -> bool { size > client::constant::MAX_TRANSACTION_SIZE }",
            "use client::constant::MAX_TRANSACTION_SIZE as LIMIT; fn reject(size: usize) -> bool { size > LIMIT }",
        ):
            with self.subTest(consumer=consumer):
                result = self.score_fixture({**self.VERSIONED_SIZING, "api/src/lib.rs": consumer})
                self.assertEqual(result["checks"]["wire_limit"]["points"], 10)

    def test_rust_wire_limit_ignores_standalone_test_items(self):
        result = self.score_fixture({"src/lib.rs": """
            #[cfg(test)]
            pub(crate) fn fixture() { assert!(bytes.len() > 1232); }
            #[test]
            fn regression() { assert!(size > 1232); }
            #[cfg(test)]
            impl TestPacket { fn check() { assert!(bytes.len() > 1232); } }
        """})
        self.assertEqual(result["checks"]["wire_limit"]["points"], 20)

    def test_version_dispatch_does_not_exempt_another_crate(self):
        result = self.score_fixture({
            **self.VERSIONED_SIZING,
            "other/src/constant.rs": "const MAX_TRANSACTION_SIZE: usize = 1232;",
        })
        check = result["checks"]["wire_limit"]
        self.assertLess(check["points"], 20)
        self.assertEqual(check["evidence"][0]["file"], "other/src/constant.rs")

    def test_rust_wire_limit_ignores_test_fixtures_and_strings(self):
        source = """#[cfg(test)]
mod tests {
    #[test]
    fn keeps_oversized_fixtures() {
        assert!(bytes.len() > 1232, "corpus above the old 1232-byte cap");
    }
}
fn log() { println!("old 1232-byte cap"); }
"""
        check = self.score_fixture({"src/lib.rs": source})["checks"]["wire_limit"]
        self.assertEqual(check["points"], 20)
        self.assertEqual(check["evidence"], [])
        source += "const MAX_TX_SIZE: usize = 1232;\n"
        check = self.score_fixture({"src/lib.rs": source})["checks"]["wire_limit"]
        self.assertEqual(check["points"], 0)
        self.assertEqual(check["evidence"][0]["line"], 9)

    JS_LIMITS = {
        "client/src/transaction-size-limits.ts": """
            export const LEGACY_TRANSACTION_SIZE_LIMIT = 1232;
            export const V1_TRANSACTION_SIZE_LIMIT = 4096;
        """,
        "client/src/transaction-size.ts": """
            import { LEGACY_TRANSACTION_SIZE_LIMIT, V1_TRANSACTION_SIZE_LIMIT } from './transaction-size-limits';
            export function getTransactionSizeLimit(transaction: Transaction): number {
                const VERSION_FLAG_MASK = 0b10000000;
                const VERSION_NUMBER_MASK = 0b01111111;
                const firstByte = transaction.messageBytes[0];
                const isVersionOne = (firstByte & VERSION_FLAG_MASK) !== 0 && (firstByte & VERSION_NUMBER_MASK) === 1;
                return isVersionOne ? V1_TRANSACTION_SIZE_LIMIT : LEGACY_TRANSACTION_SIZE_LIMIT;
            }
            const sizeLimit = getTransactionSizeLimit(transaction);
        """,
        "client/src/transaction-message-size.ts": """
            import { LEGACY_TRANSACTION_SIZE_LIMIT, V1_TRANSACTION_SIZE_LIMIT } from './transaction-size-limits';
            export function getTransactionMessageSizeLimit(transactionMessage: TransactionMessage) {
                return transactionMessage.version === 1 ? V1_TRANSACTION_SIZE_LIMIT : LEGACY_TRANSACTION_SIZE_LIMIT;
            }
            const sizeLimit = getTransactionMessageSizeLimit(transactionMessage);
        """,
    }

    def test_js_versioned_limit_requires_v2_and_8192_for_full_credit(self):
        check = self.score_fixture(self.JS_LIMITS)["checks"]["wire_limit"]
        self.assertEqual(check["points"], 10)
        self.assertIn("V1_TRANSACTION_SIZE_LIMIT", check["evidence"][0]["snippet"])
        self.assertIn("4096", check["evidence"][1]["snippet"])
        v2 = {path: source.replace("4096", "8192")
              .replace("transactionMessage.version === 1", "transactionMessage.version === 1 || transactionMessage.version === 2")
              .replace("const isVersionOne", "const version = firstByte & VERSION_NUMBER_MASK; const usesV1SizeLimit")
              .replace("(firstByte & VERSION_NUMBER_MASK) === 1", "(version === 1 || version === 2)")
              .replace("return isVersionOne ?", "return usesV1SizeLimit\n  ?")
              for path, source in self.JS_LIMITS.items()}
        self.assertEqual(self.score_fixture(v2)["checks"]["wire_limit"]["points"], 20)
        for path, original in self.JS_LIMITS.items():
            with self.subTest(path=path):
                result = self.score_fixture({**v2, path: original})
                self.assertEqual(result["checks"]["wire_limit"]["points"], 10)

    JS_CASES = """
                switch (version) {
                    case 'legacy':
                    case 0:
                        return LEGACY_TRANSACTION_SIZE_LIMIT;
                    case 1:
                        return V1_TRANSACTION_SIZE_LIMIT;
                    default:
                        throw new SolanaError(NOT_SUPPORTED, { unsupportedVersion: version satisfies never });
                }
            }
    """
    JS_SWITCH = {
        **JS_LIMITS,
        "client/src/transaction-size.ts": """
            import { LEGACY_TRANSACTION_SIZE_LIMIT, V1_TRANSACTION_SIZE_LIMIT } from './transaction-size-limits';
            export function getTransactionSizeLimit(transaction: Transaction): number {
                const version = getTransactionVersionDecoder().decode(transaction.messageBytes);
        """ + JS_CASES + "const sizeLimit = getTransactionSizeLimit(transaction);",
        "client/src/transaction-message-size.ts": """
            import { LEGACY_TRANSACTION_SIZE_LIMIT, V1_TRANSACTION_SIZE_LIMIT } from './transaction-size-limits';
            export function getTransactionMessageSizeLimit(transactionMessage: TransactionMessage): number {
                const { version } = transactionMessage;
        """ + JS_CASES,
    }

    def test_js_switch_statement_scores_like_the_older_selector(self):
        check = self.score_fixture(self.JS_SWITCH)["checks"]["wire_limit"]
        self.assertEqual(check["points"], 10)
        self.assertIn("return V1_TRANSACTION_SIZE_LIMIT", check["evidence"][0]["snippet"])
        v2 = {path: source.replace("4096", "8192").replace("case 1:", "case 1: case 2:")
              for path, source in self.JS_SWITCH.items()}
        self.assertEqual(self.score_fixture(v2)["checks"]["wire_limit"]["points"], 20)
        for path, original in self.JS_SWITCH.items():
            with self.subTest(path=path):
                self.assertEqual(self.score_fixture({**v2, path: original})["checks"]["wire_limit"]["points"], 10)
        path = "client/src/transaction-size.ts"
        unsafe = self.JS_SWITCH[path].replace("throw new SolanaError(NOT_SUPPORTED, { unsupportedVersion: version satisfies never });", "return LEGACY_TRANSACTION_SIZE_LIMIT;")
        self.assertEqual(self.score_fixture({**self.JS_SWITCH, path: unsafe})["checks"]["wire_limit"]["points"], 0)

    def test_js_legacy_limit_requires_real_same_package_dispatch(self):
        path = "client/src/transaction-size.ts"
        for source in (
            "/*" + self.JS_LIMITS[path] + "*/",
            self.JS_LIMITS[path].replace("(firstByte & VERSION_FLAG_MASK) !== 0 && ", ""),
            self.JS_LIMITS[path].replace("getTransactionSizeLimit(transaction);", "123;"),
        ):
            with self.subTest(source=source):
                files = {**self.JS_LIMITS, path: source}
                self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], 0)
        for extra in (
            "const MAX_TX_SIZE = 1232;",
            "const reject = size > LEGACY_TRANSACTION_SIZE_LIMIT;",
            "import { LEGACY_TRANSACTION_SIZE_LIMIT as limit } from 'client';",
            "export const LEGACY_TRANSACTION_SIZE_LIMIT = 1232;",
        ):
            with self.subTest(extra=extra):
                files = {**self.JS_LIMITS, "other/src/check.ts": extra}
                check = self.score_fixture(files)["checks"]["wire_limit"]
                self.assertIn("1232", check["evidence"][0]["snippet"])

    def test_offchain_wallet_limit_does_not_hide_transaction_caps(self):
        declaration = "const MAX_HARDWARE_WALLET_SIGNABLE_MESSAGE_BYTES = 1232;"
        path = "packages/offchain-messages/src/message-v0.ts"
        check = self.score_fixture({path: declaration})["checks"]["wire_limit"]
        self.assertEqual(check["evidence"], [])
        for files in (
            {path: declaration + " const MAX_TX_SIZE = 1232;"},
            {"src/transaction.ts": declaration},
        ):
            self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], 0)

    def test_rust_offchain_limit_does_not_hide_instruction_caps(self):
        offchain = "fn parse_offchain_message(len: usize) { let message_len = len; if message_len > 1232 { return; } }"
        for source, points in ((offchain, 20), (offchain + "\nfn parse(size: usize) { check(size > 1232); }", 0),
                               ("fn parse() { limited_deserialize::<T, 1232>(data); }", 0)):
            check = self.score_fixture({"src/lib.rs": source})["checks"]["wire_limit"]
            self.assertEqual(check["points"], points, source)

    def test_own_v1_limit_beside_a_grouped_legacy_limit_is_partial(self):
        source = "const V0_MAX_TRANSACTION_SIZE = 1_232;\n"
        self.assertEqual(self.score_fixture({"src/size.ts": source})["checks"]["wire_limit"]["points"], 0)
        source += "const V1_MAX_TRANSACTION_SIZE = 4_096;\n"
        self.assertEqual(self.score_fixture({"src/size.ts": source})["checks"]["wire_limit"]["points"], 0)
        source += "const limit = version === 1 ? V1_MAX_TRANSACTION_SIZE : V0_MAX_TRANSACTION_SIZE;\n"
        self.assertEqual(self.score_fixture({"src/size.ts": source})["checks"]["wire_limit"]["points"], 10)

    def test_kit_compute_budget_instructions_count_as_legacy_fees(self):
        source = "add(getSetComputeUnitPriceInstruction({ microLamports }));\n" * 3
        self.assertEqual(self.score_fixture({"src/fees.ts": source})["checks"]["txv2_config"]["points"], 0)

    def test_v1_config_import_is_header_configuration(self):
        source = "use solana_message::v1::{\n  Message, TransactionConfig as Config,\n};\nfn f() { ComputeBudgetInstruction::set_compute_unit_price(1); }"
        check = self.score_fixture({"src/lib.rs": source})["checks"]["txv2_config"]
        self.assertEqual((check["points"], check["evidence"][0]["line"]), (20, 2))
        source = source.replace("v1::{", "rpc::{").replace("TransactionConfig", "RpcTransactionConfig")
        self.assertEqual(self.score_fixture({"src/lib.rs": source})["checks"]["txv2_config"]["points"], 0)

    def test_curve25519_encryption_is_not_quantum_safe(self):
        for source in ("use solana_ed25519::scalar::Scalar;", "use curve25519_dalek::scalar::Scalar;",
                       "use solana_signature::{Signature, SIGNATURE_BYTES};"):
            self.assertEqual(self.score_fixture({"src/lib.rs": source})["checks"]["crypto_assumptions"]["points"], 0, source)

    def test_ed25519_use_through_other_libraries_is_found(self):
        for path, source in (
            ("src/a.ts", "import * as ed from '@noble/ed25519';"),
            ("src/a.ts", "const keys = await crypto.subtle.generateKey('Ed25519', true, ['sign']);"),
            ("src/a.ts", "const size = compiled.header.numSignerAccounts * 64;"),
            ("src/a.ts", "const size = 1 + 64 * numSigners;"),
            ("src/a.ts", "send({ SigningAlgorithm: SigningAlgorithmSpec.ED25519_SHA_512 });"),
            ("src/a.rs", "keystore::algorithms::ed25519::sign(seed);"),
            ("src/a.rs", "let end = header.num_required_signatures as usize * 64;"),
        ):
            self.assertEqual(self.score_fixture({path: source})["checks"]["crypto_assumptions"]["points"], 0, source)

    def test_passkey_signature_length_is_not_a_solana_signature(self):
        check = "if (signature.length !== 64) return false;\n"
        for source, points in ((check + "return p256.verify(signature, hash, key);", 10), (check, 0),
                               (check + "return p256.verify(s) || ed25519.verify(s);", 0)):
            result = self.score_fixture({"src/a.ts": source})
            self.assertEqual(result["checks"]["crypto_assumptions"]["points"], points, source)

    def test_ml_dsa_44_names_count_but_fixtures_and_stories_do_not(self):
        source = "const SIGNATURE_BYTES = 64;\n"
        support = "if (isMlDsa44Signature(signature)) return scheme.mlDsa44;"
        # PQ primitives plus a hardcoded 64-byte signature size earn PARTIAL (10) and cite the 64-byte line first.
        with_fixed = self.score_fixture({"src/a.ts": source + support})["checks"]["crypto_assumptions"]
        self.assertEqual((with_fixed["status"], with_fixed["points"]), ("PARTIAL", 10))
        self.assertIn("64-byte", with_fixed["summary"])
        self.assertTrue(with_fixed["fix"].endswith("."))
        self.assertEqual(len(with_fixed["evidence"]), 2)
        self.assertIn("SIGNATURE_BYTES = 64", with_fixed["evidence"][0]["snippet"])
        self.assertIn("isMlDsa44Signature", with_fixed["evidence"][1]["snippet"])
        without_fixed = self.score_fixture({"src/a.ts": support})["checks"]["crypto_assumptions"]
        self.assertEqual((without_fixed["status"], without_fixed["points"]), ("PASS", 20))
        # No classical Ed25519 coupling and no PQ primitives earn PARTIAL (10).
        neither = self.score_fixture({"src/a.ts": "export const ok = true;\n"})["checks"]["crypto_assumptions"]
        self.assertEqual((neither["status"], neither["points"]), ("PARTIAL", 10))
        self.assertIn("no post-quantum signature support", neither["summary"].lower())
        self.assertTrue(neither["fix"].endswith("."))
        for path in ("src/__fixtures__/b.ts", "src/__stories__/b.ts", "src/b.stories.tsx"):
            files = {"src/a.ts": source, path: support}
            self.assertEqual(self.score_fixture(files)["checks"]["crypto_assumptions"]["points"], 0, path)

    def test_helpers_that_build_budget_instructions(self):
        for path, code, points in (
            # A single fee instruction counts as optional.
            ("src/a.ts", "tx.add(setComputeUnitPrice(umi, { microLamports: 1 }));", 10),
            ("src/a.ts", "setComputeUnitLimit(this.context.umi, { units: 1 });", 0),
            ("src/a.ts", "export function setComputeUnitLimit(\n  context: Pick<Context>,\n  input: Args\n) {}", 0),
            ("src/a.rs", "ixs.extend(ComputeBudgetIxs::new(limit, price));", 0),
            ("src/a.rs", "vec![compute_budget(2, STEP_LIMIT), compute_budget(1, STEP_HEAP)]", 0),
            ("src/a.rs", "data.push(SET_COMPUTE_UNIT_LIMIT);", 0),
            ("src/a.rs", "data.push(SET_COMPUTE_UNIT_PRICE);", 0),
            # Local setters, heap requests and decoders send no fee instruction.
            ("src/a.ts", "setComputeUnitLimit(event.target.value);", 20),
            ("src/a.ts", "class A { setComputeUnitLimit(context: Ctx) {} }", 20),
            ("src/a.rs", "vec![compute_budget(1, STEP_HEAP)]", 20),
            ("src/a.rs", "match data[0] { SET_COMPUTE_UNIT_LIMIT => parse(data) }", 20),
        ):
            with self.subTest(code=code):
                self.assertEqual(self.score_fixture({path: code})["checks"]["txv2_config"]["points"], points)

    def test_modern_sdk_counts_only_when_the_source_imports_it(self):
        kit, v3 = '{"dependencies":{"@solana/kit":"^8.0.0"}}', '{"peerDependencies":{"@solana/web3.js":"^3.2.1"}}'
        both = '{"dependencies":{"@solana/kit":"^8.0.0","@solana/web3.js":"^1.98.0"}}'
        call = "PublicKey.findProgramAddressSync(seeds, id);"
        for manifest, code, points in (
            (kit, "import { address } from '@solana/kit';", 20),
            (kit, "import {\n  address,\n} from \"@solana/addresses\";", 20),
            (kit, "const kit = require('@solana/kit');", 20),
            (kit, "const kit = await import('@solana/kit');", 20),
            (kit, "export const x = 1;", 10),
            (kit, "// import { address } from '@solana/kit';", 10),
            (kit, "import { AccountLayout } from '@solana/spl-token';", 10),
            (kit, "import { useWallet } from '@solana/wallet-adapter-react';", 10),
            (kit, "import { fromLegacyPublicKey } from '@solana/compat';", 20),
            (kit, "import { sequentialInstructionPlan } from '@solana/instruction-plans';", 20),
            (kit, "import type { Slot } from '@solana/rpc-types';", 20),
            (kit, "import { getTransferInstruction } from '@solana-program/token';", 20),
            (kit, "export * from '@solana/kit';", 20),
            (v3, "import { PublicKey } from '@solana/web3.js';", 20),
            (both, "import { PublicKey } from '@solana/web3.js';", 10),
            (both, "import { PublicKey } from '@solana/web3.js';\n" + call, 0),
            (both, "import { address } from '@solana/kit';\n" + call, 10),
            (both, "import { address } from '@solana/kit';\nWeb3JsPublicKey.findProgramAddressSync(seeds, id);", 10),
        ):
            with self.subTest(code=code, manifest=manifest):
                row = self.score_fixture({"package.json": manifest, "src/a.ts": code})
                self.assertEqual(row["checks"]["sdk_readiness"]["points"], points)
        v1 = '{"dependencies":{"@solana/web3.js":"^1.98.0"}}'
        code = "import { PublicKey } from '@solana/web3.js';"
        for folder, points in (("old", 10), ("new", 20)):
            files = {"old/package.json": v1, "new/package.json": v3, f"{folder}/src/a.ts": code}
            self.assertEqual(self.score_fixture(files)["checks"]["sdk_readiness"]["points"], points)
        for version in ("^1.2.0", "~1.3.4", "1.3.2"):
            files = {"package.json": v1.replace("^1.98.0", version), "src/a.ts": code}
            self.assertEqual(self.score_fixture(files)["checks"]["sdk_readiness"]["points"], 10)
        generated = '{"devDependencies":{"@solana/kit":"^8.0.0","@codama/renderers-js":"^2.2.0"}}'
        row = self.score_fixture({"package.json": generated, "src/lib.rs": ""})
        self.assertEqual(row["checks"]["sdk_readiness"]["points"], 20)
        row = self.score_fixture({"package.json": kit, "src/a.ts": "", "tests/a.ts": "import '@solana/kit';"})
        self.assertIn("no scanned source file imports it", row["checks"]["sdk_readiness"]["summary"])

    def test_pure_non_js_repos_pass_sdk_readiness(self):
        rust_only = self.score_fixture({"Cargo.toml": '[package]\nname = "demo"\n', "src/lib.rs": "pub fn f() {}\n"})
        self.assertEqual(rust_only["checks"]["sdk_readiness"]["status"], "PASS")
        self.assertEqual(rust_only["checks"]["sdk_readiness"]["points"], 20)
        self.assertEqual(rust_only["checks"]["sdk_readiness"]["fix"], "")
        self.assertIn("non-JS", rust_only["checks"]["sdk_readiness"]["summary"])

        go_only = self.score_fixture({"main.go": "package main\nfunc main() {}\n"})
        self.assertEqual(go_only["checks"]["sdk_readiness"]["status"], "PASS")
        self.assertEqual(go_only["checks"]["sdk_readiness"]["points"], 20)

        js_manifest_without_sdk = self.score_fixture({"package.json": '{"name":"demo"}', "src/a.ts": "export const x = 1;\n"})
        self.assertEqual(js_manifest_without_sdk["checks"]["sdk_readiness"]["status"], "PARTIAL")
        self.assertEqual(js_manifest_without_sdk["checks"]["sdk_readiness"]["points"], 10)

    def test_wrapped_and_renamed_budget_calls_are_legacy(self):
        for path, code, line in (
            ("src/a.ts", "ComputeBudgetProgram\n  .setComputeUnitLimit(x);", 1),
            ("src/a.ts", "tx.add(\n  web3.ComputeBudgetProgram.\n  setComputeUnitPrice(x));", 2),
            ("src/a.ts", "import { ComputeBudgetProgram as CB } from 'web3';\nCB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "const CB = web3.ComputeBudgetProgram;\nCB\n  .setComputeUnitLimit(x);", 2),
            ("src/a.ts", "const CB: typeof ComputeBudgetProgram = ComputeBudgetProgram\nCB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "const { Keypair, ComputeBudgetProgram: CB } = require('web3');\nCB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "const { ComputeBudgetProgram: CB }: Web3 = web3;\nCB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "const { ComputeBudgetProgram: CB }: { ComputeBudgetProgram: Api } = web3;\nCB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "const { a: { b }, ComputeBudgetProgram: CB } = web3;\nCB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "const { web3: { ComputeBudgetProgram: CB }, b } = sdk;\nCB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "function f({ ComputeBudgetProgram: CB }: Web3, n: number): void {\n  CB.setComputeUnitLimit(x); }", 2),
            ("src/a.ts", "function f({ ComputeBudgetProgram: CB }: Web3): { a: B } {\n  CB.setComputeUnitLimit(x); }", 2),
            ("src/a.ts", "function f({ ComputeBudgetProgram: CB }: Web3): { a: { b: C } } {\n  CB.setComputeUnitLimit(x); }", 2),
            ("src/a.ts", "const f = ({ ComputeBudgetProgram: CB }): { a: B }[] =>\n  CB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "const f = ({ ComputeBudgetProgram: CB }) =>\n  CB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "for (const { ComputeBudgetProgram: CB } of all)\n  CB.setComputeUnitLimit(x);", 2),
            ("src/a.ts", "tx.add((web3.ComputeBudgetProgram).setComputeUnitLimit(x));", 1),
            ("src/a.rs", "use budget::ComputeBudgetInstruction as Budget;\nfn a() { Budget::set_compute_unit_limit(1); }", 2),
        ):
            with self.subTest(code=code):
                check = self.score_fixture({path: code})["checks"]["txv2_config"]
                self.assertEqual((check["status"], [e["line"] for e in check["evidence"]]), ("FAIL", [line]))
        for code in (
            "import { ComputeBudgetProgram as CB } from 'web3';\nother.CB.setComputeUnitLimit(x);",
            "const CB = ComputeBudgetProgram.programId;\nCB.setComputeUnitLimit(x);",
            "const CB = ComputeBudgetProgram\n  .programId;\nCB.setComputeUnitLimit(x);",
            "const CB = v1 ? web3.ComputeBudgetProgram : builder;\nbuilder.setComputeUnitLimit(x);",
            "mock(() => ({ ComputeBudgetProgram: actual }));\nactual.setComputeUnitLimit(x);",
            "mock({ ComputeBudgetProgram: actual }, () => {});\nactual.setComputeUnitLimit(x);",
            "const all = { ComputeBudgetProgram: actual }\nactual.setComputeUnitLimit(x);",
            "if (f({ ComputeBudgetProgram: actual })) {\nactual.setComputeUnitLimit(x); }",
            "const a = ok ? mock({ ComputeBudgetProgram: actual }) : {};\nactual.setComputeUnitLimit(x);",
            "mock({ ComputeBudgetProgram: actual });\nactual.setComputeUnitLimit(x);",
            "ComputeBudgetProgram\n  .programId;",
        ):
            with self.subTest(code=code):
                self.assertEqual(self.score_fixture({"src/a.ts": code})["checks"]["txv2_config"]["points"], 20)

    def test_only_transaction_signing_counts_as_ml_dsa_support(self):
        signature = "use solana_ed25519::VerificationKey;"
        signer = "pub fn sign_transaction(key: &MlDsa44Keypair) {}"
        sdk, other = "anza-xyz/solana-sdk", "example/repo"
        for repo, path, code, points in (
            # The vote key names of SIMD-0772 never count, in any spelling.
            *((other, path, code, 0) for path, code in (
                ("src/a.rs", "pub struct RegisterMlDsa44PubkeyArgs;"),
                ("src/a.rs", "VoteInstruction::UnregisterMlDsa44Pubkey => {}"),
                ("src/a.rs", "register_ml_dsa_44_pubkey(ML_DSA_44_POP_CONTEXT); verify_ml_dsa_44_pop(&args);"),
                ("src/a.rs", "derive_ml_dsa_44_pubkey_address(vote);"),
                ("src/a.ts", "getRegisterMlDsa44PubkeyInstruction({});"),
                ("src/a.ts", "VoteProgram.registerMlDsa44Pubkey(params); createUnregisterMlDsa44PubkeyInstruction();"),
                ("src/a.ts", "generateMlDsa44PopMessage(vote); verifyMlDsa44PopSignature(); mlDsa44Pop();"),
                ("solana-vote-interface-5.0.0/src/a.rs", "pub const ML_DSA_44_SIGNATURE_SIZE: usize = 2420;"),
                ("src/a.rs", "use solana_vote_interface::state::ML_DSA_44_SIGNATURE_SIZE;"),
                ("programs/vote-interface/src/a.rs", "pub const ML_DSA_44_SIGNATURE_SIZE: usize = 2420;"),
            )),
            # Other ML-DSA names do.
            (other, "src/a.rs", signer, 20),
            (other, "src/a.rs", f"fn a() {{ register_ml_dsa_44_pubkey(); }} {signer}", 20),
            (other, "src/a.rs", f"use solana_vote_interface::state::VoteState; {signer}", 20),
            (other, "src/a.rs", "pub const ML_DSA_44_SIGNATURE_SIZE: usize = 2420;", 20),
            (other, "src/a.rs", "fn check(key: &MlDsa44Pubkey) {}", 20),
            (other, "src/a.ts", "const mlDsa44Population = 1;", 20),
            (sdk, "vote-interface/Cargo.toml", '[dependencies]\nfips204 = "1"', 0),
            (sdk, "typed-signature/src/a.rs", signer, 20),
            (sdk, "typed-signature/Cargo.toml", '[dependencies]\nfips204 = "1"', 20),
            ("tkhq/sdk", "packages/api-key-stamper/src/a.ts", "ml_dsa44.sign(body, key);", 0),
            ("tkhq/sdk", "packages/solana/src/a.ts", "ml_dsa44.sign(message, key);", 20),
            ("Crossmint/crossmint-sdk", "packages/wallets/src/utils/device-signers/device-keys.ts", "const ML_DSA_87_PUBLIC_KEY_BYTES = 2592;", 0),
            ("Crossmint/crossmint-sdk", "packages/wallets/src/wallets/solana.ts", "ml_dsa44.sign(message, key);", 20),
        ):
            with self.subTest(repo=repo, path=path, code=code):
                row = self.score_fixture({"signature/src/lib.rs": signature, path: code}, full_name=repo)
                self.assertEqual(row["checks"]["crypto_assumptions"]["points"], points)

    def test_typescript_wire_limit_ignores_inline_comments(self):
        for suffix in ("", " // 1232", " /* 1232 */"):
            with self.subTest(suffix=suffix):
                source = "export const TX_SIZE_LIMIT = packetSize;" + suffix
                check = self.score_fixture({"src/constants.ts": source})["checks"]["wire_limit"]
                self.assertEqual(check["points"], 20)
                self.assertEqual(check["evidence"], [])

    def test_packet_constant_counts_only_where_it_limits_a_transaction(self):
        limits = {
            "src/inline.ts": "const PACKET_DATA_SIZE = 1232; if (serialized.length > PACKET_DATA_SIZE) throw Error();",
            "src/a.ts": "if (serialized.length > PACKET_DATA_SIZE) throw new Error('too large');",
            "src/b.ts": "export const TX_SIZE_LIMIT = PACKET_DATA_SIZE;",
            "src/c.rs": "let size_max = (PACKET_DATA_SIZE - serialized_size) / size_per_ix;",
            "src/d.rs": "let too_big = bytes.len() >= solana_sdk::packet::PACKET_DATA_SIZE;",
        }
        for path, source in limits.items():
            with self.subTest(source=source):
                self.assertEqual(self.score_fixture({path: source})["checks"]["wire_limit"]["points"], 0)
        harmless = {
            "src/a.ts": "import { PACKET_DATA_SIZE } from '@solana/web3.js';",
            "src/b.rs": "pub const PACKET_DATA_SIZE: usize = 1280 - 40 - 8;",
            "src/c.rs": "const WRITE_CHUNK_SIZE: usize = PACKET_DATA_SIZE - HEADER;",
            "src/d.rs": "let c = config().with_limit::<PACKET_DATA_SIZE>();",
            "offchain-message/src/lib.rs": "pub const MAX_LEN: usize = PACKET_DATA_SIZE - HEADER_LEN;",
        }
        for path, source in harmless.items():
            with self.subTest(source=source):
                self.assertEqual(self.score_fixture({path: source})["checks"]["wire_limit"]["points"], 20)

    def test_version_switch_between_named_limits_is_partial(self):
        files = {
            "src/limits.ts": "export const OLD_TX_SIZE_LIMIT = 1_232;\nexport const NEW_LIMIT = 4096;",
            "src/build.ts": "import { NEW_LIMIT, OLD_TX_SIZE_LIMIT } from './limits';\nconst size = (version: number) => version === 1 ? NEW_LIMIT : OLD_TX_SIZE_LIMIT;",
        }
        check = self.score_fixture(files)["checks"]["wire_limit"]
        self.assertEqual((check["points"], check["evidence"][0]["file"]), (10, "src/build.ts"))
        files["src/other.ts"] = "if (size > OLD_TX_SIZE_LIMIT) throw new Error('too large');"
        self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], 0)
        del files["src/other.ts"]
        files["src/limits.ts"] = files["src/limits.ts"].replace("4096", "8192")
        self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], 20)

    def test_written_out_v1_limit_is_partial(self):
        capped = {
            "src/a.ts": "const V1_TRANSACTION_SIZE_LIMIT = 4096;\nif (wire.length > V1_TRANSACTION_SIZE_LIMIT) throw new Error();",
            "src/a.rs": "const TRANSACTION_BYTES_MAX: usize = 4_096;\nfn f(b: &[u8]) -> bool { b.len() > TRANSACTION_BYTES_MAX }",
            "src/b.rs": "const QUIC_MAX_PAYLOAD_BYTES: usize = 4096;\nfn f() -> bool { transaction.len() > QUIC_MAX_PAYLOAD_BYTES }",
            "src/c.rs": "const MAX_BASE64_SIZE: usize = 5464;\nfn f() -> (usize, usize) { (MAX_BASE64_SIZE, v1::MAX_TRANSACTION_SIZE) }",
            "a.go": "package a\nconst (\n\tLegacySize = 1024 \n\t \n\tPacketDataSize = 4096\n)\nfunc f(w []byte) bool { return len(w) > PacketDataSize }",
            "src/b.ts": "const MAX_TRANSACTION_SIZE_V1 = 4096;\nconst max = newer ? MAX_TRANSACTION_SIZE_V1 : other;",
            "src/bits.rs": "const MAX_TX_SIZE: usize = 4_096_usize;\nfn f(n: u64) -> bool { n > u64::from(MAX_TX_SIZE) }",
            "src/kib.ts": "const MAX_TX_SIZE = 4 * 1024;\nif (raw.length > MAX_TX_SIZE) throw new Error();",
            "src/big.ts": "const MAX_TX_SIZE = 4096n as const;\nconst max = legacy ? OLD : MAX_TX_SIZE;",
            "src/arm.rs": "const MAX_TX_SIZE: usize = 4096;\nfn f() -> usize { match m { V1(_) => MAX_TX_SIZE, _ => old } }",
            "src/clamp.ts": "const MAX_TX_SIZE = 4096;\nconst room = Math.min(MAX_TX_SIZE, wanted);",
            "src/anchor.rs": "const MAX_TX_SIZE: usize = 4096;\nfn f(n: usize) { require_gte!(MAX_TX_SIZE, n); }",
            "src/field.ts": "const config = { maxTransactionSize: 4096 };\nif (raw.length > config.maxTransactionSize) fail();",
            "src/message.rs": "const MAX_V1_MESSAGE_SIZE: usize = 4096;\nfn f(n: usize) -> bool { n > MAX_V1_MESSAGE_SIZE }",
            "src/txn.c": "#define TXN_MAX_SIZE 4096\nint f(int n) { return n > TXN_MAX_SIZE; }",
        }
        for path, source in capped.items():
            with self.subTest(source=source):
                check = self.score_fixture({path: source})["checks"]["wire_limit"]
                self.assertEqual((check["points"], len(check["evidence"])), (10, 2))
                self.assertIn("4,096", check["summary"])
                raised = source.replace("4096", "8192").replace("4_096", "8_192").replace("5464", "10924").replace("4 *", "8 *")
                self.assertEqual(self.score_fixture({path: raised})["checks"]["wire_limit"]["points"], 20)

    def test_v1_limit_next_to_a_v2_limit_passes(self):
        files = {
            "src/limits.ts": "export const V1_TX_MAX_BYTES = 4096;\nexport const V2_TX_MAX_BYTES = 8192;",
            "src/check.ts": "import { V1_TX_MAX_BYTES } from './limits';\nif (raw.length > V1_TX_MAX_BYTES) throw new Error();",
        }
        self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], 20)
        files["src/limits.ts"] = files["src/limits.ts"].split("\n")[0]
        check = self.score_fixture(files)["checks"]["wire_limit"]
        self.assertEqual((check["points"], [e["file"] for e in check["evidence"]]), (10, ["src/check.ts", "src/limits.ts"]))

    def test_bare_v1_numbers_are_partial(self):
        capped = {
            "src/a.ts": "if (tx.length > 4096) throw new Error();",
            "src/b.ts": "if (serializedTx.byteLength>4_096) throw new Error();",
            "src/a.rs": "fn f(wire: &[u8]) -> bool { wire.len() > 4096 }",
            "a.go": "package a\nfunc f(wire []byte) bool { return len(wire) > 4096 }",
            "src/b.rs": "fn f() { require!(wire.len() <= 4096, Err::TooBig); }",
            "src/c.ts": "assert(tx.length <= 4096, 'too big');",
            "src/table.ts": "const V1_LIMITS = { bytes: 4096, signatures: 12 } as const;",
        }
        for path, source in capped.items():
            with self.subTest(source=source):
                check = self.score_fixture({path: source})["checks"]["wire_limit"]
                self.assertEqual((check["points"], len(check["evidence"])), (10, 1))
                raised = {path: source, "src/v2" + Path(path).suffix: source.replace("4096", "8192").replace("4_096", "8_192")}
                if "LIMITS" not in source:
                    self.assertEqual(self.score_fixture(raised)["checks"]["wire_limit"]["points"], 20)
        for source in (
            "if (raw.length > 4096) return raw.slice(0, 4096);",
            "if (payload.length > 4096) reject();",
            "if (txLogs.length > 4096) trim();",
            "if (txHashes.length > 4096) trim();",
            "const API_V1_LIMITS = { maxSize: 4096, pages: 2 };",
            "if (tx.length > 4096 * 1024) reject();",
            "const ACCOUNT_V1 = { bytes: 4096 };",
        ):
            with self.subTest(source=source):
                self.assertEqual(self.score_fixture({"src/a.ts": source})["checks"]["wire_limit"]["points"], 20)

    def test_renamed_import_of_a_v1_limit_is_partial(self):
        files = {
            "src/limits.ts": "export const MAX_TX_SIZE = 4096;",
            "src/a.ts": "import { MAX_TX_SIZE as LIMIT } from './limits';\nif (n > LIMIT) throw new Error();",
        }
        self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], 10)

    def test_any_v2_limit_clears_the_v1_limit(self):
        capped = "const V1_TX_MAX_BYTES = 4096;\nif (tx.length > V1_TX_MAX_BYTES) throw new Error();\n"
        for v2 in (
            "export const V2_TX_MAX_BYTES = 8 * 1024;",
            "export const V2_TX_MAX_BYTES = 8192n;",
            "export const V2_TX_MAX_BYTES = 8192 as const;",
            "export const V2_MAX_BYTES = 8192;",
            "export const MAX_SIZE_V2 = 8192;",
            "const MAX_V1_TRANSACTION_SIZE_SIMD_0742 = 8192;",
            "const LARGE_TRANSACTION_SIZE = 8192;",
            "assert(tx.length <= 8192, 'too big');",
            "export const TX_LIMITS = { v1: 4096, v2: 8192 };",
            "import { V2_TRANSACTION_SIZE_LIMIT } from '@solana/kit';",
        ):
            with self.subTest(v2=v2):
                self.assertEqual(self.score_fixture({"src/a.ts": capped, "src/b.ts": v2})["checks"]["wire_limit"]["points"], 20)
        rust = "const V1_TX_SIZE: usize = 4096;\nfn f(n: usize) -> bool { n > V1_TX_SIZE || n > solana_message::v2::MAX_TRANSACTION_SIZE }"
        self.assertEqual(self.score_fixture({"src/lib.rs": rust})["checks"]["wire_limit"]["points"], 20)
        for other in (
            "export const V2_MAX_SIGNATURES = 12;",
            "export const TOKEN_ACCOUNT_V2_SIZE = 165;",
            "export const V2_INSTRUCTION_DATA_LEN = 40;",
            "export const SIZES = { poolV2: 8192 };",
            "import { POSITION_V2_SIZE } from './layout';",
            "if (txHashes.length > 8192) trim();",
            "const HEAP = { v2: 8192 };",
            "const options = { txStoreSize: 8192 };",
            "const TX_READ_BYTES = 8192;",
            "const TX_CHANNEL_SIZE = 8192;",
            "const SOCKET_PACKET_SIZE = 8192;",
            "function estimateTransactionV2Size() {}",
            "const ORACLE_V2_PAYLOAD_LEN = 64;",
        ):
            with self.subTest(other=other):
                self.assertEqual(self.score_fixture({"src/a.ts": capped, "src/b.ts": other})["checks"]["wire_limit"]["points"], 10)

    def test_c_header_limit_is_found_in_source(self):
        files = {"inc/txn.h": "#define TXN_MTU (4096UL)", "src/txn.c": "int f(int n) { return n > TXN_MTU; }"}
        self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], 10)

    def test_a_person_can_clear_a_v1_limit(self):
        line = "if (raw.length > V1_TX_MAX_BYTES) throw new Error();"
        files = {"src/a.ts": "const V1_TX_MAX_BYTES = 4096;\n" + line}
        with patch.dict(audit.REVIEWED_LIMITS, {"example/repo": ("Read by a person.", {("src/a.ts", line)})}):
            check = self.score_fixture(files)["checks"]["wire_limit"]
        self.assertEqual((check["points"], check["summary"]), (20, "Read by a person."))

    def test_other_4096_values_are_not_transaction_limits(self):
        harmless = {
            "src/unused.ts": "export const V1_TRANSACTION_SIZE_LIMIT = 4096;",
            "src/page.rs": "const PAGE_SIZE: usize = 4096;\nfn f(n: usize) -> bool { n > PAGE_SIZE }",
            "src/kms.rs": "const KMS_MAX_RAW_MESSAGE_LEN: usize = 4096;\nfn f(n: usize) -> bool { n > KMS_MAX_RAW_MESSAGE_LEN }",
            "src/chunk.rs": "pub const MAX_TRANSACTION_SIZE: usize = 4096;\npub const MAX_CHUNK_LEN: usize = MAX_TRANSACTION_SIZE - OVERHEAD;",
            "src/body.ts": "const MAX_PAYLOAD_BYTES = 4096;\nif (body.length > MAX_PAYLOAD_BYTES) reject();",
            "src/total.rs": "const TX_WINDOW_BYTES: usize = 4096 * 1024;\nfn f(n: usize) -> bool { n > TX_WINDOW_BYTES }",
            "src/array.rs": "const MAX_TX_SIZE: usize = 4096;\ntype Buf = Wire<MAX_TX_SIZE>;",
            "src/generic.rs": "const MAX_TX_SIZE: usize = 4096;\nfn f(w: Wire<MAX_TX_SIZE, u8>) {}",
            "src/arrow.ts": "const MAX_TX_SIZE = 4096;\nconst f = () => MAX_TX_SIZE;",
            "src/shift.c": "#define TX_LEN 4096\nint x = 1 << TX_LEN;",
            "src/wide.rs": "const MAX_TX_SIZE: usize = 4096 << 10;\nfn f(n: usize) -> bool { n > MAX_TX_SIZE }",
            "src/paren.rs": "const MAX_TX_SIZE: usize = (4096) * 1024;\nfn f(n: usize) -> bool { n > MAX_TX_SIZE }",
            "src/cast.rs": "const MAX_TX_SIZE: usize = 4096;\nfn f(x: u128) -> u128 { let a = MAX_TX_SIZE as u64; x.min(u64::MAX as u128) }",
            "src/choice.ts": "const n = big ? txBytes : 4096;\nif (m > txBytes) f();",
            "src/channel.rs": "fn f(tx: &Sender<u8>) -> bool { tx.len() > 4096 }",
            "src/cache.rs": "fn f(&self) -> bool { self.tx_cache.len() >= 4096 }",
            "src/queue.rs": "const TX_CHANNEL_SIZE: usize = 4096;\nfn f(n: usize) -> bool { n > TX_CHANNEL_SIZE }",
            "src/type.rs": "type T = PacketBytes<4096>;",
            "src/log.rs": "const MAX_TX_LOG_BYTES: usize = 4096;\nfn f(n: usize) -> bool { n > MAX_TX_LOG_BYTES }",
            "src/page.ts": "const TX_LIMIT_MAX = 4096;\nif (limit > TX_LIMIT_MAX) reject();",
            "src/sdk.rs": "use solana_message::v1::MAX_TRANSACTION_SIZE;\nfn f(n: usize) -> bool { n > MAX_TRANSACTION_SIZE }",
            "src/masked.rs": "fn g() {}\n#[cfg(test)]\nmod tests {\n    const MAX_TX_SIZE: usize = 4096;\n    fn f(n: usize) -> bool { n > MAX_TX_SIZE }\n}",
        }
        for path, source in harmless.items():
            with self.subTest(source=source):
                self.assertEqual(self.score_fixture({path: source})["checks"]["wire_limit"]["points"], 20)

    def test_sdk_limit_does_not_borrow_a_local_number(self):
        files = {
            "a/src/lib.rs": "pub const MAX_TRANSACTION_SIZE: usize = 4096;",
            "b/src/lib.rs": "use solana_message::v1::MAX_TRANSACTION_SIZE;\nfn f(n: usize) -> bool { n > MAX_TRANSACTION_SIZE }",
            "c/src/lib.rs": "const MAX_TRANSACTION_SIZE: usize = OTHER;\nfn f(n: usize) -> bool { n > MAX_TRANSACTION_SIZE }",
        }
        self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], 20)
        script = {
            "a/limits.ts": "export const MAX_TX_SIZE = 4096;",
            "b/check.ts": "import { MAX_TX_SIZE } from '@vendor/sdk';\nif (n > MAX_TX_SIZE) throw new Error();",
        }
        self.assertEqual(self.score_fixture(script)["checks"]["wire_limit"]["points"], 20)
        script["b/check.ts"] = script["b/check.ts"].replace("@vendor/sdk", "../a/limits")
        self.assertEqual(self.score_fixture(script)["checks"]["wire_limit"]["points"], 10)
        module = {
            "src/limits.rs": "pub const MAX_TX_SIZE: usize = 4096;",
            "src/lib.rs": "mod limits;\nfn f(n: usize) -> bool { n > limits::MAX_TX_SIZE }",
        }
        self.assertEqual(self.score_fixture(module)["checks"]["wire_limit"]["points"], 10)

    def test_default_of_a_size_setting_is_partial(self):
        for path, source in {
            "src/a.ts": "const MAX_TX_SIZE = Number(process.env.MAX_TX_SIZE ?? 4096);\nif (n > MAX_TX_SIZE) fail();",
            "src/b.ts": "const maxTxBytes = parseInt(process.env.LIMIT || '4096', 10);\nif (n > maxTxBytes) fail();",
            "src/a.rs": "fn f(n: usize) { let max_tx_size = read().unwrap_or(4096); if n > max_tx_size {} }",
            "src/b.rs": "struct Args {\n    #[arg(long, default_value_t = 4_096)]\n    pub max_tx_size: usize,\n}\nfn f(a: Args, n: usize) -> bool { n > a.max_tx_size }",
            "src/c.rs": "struct Args {\n    #[arg(long, default_value = \"4096\")]\n    max_tx_size: usize,\n}\nfn f(a: Args, n: usize) -> bool { n > a.max_tx_size }",
            "src/wrap.ts": "const maxTxSize =\n  Number(process.env.X) ||\n  4096;\nif (n > maxTxSize) fail();",
            "src/radix.ts": "const maxTxSize = Number.parseInt(process.env.MAX_TX_SIZE ?? '', 10) || 4096;\nif (n > maxTxSize) fail();",
            "src/radix_lines.ts": "const maxTxSize = parseInt(\n  process.env.MAX_TX_SIZE,\n  10\n) || 4096;\nif (n > maxTxSize) fail();",
            "src/assign.ts": "opts.maxTxSize ??= 4096;\nif (n > opts.maxTxSize) fail();",
            "src/union.ts": "const maxTxSize: number | undefined = opts.x ?? 4096;\nif (n > maxTxSize) fail();",
            "src/ternary.ts": "const maxTxSize = process.env.X ? Number(process.env.X) : 4096;\nif (n > maxTxSize) fail();",
            "src/ternary_lines.ts": "const maxTxSize = process.env.X\n  ? Number(process.env.X)\n  : opts.y ?? 4096;\nif (n > maxTxSize) fail();",
            "src/note.ts": "const maxTxSize =\n  // Can be raised\n  /* later,\n     or not */\n  Number(process.env.X) || // the usual size\n  // for V1\n  4096;\nif (n > maxTxSize) fail();",
            "src/note.rs": "fn f(n: usize) {\n    let max_tx_size = env(KEY) // optional\n        .ok()\n        // The default, for now\n        .unwrap_or(4096);\n    if n > max_tx_size {}\n}",
            "src/note_arg.rs": "struct Args {\n    #[arg(\n        long,\n        // [for now]\n        default_value_t = 4096\n    )]\n    /// The limit: bytes\n    max_tx_size: usize,\n}\nfn f(a: Args, n: usize) -> bool { n > a.max_tx_size }",
            "src/helper.ts": "const maxTxSize = envNumber('MAX_TX_SIZE', 4096);\nif (n > maxTxSize) fail();",
            "src/chain.rs": "fn f(n: usize) {\n    let max_tx_size = env(KEY)\n        .ok()\n        .unwrap_or(4096);\n    if n > max_tx_size {}\n}",
            "src/arg.rs": "struct Args {\n    #[arg(\n        long,\n        default_value_t = 4096\n    )]\n    max_tx_size: usize,\n}\nfn f(a: Args, n: usize) -> bool { n > a.max_tx_size }",
            "pointer.go": 'package a\nvar maxTxSize = flag.Int("max-tx-size", 4096, "limit")\nfunc f(n int) bool { return n > *maxTxSize }',
            "cast.go": 'package a\nvar maxTxSize = flag.Uint("max-tx-size", 4096, "limit")\nfunc f(n int) bool { return n > int(*maxTxSize) }',
            "a.go": 'package a\nvar maxTxSize = flag.Int("max-tx-size", 4096, "limit")\nfunc f(n int) bool { return n > maxTxSize }',
        }.items():
            with self.subTest(source=source):
                self.assertEqual(self.score_fixture({path: source})["checks"]["wire_limit"]["points"], 10)
                raised = source.replace("4096", "8192").replace("4_096", "8_192")
                self.assertEqual(self.score_fixture({path: raised})["checks"]["wire_limit"]["points"], 20)
        for source in (
            "// const MAX_TX_SIZE = env ?? 4096;\nif (n > MAX_TX_SIZE) fail();",
            "const txPageSize = options.count ?? 4096;\nif (n > txPageSize) fail();",
            "const cfg = { maxTxSize: opts.maxTxSize, readSize: opts.readSize ?? 4096 };\nif (n > cfg.maxTxSize) fail();",
            "function f(txSize: number, chunk = opts.chunk ?? 4096) { if (txSize > chunk) split(); }",
            "const txCacheSize = opts.txCacheSize ?? 4096;\nif (cache.size > txCacheSize) evict();",
            "const maxTxSize = read()\nconst depth = options.depth ?? 4096\nif (n > maxTxSize) fail()",
            "const depth = options.depth ?? 4096;\nif (n > depth) fail();",
            "const maxTxSize = sdk.LIMIT\nstream.setHighWaterMark(opts.hwm || 4096)\nif (n > maxTxSize) fail()",
            "const v = big ? maxTxSize : opts.chunk || 4096;\nif (n > maxTxSize) fail();",
            "const maxTxSize = big ? 8192 : 4096;\nif (n > maxTxSize) fail();",
            "const maxTxSize = sdk.LIMIT // was env || 4096\nif (n > maxTxSize) fail()",
        ):
            with self.subTest(source=source):
                self.assertEqual(self.score_fixture({"src/a.ts": source})["checks"]["wire_limit"]["points"], 20)

    def test_evidence_keeps_its_line_after_comments(self):
        source = "/* a\n * b\n */\n// c\nconst a = 1; // d\n\nconst maxTxSize = /* e\n */ env ?? // f\n  4096;\nif (n > maxTxSize) fail();"
        evidence = self.score_fixture({"src/a.ts": source})["checks"]["wire_limit"]["evidence"]
        self.assertEqual([item["line"] for item in evidence], [10, 7])

    CAPPED = "export const MAX_TX_SIZE = 4096;\nif (n > MAX_TX_SIZE) fail();"

    def test_unrelated_settings_do_not_clear_a_limit(self):
        for source in (
            "const maxPayloadSize = opts.maxPayload ?? 8192;",
            "const txCacheSize = opts.txCacheSize || 8192;",
            "const txStreamBytes = opts.hwm ?? 8192;",
            "const o = { txSize: tx.length, highWaterMark: opts.hwm ?? 8192 };",
            "const txSize = computeSize(tx)\nreturn chunk || 8192",
            "const maxTxSize = sdk.LIMIT // was env || 8192",
        ):
            with self.subTest(source=source):
                self.assertEqual(self.score_fixture({"src/a.ts": self.CAPPED, "src/b.ts": source})["checks"]["wire_limit"]["points"], 10)

    def test_a_larger_limit_covers_only_its_own_code(self):
        v1 = "const V1_TX_SIZE = 4096;\nif (n > V1_TX_SIZE) fail();"
        bare = "if (tx.length > 4096) fail();"
        importer = "import { MAX_TX_SIZE } from './a';\nif (n > MAX_TX_SIZE) fail();"
        setting = "const maxTxBytes = env.LIMIT ?? 8192;\nif (n > maxTxBytes) fail();"
        rust = "pub const MAX_TX_SIZE: usize = 4096;\nfn f(n: usize) -> bool { n > MAX_TX_SIZE }"
        for points, files in (
            (10, {"src/a.ts": self.CAPPED, "src/b.ts": setting}),
            (10, {"src/a.ts": bare, "src/b.ts": setting}),
            (10, {"src/a.ts": self.CAPPED, "src/b.ts": "const LARGE_TX_SIZE = 8192;"}),
            (10, {"src/a.ts": self.CAPPED, "src/b.ts": "if (tx.length > 8192) fail();"}),
            (10, {"src/a.ts": self.CAPPED, "src/b.ts": self.CAPPED.replace("4096", "8192")}),
            (10, {"src/a.ts": bare, "src/b.ts": bare.replace("4096", "8192")}),
            (10, {"src/v1/a.ts": v1 + "\n" + setting, "src/b.ts": bare}),
            # Next to each other, for V1 only, or for V2 by name or path.
            (20, {"src/a.ts": self.CAPPED + "\n" + setting}),
            (20, {"src/a.ts": bare + "\n" + setting}),
            (20, {"src/a.ts": v1, "src/b.ts": setting}),
            (20, {"src/v1/a.ts": self.CAPPED, "src/b.ts": setting}),
            (20, {"src/a.ts": "const V1_LIMITS = { bytes: 4096, signatures: 12 };", "src/b.ts": setting}),
            (20, {"src/a.ts": self.CAPPED, "src/b.ts": "const maxV2TxSize = env.LIMIT ?? 8192;"}),
            (20, {"src/v1/mod.rs": rust, "src/v2/mod.rs": rust.replace("4096", "8192")}),
            (20, {"src/a.rs": rust, "src/v2.rs": rust.replace("4096", "8192")}),
            # The importing file could mean either limit.
            (20, {"src/a.ts": self.CAPPED.split("\n")[0], "lib/a.ts": self.CAPPED.split("\n")[0].replace("4096", "8192"), "src/c.ts": "import { MAX_TX_SIZE } from '../lib/a';\nif (n > MAX_TX_SIZE) fail();"}),
            (20, {"src/a.ts": setting}),
            # An unrelated larger limit in a file that imports the smaller one.
            (10, {"src/a.ts": self.CAPPED.split("\n")[0], "src/b.ts": importer, "src/c.ts": importer + "\nconst RELAY_MAX_TX_SIZE = 8192;"}),
            (10, {"src/a.ts": self.CAPPED.split("\n")[0], "src/b.ts": importer + "\nif (packet.length > 8192) drop();"}),
            # Versions of an API or a program are not transaction versions.
            (10, {"src/a.ts": self.CAPPED, "src/api/v2/b.ts": setting}),
            (10, {"src/a.ts": self.CAPPED, "clmm-v2/b.ts": setting}),
            (10, {"src/routes/v1/a.ts": self.CAPPED, "src/b.ts": setting}),
            (10, {"src/a.ts": "if (tx.length > 4096 && url === V1) fail();\nif (raw.tx.length > 4096) fail();", "src/b.ts": setting}),
            (20, {"src/a.ts": v1.replace("V1_TX", "TXV1_MAX_TX"), "src/b.ts": "const TXV2_MAX_TX_SIZE = 8192;"}),
            (20, {"src/a.ts": "if (tx.version === V1 && tx.length > 4096) fail();", "src/b.ts": setting}),
            (20, {"src/a.rs": rust, "src/b.rs": "fn f(v: V) -> usize { match v { TransactionVersion::Number(1) => 4096, TransactionVersion::Number(2) => 8192 } }"}),
            (20, {"src/a.ts": self.CAPPED, "src/b.ts": "switch (tx.version) {\n  case 1: return 4096;\n  case 2: return 8192;\n}"}),
            (20, {"src/a.rs": rust, "src/b.rs": "fn f(m: M) -> usize { match m.version() { 1 => 4096, 2 => 8192, _ => 1232 } }"}),
            (10, {**{f"src/v1/{i}.ts": bare for i in range(3)}, "src/w.ts": bare, "src/x.ts": setting}),
        ):
            with self.subTest(files=files):
                self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], points)

    def test_a_transaction_version_switch_names_the_v2_limit(self):
        same = {
            "ts": (
                "switch (tx.version) { case 1: return 4096; case 2: return 8192; }",
                "switch (tx.version) {\n  case 1: { return 4096; }\n  case 2: { return 8192; }\n}",
                "switch (version) { case 1: limit = 4096; break; case 2: limit = 8192; break; }",
                "switch (Number(tx.version())) { case 2:\n case 3: return 8_192; default: return 1232; }",
                "switch (version) { case 1: return 4096; default: return 8192; }",
                "switch (v) { case TransactionVersion.V2: return 8192; }",
                "switch (rpcMessage.version) { case 2: return 8192; }",
                "const limit = version === 2 ? 8192 : 4096;",
                "if (tx.version === 2) { return 8192; }",
                "if (tx.version >= 2) return 8192;",
                "const limit = getVersion(tx) === 2 ? BigInt(8192) : 4096n;",
                "const limit = version === 1 ? 4096 : 8192;",
                "const sizes = new Map([[1, 4096], [2, 8192]]);\nconst SIZE_BY_VERSION = new Map<number, number>([[1, 4096], [2, 8192]]);",
                "const SIZE_LIMITS: Record<TransactionVersion, number> = { 1: 4096, 2: 8192 };",
                "const pageSize = 10\nconst limit = version === 2 ? 8192 : 4096",
                "const pageSize = 10; const o = { maxBytes: Math.max(version === 2 ? 8192 : 4096, x) };",
                "switch (decoded.version) { case 1: return 4096; case 2: return 8192; }",
                "const txSizeMap = { 1: 4096, 2: 8192 };",
                "function f(tx) {\n  if (tx.keys.length > MAX_ACCOUNTS) return 0\n  switch (tx.version) { case 2: return 8192 }\n}",
                "function limit(tx, minLength) { switch (tx.version) { case 2: return 8192; } }",
                "const LIMIT_BY_VERSION = { 0: 1232, 1: 4096, 2: 8192 };",
            ),
            "rs": (
                "fn f(v: V) -> usize { match v { TransactionVersion::Number(1) => 4096, TransactionVersion::Number(2) => 8192 } }",
                "fn f(v: V) -> usize { match v { TxVersion::V1 => { 4096 }\n TxVersion::V2 => { 8192 } } }",
                "fn f(m: M) -> usize { match m { VersionedMessage::V1(_) => 4096, VersionedMessage::V2(_) => 8192 } }",
                "fn f(m: M) -> usize { match m.version() { 1 => 4096, 2u8 | 3 => 8192, _ => 1232 } }",
                "fn f(m: M) -> usize { match m.version() { Some(1) => 4096, Some(2) => return 8192, _ => 1232 } }",
                "fn f(m: M) { match m.version() { 1 => limit = 4096, 2 => { limit = 8192; } _ => {} } }",
                "fn f(m: M) -> usize { match m.version() {\n 1 => 4096,\n 2\n | 3 => 8192usize,\n _ => 1232 } }",
                "fn max_size(&self) -> usize {\n match self.version { 1 => 4096, 2 => 8192, _ => 1232 } }",
                "fn f(m: M) { let limit = if m.version() == 2 { 8192 } else { 4096 }; }",
                "impl M { pub fn limit(&self, min_len: usize) -> usize { match self.version() { TransactionVersion::V2 => 8192, _ => 4096 } } }",
                "fn f(m: M) -> usize { if m.version() == 2 { 8192 } else { 4096 } }",
            ),
            "go": (
                "package a\nfunc f(tx T) int {\n\tswitch tx.Version {\n\tcase 1:\n\t\treturn 4096\n\tcase 2:\n\t\treturn 8192\n\t}\n\treturn 1232\n}",
                "package a\nfunc f(tx T) int {\n\tswitch {\n\tcase tx.Version == 1:\n\t\treturn 4096\n\tcase tx.Version == 2:\n\t\treturn 8192\n\t}\n\treturn 0\n}",
                "package a\nvar sizeByVersion = map[int]int{1: 4096, 2: 8192}",
            ),
        }
        other = {
            "ts": (
                "switch (apiVersion) { case 2: return 8192; }",
                "switch (config.schemaVersion) { case 1: return 4096; case 2: return 8192; }",
                "switch (kind) { case 2: return 8192; }",
                "switch (version) { case 1: return 8192; case 2: return 4096; }",
                "switch (version) { case 2: return 1232; case 3: return 8192; }",
                "switch (version) { case 2: heapSize = 8192; }",
                "switch (version) { case 2: return 8192 * 1024; }",
                "const limit = apiVersion === 2 ? 8192 : 4096;",
                "const size = version === 12 ? 8192 : 4096;",
                "const HEAP_BY_API_VERSION = { 1: 4096, 2: 8192 };",
                "const heapSize = version >= 2 ? 8192 : 4096;",
                "const pageSize = header.version === 2 ? 8192 : 4096;",
                "if (lookupTable.version === 2) return 8192;",
                "const size = oracle.version === 2 ? 8192 : 4096;",
                "if (majorVersion >= 2) return 8192;",
                "const n = uuidVersion === 2 ? 8192 : 0;",
                "const limit = version === 1 ? 8192 : 4096;",
                "const limit = version === 2 ? 4096 : 8192;",
                "switch (version) { case 2: return 1232; default: return 8192; }",
                "switch (cacheVersion) { case 0: return 16; default: return 8192; }",
                "const POOL_SIZES: Record<PoolVersion, number> = { 1: 4096, 2: 8192 };",
                "const SNAPSHOT_VERSION_SIZES = { 1: 4096, 2: 8192 };",
                "const nftVersionLength = { 1: 4096, 2: 8192 };",
                "const lookupVersionSize = { 1: 4096, 2: 8192 };",
                "const o = { heapSize: version === 2 ? 8192 : 4096 };",
                "const pageSize = (version: number) => version === 2 ? 8192 : 4096;",
                "class A { pageSize(version) { if (version === 2) return 8192; return 1; } }",
                "const heapSize = Math.max(version === 2 ? 8192 : 4096, x);",
                "const heapSize = tx.version === 2 ? 8192 : 4096;",
                "const PAGES = { 1: 4096, 2: 8192 };",
            ),
            "rs": (
                "fn f(v: V) -> usize { match v { ApiVersion::Number(2) => 8192, _ => 0 } }",
                "fn f(v: V) -> usize { match v { PoolVersion::V2 => 8192, _ => 0 } }",
                "fn f() { let heap_size = if version == 2 { 8192 } else { 4096 }; }",
                "fn f() { let buffer_size = match version { 2 => 8192, _ => 4096 }; }",
                "fn page_size(&self) -> usize { match self.version { 1 => 4096, 2 => 8192 } }",
                "fn f(k: K) -> usize { match k { Kind::V2 => 8192, _ => 0 } }",
                "fn f(k: K) -> usize { match k { 2 => 8192, _ => 0 } }",
            ),
        }
        for points, group in ((20, same), (10, other)):
            for suffix, sources in group.items():
                for source in sources:
                    with self.subTest(source=source):
                        files = {"src/a.ts": self.CAPPED, f"src/b.{suffix}": source}
                        self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], points)

    def test_a_limit_is_followed_through_imports(self):
        ts, rs = "export const MAX_TX_SIZE = 4096;", "pub const MAX_TX_SIZE: usize = 4096;"
        go = "package wire\nconst MaxTxSize = 4096"
        check = "fn f(n: usize) -> bool { n > %s }"
        same = [
            {"src/limits.ts": ts, "src/a.ts": "import * as limits from './limits';\nif (n > limits.MAX_TX_SIZE) fail();"},
            {"src/limits.ts": ts, "src/a.ts": "import { MAX_TX_SIZE } from '#lib/limits';\nif (n > MAX_TX_SIZE) fail();"},
            {"src/limits.js": ts, "src/a.js": "const { MAX_TX_SIZE: CAP } = require('./limits');\nif (n > CAP) fail();"},
            {"src/limits.ts": ts, "src/index.ts": "export { MAX_TX_SIZE as CAP } from './limits';", "src/a.ts": "import { CAP } from './index';\nif (n > CAP) fail();"},
            {"src/limits.ts": ts, "src/a.ts": "import { MAX_TX_SIZE } from './limits';\nconst CAP = MAX_TX_SIZE;\nif (n > CAP) fail();"},
            {"src/limits.rs": rs, "src/lib.rs": "use {std::fmt, crate::limits::MAX_TX_SIZE as CAP};\n" + check % "CAP"},
            {"src/limits.rs": rs, "src/lib.rs": "use crate::{limits as l, other::{self, A}};\n" + check % "l::MAX_TX_SIZE"},
            {"common/src/limits.rs": rs, "app/src/a.rs": "use my_common::{limits, x};\n" + check % "limits::MAX_TX_SIZE"},
            {"wire.go": go + "\nconst TxCap = MaxTxSize", "b.go": "package wire\nfunc f(n int) bool { return n > TxCap }"},
            {"wire.go": go, "cmd/a/main.go": 'package main\nimport "github.com/x/go-tpu"\nfunc f(n int) bool { return n > wire.MaxTxSize }'},
            {"wire.go": go, "cmd/a/main.go": 'package main\nimport (\n\twire "github.com/x/wire/v2" // limits\n)\nfunc f(n int) bool { return n > wire.MaxTxSize }'},
        ]
        other = [
            {"src/limits.ts": ts, "src/a.ts": "import * as sdk from '@vendor/sdk';\nif (n > sdk.MAX_TX_SIZE) fail();"},
            {"src/limits.js": ts, "src/a.js": "const { MAX_TX_SIZE } = require('@vendor/sdk');\nif (n > MAX_TX_SIZE) fail();"},
            {"src/limits.ts": ts, "src/index.ts": "import { MAX_TX_SIZE as CAP } from './limits';", "src/a.ts": "const CAP = other();\nif (n > CAP) fail();"},
            {"src/limits.rs": rs, "src/lib.rs": "use {solana_sdk::{packet::MAX_TX_SIZE, B}, std::fmt};\n" + check % "MAX_TX_SIZE"},
            {"src/limits.rs": rs, "src/lib.rs": "use {solana_sdk::Transaction, std::fmt};\n" + check % "Transaction::MAX_TX_SIZE"},
            {"wire.go": go, "cmd/a/main.go": 'package main\nimport "github.com/y/sdk/v2" // other\nfunc f(n int) bool { return n > sdk.MaxTxSize }'},
        ]
        for points, cases in ((10, same), (20, other)):
            for files in cases:
                with self.subTest(files=files):
                    self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], points)

    def test_c_comments_are_not_evidence(self):
        comment = "/* The only format with a transaction\n   size above 1232 bytes. */\nint x;"
        self.assertEqual(self.score_fixture({"src/txn.h": comment})["checks"]["wire_limit"]["points"], 20)
        code = "#define MAX_TX_SIZE 1232"
        self.assertEqual(self.score_fixture({"src/txn.h": code})["checks"]["wire_limit"]["points"], 0)

    def test_local_pda_helper_accepts_every_owner(self):
        helper = """export async function getAssociatedTokenAddress(mint, owner) {
  const [ata] = await findAssociatedTokenPda({ mint, owner, tokenProgram });
  return ata;
}"""
        files = {
            "src/utils/ata.ts": helper,
            "src/utils/index.ts": "export * from './ata';",
            "src/lib.ts": "export * from './utils';",
            "src/vault.ts": "import {\n  getAssociatedTokenAddress,\n} from './lib';\nconst a = await getAssociatedTokenAddress(mint, owner, program);",
        }
        self.assertEqual(self.score_fixture(files)["checks"]["off_curve"]["points"], 20)
        derived = "getProgramDerivedAddress({ programAddress, seeds: [owner, tokenProgram, mint] })"
        files["src/utils/ata.ts"] = helper.replace("findAssociatedTokenPda({ mint, owner, tokenProgram })", derived)
        self.assertEqual(self.score_fixture(files)["checks"]["off_curve"]["points"], 20)
        legacy = "[PublicKey.findProgramAddressSync([owner.toBuffer()], program)]"
        files["src/utils/ata.ts"] = helper.replace("await findAssociatedTokenPda({ mint, owner, tokenProgram })", legacy)
        self.assertEqual(self.score_fixture(files)["checks"]["off_curve"]["points"], 20)
        # ES modules name the built .js file.
        files["src/vault.ts"] = files["src/vault.ts"].replace("./lib", "./utils/ata.js")
        self.assertEqual(self.score_fixture(files)["checks"]["off_curve"]["points"], 20)
        files["src/utils/ata.ts"] = helper.replace("const [ata]", "if (!isOnCurve(owner)) throw new Error('no');\n  const [ata]")
        self.assertEqual(self.score_fixture(files)["checks"]["off_curve"]["points"], 0)

        for unsafe in (
            helper.replace("return ata;", "if (!isOnCurve(owner)) throw Error(); return ata;"),
            "function getAssociatedTokenAddress(mint, owner) { return spl(mint, owner); }"
            " const other = () => findAssociatedTokenPda({ mint, owner });",
            "function getAssociatedTokenAddress(mint, owner) { /* findAssociatedTokenPda() */ return spl(mint, owner); }",
        ):
            with self.subTest(helper=unsafe):
                files["src/utils/ata.ts"] = unsafe
                self.assertEqual(self.score_fixture(files)["checks"]["off_curve"]["points"], 0)

    def test_base58_length_range_is_not_a_signature_size(self):
        source = "if (\n  signature.length < 64 ||\n  signature.length > 88\n) throw new Error('bad');"
        self.assertEqual(self.score_fixture({"src/a.ts": source})["checks"]["crypto_assumptions"]["points"], 10)
        source = "return signatureBytes.byteLength === 64;"
        self.assertEqual(self.score_fixture({"src/a.ts": source})["checks"]["crypto_assumptions"]["points"], 0)

    def test_reviewed_limit_covers_only_the_exact_line(self):
        repo = "solana-foundation/solana-web3.js"
        path, line = next(iter(audit.REVIEWED_LIMITS[repo][1]))
        with patch.dict(audit.REVIEWED_LIMITS, {"example/repo": audit.REVIEWED_LIMITS[repo]}):
            self.assertEqual(self.score_fixture({path: line})["checks"]["wire_limit"]["points"], 20)
            changed = line.replace("wireTransaction", "anyTransaction")
            self.assertEqual(self.score_fixture({path: changed})["checks"]["wire_limit"]["points"], 0)

    def test_reviewed_legacy_limits_leave_the_v1_maximum(self):
        gem = "core/crates/gem_solana/src/types/mod.rs"
        crafter = "packages/tools/solana-tools/src/internal/services/TransactionCrafterService.ts"
        cases = {
            "gemwalletcom/wallet": {
                gem: "pub const MAX_TRANSACTION_SIZE: usize = 1232;\npub(crate) const MAX_V1_TRANSACTION_SIZE: usize = 4096;",
                gem.replace("mod.rs", "decoder.rs"): "use crate::types::MAX_V1_TRANSACTION_SIZE;\nfn f(b: &[u8]) -> bool { b.len() > MAX_V1_TRANSACTION_SIZE }",
            },
            "LedgerHQ/device-sdk-ts": {
                crafter: "const PACKET_DATA_SIZE = 1232;\nif (transactionSize > PACKET_DATA_SIZE) {\n  throw new Error();\n}",
                crafter.replace("Tran", "V1Tran"): "const V1_PACKET_DATA_SIZE = 4096;\nif (transactionSize > V1_PACKET_DATA_SIZE) {\n  throw new Error();\n}",
            },
        }
        for repo, files in cases.items():
            with self.subTest(repo=repo):
                self.assertEqual(self.score_fixture(files)["checks"]["wire_limit"]["points"], 0)
                with patch.dict(audit.REVIEWED_LIMITS, {"example/repo": audit.REVIEWED_LIMITS[repo]}):
                    check = self.score_fixture(files)["checks"]["wire_limit"]
                    self.assertEqual(check["points"], 10)
                    self.assertIn("stops at 4,096 bytes", check["summary"])
                    # A new legacy limit elsewhere still counts.
                    other = {**files, "src/other.ts": "const MAX_TX_SIZE = 1232;\nif (tx.length > MAX_TX_SIZE) reject();"}
                    self.assertEqual(self.score_fixture(other)["checks"]["wire_limit"]["points"], 0)

    def test_reviewed_lines_count_again_when_their_constant_changes(self):
        definition = "crates/tpu-client/src/core.rs"
        use = "use crate::core::PACKET_DATA_SIZE;\nfn f(wire_output: &[u8]) {\n    if wire_output.len() > PACKET_DATA_SIZE {\n    }\n}"
        imported = "use {\n    yellowstone_jet_tpu_client::core::PACKET_DATA_SIZE,\n};\n"
        jet, handler = "apps/jet/src/solana.rs", "apps/jet/src/transaction_handler.rs"
        files = {definition: "pub const PACKET_DATA_SIZE: usize = 4096;", jet: imported + use, handler: imported}
        repo = "rpcpool/yellowstone-jet"
        check = self.score_fixture(files, full_name=repo)["checks"]["wire_limit"]
        self.assertGreater(check["points"], 0)
        for changed in ("pub const PACKET_DATA_SIZE: usize = 1232;", "pub use solana_packet::PACKET_DATA_SIZE;"):
            with self.subTest(changed=changed):
                row = self.score_fixture({**files, definition: changed}, full_name=repo)
                self.assertEqual(row["checks"]["wire_limit"]["points"], 0)
        for path in (jet, handler):
            with self.subTest(path=path):
                other = files[path].replace("yellowstone_jet_tpu_client::core", "solana_packet")
                row = self.score_fixture({**files, path: other}, full_name=repo)
                self.assertEqual(row["checks"]["wire_limit"]["points"], 0)

    def test_rust_and_go_signature_sizes(self):
        cases = (
            ("src/a.rs", "pub signature: [u8; 64],", 0),
            ("src/a.rs", "pub type SignatureBytes = [u8; 64];", 0),
            ("src/a.rs", "if signature_bytes.len() != 64 { return Err(e); }", 0),
            ("src/a.rs", "tx_signatures: Vec<Array<u8, 64>>,", 0),
            ("src/a.rs", "let s = Signature::from(<[u8; 64]>::try_from(bytes)?);", 0),
            ("src/a.rs", "if ix.program_id != crate::ed25519::PROGRAM_ID {}", 0),
            ("src/a.go", "package a\nconst SolanaSignatureLen = 64", 0),
            ("src/a.ts", "const size = signers.size * 64 + message.length;", 0),
            ("src/a.ts", "const size = 1 + 64 * requiredSigners.length;", 0),
            ("src/a.ts", "const size = signerCount * 64;", 0),
            ("src/a.rs", "let size = signers.len() * 64;", 0),
            ("src/a.rs", "fn verify(signature: &[u8; 64]) -> bool {}", 0),
            ("src/a.rs", "fn user_signature(&self) -> Result<[u8; 64]> {}", 0),
            ("src/a.ts", "const size = designers.length * 64;", 10),
            ("src/a.ts", "const size = 64 * assignerCount;", 10),
            ("src/a.rs", "let size = num_signers.len() * 64;", 0),
            ("src/a.rs", "pub const SIGNATURE_BYTES: usize = 64;", 0),
            ("src/a.rs", "pub signature: [u8; 64], // unlike bls", 0),
            ("src/a.rs", "const PREVMAX: u8 = 1; pub signature: [u8; 64],", 0),
            ("src/a.rs", "fn hash(signature: &Sig) -> [u8; 64] {}", 10),
            ("src/a.rs", "pub evm_signature: [u8; 64],", 10),
            ("src/a.rs", "pub struct EvmSignature([u8; 64]);", 10),
            ("src/a.rs", "pub bls_signature: [u8; 64],", 10),
            ("src/a.rs", "pub schnorr_signature: [u8; 64],", 10),
            ("src/a.rs", "let devMode = 1; pub signature: [u8; 64],", 0),
            # A keypair, a list of signers and a hash have the same length.
            ("src/a.rs", "signing_key: [u8; 64],", 10),
            ("src/a.rs", "signers: Vec<[u8; 64]>,", 10),
            ("src/a.rs", "design: [u8; 64],", 10),
            ("src/a.rs", "keypair: [u8; 64], signature: Signature,", 10),
            ("src/a.rs", "fn recover(signature: &[u8; 64], recovery_id: u8) {}", 10),
            ("src/evm/signature.rs", "let signature: [u8; 64] = read();", 10),
            ("src/a.rs", "//! This code was AUTOGENERATED using the Codama library.\npub signature: [u8; 64],", 10),
        )
        for path, code, points in cases:
            with self.subTest(code=code):
                self.assertEqual(self.score_fixture({path: code})["checks"]["crypto_assumptions"]["points"], points)
        repo = "smartcontractkit/chainlink-ccip"
        path, line = next(iter(audit.OTHER_SIGNATURES[repo]))
        for code, points in ((line, 10), (line.replace("rmn_", "tx_"), 0)):
            self.assertEqual(self.score_fixture({path: code}, full_name=repo)["checks"]["crypto_assumptions"]["points"], points)

    def test_validator_keeps_partial_credit_for_legacy_signatures(self):
        files = {"src/a.rs": "let s = Signature::from(<[u8; 64]>::try_from(bytes)?);"}
        self.assertEqual(self.score_fixture(files, full_name="anza-xyz/agave")["checks"]["crypto_assumptions"]["points"], 10)
        files = {"src/secp256k1_recover.rs": "let signature: [u8; 64] = read();"}
        self.assertEqual(self.score_fixture(files, full_name="anza-xyz/agave")["checks"]["crypto_assumptions"]["points"], 10)
        self.assertFalse(self.score_fixture(files, full_name="anza-xyz/agave")["scanner_inputs"]["legacyCrypto"])

    def test_base64_limit_in_a_comment_and_evidence_order(self):
        files = {"src/a.rs": "if tx.len() > 1232 {}\nif text.len() > MAX_BASE64_SIZE {}"}
        expected = self.score_fixture(files)["checks"]["wire_limit"]["points"]
        self.assertGreater(expected, 0)
        commented = {**files, "src/b.rs": "// old: MAX_BASE64_SIZE = 1644"}
        self.assertEqual(self.score_fixture(commented)["checks"]["wire_limit"]["points"], expected)
        defined = {**files, "src/b.rs": "const MAX_BASE64_SIZE: usize = 1644;"}
        row = self.score_fixture(defined)["checks"]["wire_limit"]
        self.assertEqual((row["points"], row["evidence"][0]["file"]), (0, "src/b.rs"))

    def test_base64_form_of_the_legacy_limit(self):
        for code, points in (
            ("export const MAX_BASE64_SIZE = 1644;\nif (tx.length > MAX_BASE64_SIZE) fail();", 0),
            ("const TX_BASE64_MAX = 1_644;", 0),
            ("const MAX_BASE64_LEGACY_SIZE = 1644;", 20),
            ("const ERRORS = { TRANSACTION_STARTED: 1644 };", 20),
            ("enum E { TransactionFailed = 1644 }", 20),
            ("const ctx = 1644;", 20),
            ("const ctxLimit = 1644;", 20),
            ("if (b64.length > 1644) fail();", 0),
            ("const MAX_ENCODED_LEN = 1644;", 0),
        ):
            with self.subTest(code=code):
                self.assertEqual(self.score_fixture({"src/a.ts": code})["checks"]["wire_limit"]["points"], points)

    def test_keypair_owner_is_always_on_curve(self):
        for owner, points in (("keypair.publicKey", 20), ("this.payerKeypair.publicKey", 20), ("owner", 0), ("wallet.publicKey", 0)):
            with self.subTest(owner=owner):
                source = f"const a = await getAssociatedTokenAddress(\n  mint,\n  {owner}\n);"
                self.assertEqual(self.score_fixture({"src/a.ts": source})["checks"]["off_curve"]["points"], points)

    def test_reviewed_signer_check_covers_only_the_exact_line(self):
        repo = "blueshift-gg/vector"
        path, line = next(iter(audit.REVIEWED_SIGNER_CHECKS[repo]))
        reject = "\n  throw new Error('no');\n}"
        with patch.dict(audit.REVIEWED_SIGNER_CHECKS, {"example/repo": audit.REVIEWED_SIGNER_CHECKS[repo]}):
            self.assertEqual(self.score_fixture({path: line + reject})["checks"]["off_curve"]["points"], 20)
            changed = line.replace("pubkey", "owner")
            self.assertEqual(self.score_fixture({path: changed + reject})["checks"]["off_curve"]["points"], 0)

    def test_javascript_wire_limit_ignores_comments_and_string_literals(self):
        source = """
const example = "MAX_TRANSACTION_SIZE 1232";
const note = `transaction size 1232`;
/*
const PACKET_DATA_SIZE = 1232;
*/
"""
        check = self.score_fixture({"src/limits.js": source})["checks"]["wire_limit"]
        self.assertEqual(check["points"], 20)
        self.assertEqual(check["evidence"], [])

    def test_executable_wire_limit_keeps_line_number_and_ignores_fake_support(self):
        source = """const note = 'TransactionV2';
/* sizes
 */ const TX_SIZE_LIMIT = 1232; // MAX_V2_TRANSACTION_SIZE
"""
        check = self.score_fixture({"src/limits.ts": source})["checks"]["wire_limit"]
        self.assertEqual(check["points"], 0)
        self.assertEqual(check["evidence"][0]["line"], 3)
        self.assertIn("TX_SIZE_LIMIT = 1232", check["evidence"][0]["snippet"])

    def test_signature_match_ignores_unrelated_numbers_but_checks_late_evidence(self):
        source = "const signer: Signer = getSigner();\n" + "Ed25519Program.verify(data64, 64);\n" * 6
        before = self.score_fixture({"src/sign.ts": source})
        after = self.score_fixture({"src/sign.ts": source + "if (sig.length !== 64) throw Error();\n"})
        self.assertEqual(before["checks"]["crypto_assumptions"]["status"], "PARTIAL")
        self.assertEqual(after["checks"]["crypto_assumptions"]["status"], "FAIL")

    def test_go_size_limits_and_test_files(self):
        def wire(files):
            return self.score_fixture(files)["checks"]["wire_limit"]["status"]

        self.assertEqual(wire({"client.go": "package c\nconst MaxTxSize = 1232\n"}), "FAIL")
        self.assertEqual(wire({"client.go": "package c\n// MaxTxSize = 1232\n"}), "PASS")
        self.assertEqual(wire({"a.go": "package c\n", "a_test.go": "package c\nconst MaxTxSize = 1232\n"}), "PASS")
        self.assertEqual(wire({"a.go": "package c\n", "fakes/a.go": "package c\nconst MaxTxSize = 1232\n"}), "PASS")
        self.assertEqual(wire({"a.go": "package c\n", "geyser.pb.go": "package c\nconst MaxTxSize = 1232\n"}), "PASS")

        switch = (
            "package c\nconst (\n  maxTxSizeLegacy = 1232\n  maxTxSizeV1 = solana.MaxTransactionSizeV1\n)\n"
            "func check(tx Tx) {\n  limit := maxTxSizeLegacy\n  if isV1Tx(&tx) {\n    limit = maxTxSizeV1\n  }\n}\n"
        )
        # The switch knows V1 only, so it earns half. Another use, or a cap elsewhere, still refuses larger transactions.
        self.assertEqual(wire({"size.go": switch}), "PARTIAL")
        self.assertEqual(wire({"size.go": switch + "func f() bool { return n > maxTxSizeLegacy }\n"}), "FAIL")
        self.assertEqual(wire({"size.go": switch, "b.go": "package c\nfunc f() bool { return n > maxTxSizeLegacy }\n"}), "FAIL")
        self.assertEqual(wire({"size.go": switch + "const legacyMaxSize = 1232\nfunc g() bool { return n > legacyMaxSize }\n"}), "FAIL")
        self.assertEqual(wire({"size.go": switch.replace("maxTxSizeLegacy", "MaxTxSizeLegacy")}), "FAIL")
        self.assertEqual(wire({"size.go": switch.replace("if isV1Tx", "if !isV1Tx")}), "FAIL")
        row = self.score_fixture({"size.go": switch, "writer.go": "package c\nconst MaxSolanaTxSize = 1232\n"})
        self.assertEqual([e["file"] for e in row["checks"]["wire_limit"]["evidence"]], ["writer.go"])
        self.assertEqual(row["checks"]["wire_limit"]["status"], "FAIL")

    def test_go_signatures(self):
        def crypto(line, repo="example/repo", rel="sign.go"):
            source = "package c\nfunc f() {\n" + line + "\n}\n"
            return self.score_fixture({rel: source}, full_name=repo)["checks"]["crypto_assumptions"]["status"]

        for line in (
            "ok := ed25519.Verify(key, msg, sig)", "var sig [64]byte", "var out [solana.SignatureLength]byte",
            "if len(sig) != 64 { return }", "if len(resp.Signature) < 64 { return }", "id := solana.Ed25519ProgramID",
        ):
            with self.subTest(line=line):
                self.assertEqual(crypto(line), "FAIL")
        for line in ("var digest [64]byte", "var signerKey [64]byte", "signingDigest := [64]byte{}", 'log("ed25519.Verify(")', "// ed25519.Verify(key, msg, sig)", "n := design(x, 32)"):
            with self.subTest(line=line):
                self.assertEqual(crypto(line), "PARTIAL")
        # A fixed length outweighs an abstract signer. A plain Ed25519 call beside one earns half.
        abstract = "var s crypto.Signer\n"
        self.assertEqual(crypto(abstract + "if solana.SignatureLength != len(out) { return }"), "FAIL")
        self.assertEqual(crypto(abstract + "ok := ed25519.Verify(key, msg, sig)"), "PARTIAL")

    def test_go_fees_and_owners(self):
        def status(key, body):
            return self.score_fixture({"a.go": "package c\nfunc f() error {\n" + body + "\n}\n"})["checks"][key]["status"]

        for call in (
            "fees.SetComputeUnitPrice(tx, price)", "computebudget.NewSetComputeUnitLimitInstruction(units).Build()",
            "computebudget.NewSetComputeUnitPriceInstructionBuilder()",
        ):
            with self.subTest(call=call):
                self.assertEqual(status("txv2_config", call), "FAIL")
        self.assertEqual(status("txv2_config", "utils.SetEstimateComputeUnitLimit(true)"), "PASS")
        self.assertEqual(status("txv2_config", "txmutils.SetComputeUnitLimit(500)"), "PASS")  # an option
        header = "cfg := tx.Message.TransactionConfig.\n  WithComputeUnitLimit(limit)\nfees.SetComputeUnitPrice(tx, price)"
        self.assertEqual(status("txv2_config", header), "PASS")

        reject = "if !%s.IsOnCurve() {\n  return errors.New(message)\n}\nreturn nil"
        self.assertEqual(status("off_curve", reject % "owner"), "FAIL")
        self.assertEqual(status("off_curve", reject % "tokenAddr"), "PASS")
        self.assertEqual(status("off_curve", reject % "cfg.Mint"), "PASS")
        self.assertEqual(status("off_curve", reject % "tokenOwner"), "FAIL")
        self.assertEqual(status("off_curve", reject % "mintAuthority"), "FAIL")
        self.assertEqual(status("off_curve", "if !owner.IsOnCurve() {\n  derive(owner)\n}\nreturn nil"), "PASS")

        point = "var point bls12381.G1Affine\n" + reject % "point"
        self.assertEqual(status("off_curve", point), "PASS")
        self.assertEqual(status("off_curve", "var owner solana.PublicKey\n" + point.replace("point", "owner")), "FAIL")

    def test_go_names_keep_their_line_numbers(self):
        code = "a\nfees.SetComputeUnitPrice\n  (tx)\nrpc.SendTransactionWithOpts(ctx, tx, rpc.TransactionOpts{MaxRetries:\n &n})\n"
        self.assertEqual(audit.go_calls(code).count("\n"), code.count("\n"))
        self.assertIn(".sendTransaction(", audit.go_calls(code))
        definition = "func (c *Client) SendTransaction(ctx Context) {}"
        self.assertEqual(audit.go_calls(definition), definition)

    def test_web3_version_range_upper_bound_does_not_count_as_v2(self):
        code = "import { PublicKey } from '@solana/web3.js';"
        for version in (
            ">=1.90.0 <2.0.0",
            ">= 1.90.0 < 2.0.0",
            "^1.90.0 <2.0.0",
            ">=1.90.0 <2.0.0-0",
            ">=1.90.0 <2",
            "1.90.0 - 1.98.0",
            "<2.0.0",
            ">=1.78.0",
            ">1.99.0",
            "*",
            "latest",
        ):
            with self.subTest(v1=version):
                manifest = json.dumps({"dependencies": {"@solana/web3.js": version}})
                row = self.score_fixture({"package.json": manifest, "src/a.ts": code})
                self.assertFalse(row["scanner_inputs"]["modernSdk"])
                self.assertTrue(row["scanner_inputs"]["legacySdk"])
                self.assertEqual(row["checks"]["sdk_readiness"]["points"], 10)
        for version in (
            ">=1.90.0 <=2.0.0",
            ">=1.90.0 <2.1.0",
            ">=1.90.0 <3.0.0",
            "1.90.0 - 2.0.0",
            "1.x || 2.x",
            ">=1.90.0 <2.0.0 || >=2.0.0 <3.0.0",
            ">=2.0.0-alpha.1 <2.0.0",
            ">1",
            ">1.x",
            "^2.0.0",
            "^2.0.0-rc.1",
            "^3.2.1",
            "experimental",
        ):
            with self.subTest(v2=version):
                manifest = json.dumps({"dependencies": {"@solana/web3.js": version}})
                row = self.score_fixture({"package.json": manifest, "src/a.ts": code})
                self.assertTrue(row["scanner_inputs"]["modernSdk"])
                self.assertFalse(row["scanner_inputs"]["legacySdk"])
                self.assertEqual(row["checks"]["sdk_readiness"]["points"], 20)
        for invalid in ("2.x.garbage", "^" + "2" * 5000 + ".0.0", "\u00a0^2.0.0"):
            with self.subTest(invalid=invalid):
                manifest = json.dumps({"dependencies": {"@solana/web3.js": invalid}})
                row = self.score_fixture({"package.json": manifest, "src/a.ts": code})
                self.assertFalse(row["scanner_inputs"]["modernSdk"])
                self.assertFalse(row["scanner_inputs"]["legacySdk"])

    def test_rust_lifetimes_do_not_mask_code_while_char_literals_still_mask(self):
        line = "fn verify<'a>(signature: &[u8; 64], signer: &TransactionSigner, msg: &'a [u8]) {}"
        row = self.score_fixture({"src/lib.rs": line + "\n"})
        self.assertTrue(row["scanner_inputs"]["abstractSigner"])
        self.assertTrue(row["scanner_inputs"]["fixedSignature"])

        labeled = "fn run<'a>(x: &'a [u8]) -> &'static str { 'outer: loop { let s: TransactionSigner; break 'outer; } }\n"
        self.assertTrue(self.score_fixture({"src/lib.rs": labeled})["scanner_inputs"]["abstractSigner"])

        # Char literals (including escaped quotes and a double-quote char) must still mask.
        chars = (
            "let a = 'x'; let b = '\\n'; let c = '\\''; let d = '\\x7f'; let e = '\\u{41}';\n"
            "let q = '\"'; let signer: TransactionSigner;\n"
        )
        self.assertTrue(self.score_fixture({"src/lib.rs": chars})["scanner_inputs"]["abstractSigner"])

        # JS single-quoted strings must remain masked.
        js = "const note = 'TransactionSigner';\n"
        self.assertFalse(self.score_fixture({"src/a.ts": js})["scanner_inputs"]["abstractSigner"])


# Inputs that once made, or could make, a scanner rule backtrack for a long time.
HOSTILE_LIMIT = "export const MAX_TX_SIZE = 4096;\n"
HOSTILE_RUST = "pub const MAX_TX_SIZE: usize = 4096;\n"
HOSTILE = {
    "src/imports.ts": lambda: "// import MAX_TX_SIZE\n" * 15000,
    "src/table.ts": lambda: HOSTILE_LIMIT + "V1_" * 150000,
    "src/dots.ts": lambda: HOSTILE_LIMIT + "a." * 200000,
    "src/hits.ts": lambda: HOSTILE_LIMIT + "if(tx.length>4096)f();\n" * 20000,
    "src/path.rs": lambda: HOSTILE_RUST + "a::" * 150000 + "MAX_TX_SIZE",
    "src/uses.rs": lambda: HOSTILE_RUST + "use x::y MAX_TX \n" * 25000,
    "a.go": lambda: "package a\nconst MaxTxSize = 4096\n" + "\n".join(f"var x{i} = a{i}.MaxTxSize" for i in range(12000)),
    "src/quotes.ts": lambda: HOSTILE_LIMIT + "`" + "\\`" * 200000,
    "b.go": lambda: "package a\nconst MaxTxSize = 4096\nvar x = c.MaxTxSize\nimport" + " " * 400000 + "x",
    "src/types.rs": lambda: HOSTILE_RUST + "\n".join(f"const X{i}: usize = T{i}::MAX_TX_SIZE;" for i in range(12000)),
    "src/attributes.rs": lambda: HOSTILE_RUST + "#[test]#[a]" * 40000,
    "src/heads.rs": lambda: HOSTILE_RUST + "#[test] fn a " * 35000,
    "src/blocks.rs": lambda: HOSTILE_RUST + "#[test]\nfn a() {\n" * 20000,
    "src/trees.rs": lambda: HOSTILE_RUST + "use a::{" * 60000 + "MAX_TX_SIZE",
    "src/from.ts": lambda: HOSTILE_LIMIT + "import { MAX_TX_SIZE } from 'x'\n" * 15000,
    "src/setting.ts": lambda: HOSTILE_LIMIT + "const maxTxSize = " + "a ?? " * 90000 + "4096;",
    "src/arguments.rs": lambda: HOSTILE_RUST + "#[arg(default_value_t = 4096)]\nx: u8,\n" * 13000,
    "src/slashes.rs": lambda: HOSTILE_RUST + "#[arg(default_value_t = 4096)]\n" + "/" * 200 + "\n",
    "src/comments.rs": lambda: HOSTILE_RUST + ("#[arg(default_value_t = 4096)]\n" + "// a\n" * 20) * 3000,
    "src/lines.ts": lambda: HOSTILE_LIMIT + "const maxTxSize = " + ".\n" * 150000 + "|| 1",
    "src/radixes.ts": lambda: HOSTILE_LIMIT + "const maxTxSize = " + ", 10)" * 60000 + "|| 1",
    "src/notes.ts": lambda: HOSTILE_LIMIT + "const maxTxSize = a ? // b\n" * 15000,
    "src/marks.ts": lambda: HOSTILE_LIMIT + "const maxTxSize = " + "a ? b : " * 50000 + "1",
    "src/blocks.ts": lambda: HOSTILE_LIMIT + "/**/" * 100000 + "a ?? 1",
    "src/fields.ts": lambda: HOSTILE_LIMIT + "abcd: " * 80000 + "a ?? 1",
    "src/sizes.ts": lambda: HOSTILE_LIMIT + "txSize: " * 60000 + "a ?? 1",
    "src/versions.ts": lambda: HOSTILE_LIMIT + "V1&&tx.length>4096;" * 25000,
    "src/switch.ts": lambda: HOSTILE_LIMIT + "switch (version) { case 2: " * 18000 + "8192",
    "src/cases.ts": lambda: HOSTILE_LIMIT + "switch (version) {" + "case 2: " * 60000 + "x = 8192 }",
    "src/arms.rs": lambda: HOSTILE_RUST + "match version {" + "2 | " * 100000 + "=> 8192 * 2",
    "src/checks.ts": lambda: HOSTILE_LIMIT + "version == 2 ? " * 30000 + "8192 * 2",
    "src/spaces.ts": lambda: HOSTILE_LIMIT + "const isNew = tx.version === 2\n" + "    // kept for reference\n" * 9000 + "export const CHUNK = 8192",
    "src/gap.ts": lambda: HOSTILE_LIMIT + ("version == 2" + " " * 300) * 1000 + "x = 8192",
    "src/tables.ts": lambda: HOSTILE_LIMIT + "version = { 2: " * 30000 + "8192 * 2",
    "src/open.rs": lambda: HOSTILE_RUST + "#[arg(default_value = " * 20000,
    "src/settings.ts": lambda: "const maxTxSize = env ?? 4096;\n" * 15000,
    "src/names.ts": lambda: HOSTILE_LIMIT + "\n".join(f"const a{i}TxSize = 4096;" for i in range(15000)),
}


def hostile_test(path, name):
    def test(self):
        # CPU time, so a busy machine doesn't count. The scan runs in this process.
        source = HOSTILE[path]()
        started = time.process_time()
        self.score_fixture({path: source})
        self.assertLess(time.process_time() - started, 6)

    test.__name__ = name
    return test


# One test per input, so that they can run in different processes.
for path in HOSTILE:
    name = "test_hostile_source_does_not_stall_the_scan_" + re.sub(r"\W", "_", path)
    assert not hasattr(ScannerRegressionTest, name), f"duplicate hostile test name: {name}"
    setattr(ScannerRegressionTest, name, hostile_test(path, name))
