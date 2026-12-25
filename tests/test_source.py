"""Run both source extractors on the same small, real filesystem trees."""

import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import audit
import constellation
from verification.source import extractor, verify_sources


class SourceExtractionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.binary = extractor()

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.repo = "example/client"
        self.sha = "a" * 40

    def write(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)
        return path

    def pq(self):
        meta = dict(
            full_name=self.repo,
            stars=0,
            language="Rust",
            default_branch="main",
            html_url="https://github.com/" + self.repo,
            pushed_at="2026-12-23",
        )
        return audit.analyze_checkout(
            ("Example", self.repo, "Client", None), self.root, meta, self.sha
        )

    def con(self):
        return dict(
            repo=self.repo,
            head_sha=self.sha,
            **constellation.analyze(self.root, self.repo, self.sha),
        )

    def verify(self, row, index="scoreboard"):
        return verify_sources(self.binary, self.root, index, row)

    def test_inventory_and_masks_are_independent(self):
        main = self.write(
            "src/main.rs",
            """// set_compute_unit_limit(42)
fn example<'a>(value: &'a str) { /* MLDSA44
    getAssociatedTokenAddress(a, b) */ let _name = "Signer"; }
#[cfg(test)] mod tests { use ed25519_dalek::Signer; }
""",
        )
        self.write(
            "src/other.ts", "const s = `x\ngetAssociatedTokenAddress(a,b)`; /* open"
        )
        self.write("src/skip.test.ts", "getAssociatedTokenAddress(a,b)")
        self.write("src/huge.ts", "x" * 512001)
        self.write("node_modules/noise.ts", "Signer")
        (self.root / "link.rs").symlink_to(main)
        row = self.pq()
        for key in ["unsafeAta", "abstractSigner", "legacyCrypto", "pqSource"]:
            self.assertFalse(row["scanner_inputs"][key])
        result = self.verify(row)
        self.assertEqual(result["files"], 2)
        self.assertEqual(len(result["sha256"]), 64)
        with patch.object(audit, "mask_non_code", side_effect=lambda raw, **_kw: raw):
            with self.assertRaisesRegex(ValueError, "mask differs"):
                self.verify(row)

    def test_lean_rejects_lost_manifest_and_signer_flags(self):
        self.write("src/wallet.ts", "class Wallet implements TransactionSigner {}")
        self.write("Cargo.toml", '[dependencies]\nml_dsa = "1"')
        self.write(
            "package.json",
            json.dumps(
                {
                    "dependencies": {"@solana/web3.js": "^1.98.0"},
                    "peerDependencies": {"@solana/web3.js": ">=2.0.0"},
                }
            ),
        )
        row = self.pq()
        self.assertEqual(self.verify(row)["manifests"], 2)
        for key in ("legacySdk", "modernSdk", "pqDependency", "abstractSigner"):
            with self.subTest(key=key):
                self.assertTrue(row["scanner_inputs"][key])
                row["scanner_inputs"][key] = False
                with self.assertRaisesRegex(ValueError, key):
                    self.verify(row)
                row["scanner_inputs"][key] = True

    def test_lean_and_python_read_the_same_major_version(self):
        self.write("src/main.ts", "export const version = 1")
        for version, modern, legacy in (
            ("^1.2.0", False, True),
            ("~1.3.4", False, True),
            ("^3.2.1", True, False),
            ("1.x || 2.x", True, False),
            (">=1.90.0 <2.0.0", False, True),
            (">= 1.90.0 < 2.0.0", False, True),
            ("1.90.0 - 1.98.0", False, True),
            ("<2.0.0", False, True),
            (">=1.90.0 <=2.0.0", True, False),
            (">=1.90.0 <2.1.0", True, False),
            ("1.90.0 - 2.0.0", True, False),
            (">=1.90.0 <2.0.0 || >=2.0.0 <3.0.0", True, False),
            (">=2.0.0-alpha.1 <2.0.0", True, False),
            (">1", True, False),
            (">1.x", True, False),
            (">1.99.0", False, True),
            ("2.x.garbage", False, False),
            ("^" + "2" * 5000 + ".0.0", False, False),
            (">=1.90.0\u00a0<2.0.0", False, False),
            (">=2.0.0\x0c", False, False),
            ("\u00a0^2.0.0", False, False),
        ):
            with self.subTest(version=version):
                self.write("package.json", json.dumps({"dependencies": {"@solana/web3.js": version}}))
                row = self.pq()
                self.assertEqual(row["scanner_inputs"]["modernSdk"], modern)
                self.assertEqual(row["scanner_inputs"]["legacySdk"], legacy)
                self.verify(row)

    def test_lean_and_python_agree_on_rust_lifetimes_and_char_literals(self):
        for rel in ("src/lib.rs", "src/UPPER.RS"):
            with self.subTest(rel=rel):
                self.write(
                    rel,
                    (
                        "fn verify<'a>(signature: &[u8; 64], s: &TransactionSigner, msg: &'a [u8]) {\n"
                        "    let (a, b, c, d, e, q) = ('x', '\\n', '\\'', '\\x7f', '\\u{41}', '\"');\n"
                        "    'outer: loop { set_compute_unit_limit(cu); let _: &'static str = \"\"; break 'outer; }\n"
                        "}\n"
                    ),
                )
        row = self.pq()
        self.assertTrue(row["scanner_inputs"]["abstractSigner"])
        self.verify(row)
        con = self.con()
        self.assertEqual(con["checks"]["fee_efficiency"]["points"], 10)
        self.verify(con, "constellation")

    def test_lean_and_python_agree_on_decimal_compute_multiplier(self):
        self.write(
            "src/fees.ts",
            (
                "function adjust(sim) {\n"
                "  const cu = sim.unitsConsumed;\n"
                "  setComputeUnitLimit({units: 1.1 * cu});\n"
                "  setComputeUnitPrice({microLamports: 100});\n"
                "}\n"
                "function dummy() { setComputeUnitLimit({units: 1}); }\n"
                "function oddSpace() { setComputeUnitLimit({units:\u00a01}); setComputeUnitLimit({units:\x0c1}); }\n"
            ),
        )
        con = self.con()
        self.assertEqual(con["checks"]["fee_efficiency"]["points"], 20)
        self.assertEqual(con["checks"]["dynamic_compute"]["points"], 20)
        self.verify(con, "constellation")

    def test_malformed_manifest_stops_refresh(self):
        self.write("src/main.ts", "export const version = 1")
        self.write("package.json", "{")
        with self.assertRaisesRegex(ValueError, "manifest"):
            self.pq()

    def test_scope_and_order_replay(self):
        self.write(
            "src/fees.ts",
            """
interface Rpc {
  sendTransaction(tx: Transaction): Promise<void>;
}
function send() {
 const n = sim.unitsConsumed;
 log.unitsConsumed = n;
 setComputeUnitLimit({units: n});
 rpc.sendRawTransaction(tx, {maxRetries: 2});
}
function other() { setComputeUnitPrice({microLamports: 2}); }
function probe() { rpc.request("getBundleStatuses", ids); rpc.confirmTransaction(sig); }
""",
        )
        self.write("src/gen/noise.ts", "sendTransactionToProposers(tx)")
        self.write(
            "src/tester.rs", "fn run() { simulate_and_update_compute_unit_limit(tx); }"
        )
        row = self.con()
        self.assertEqual(row["checks"]["fee_efficiency"]["points"], 10)
        self.assertEqual(row["checks"]["dynamic_compute"]["points"], 20)
        self.assertEqual(row["checks"]["bundle_ordering"]["points"], 20)
        self.assertEqual(self.verify(row, "constellation")["files"], 2)
        with patch.object(constellation, "signals", return_value=[]):
            with self.assertRaisesRegex(ValueError, "Python"):
                self.verify(row, "constellation")

    def test_other_uses_of_ml_dsa_do_not_count_in_either_scan(self):
        self.write("src/lib.rs", "use solana_vote_interface::state::ML_DSA_44_SIGNATURE_SIZE; pub struct RegisterMlDsa44PubkeyArgs;")
        self.write("vote-interface/src/lib.rs", "pub const ML_DSA_44_SIGNATURE_SIZE: usize = 2420;")
        self.write("vote-interface/Cargo.toml", '[dependencies]\nfips204 = "1"\n')
        for counts in (False, True):
            if counts:
                self.write("src/sign.rs", "fn sign(key: &MlDsa44Keypair) {}")
                self.write("Cargo.toml", '[dependencies]\nfips204 = "1"\n')
            row = self.pq()
            self.assertEqual(row["scanner_inputs"]["pqSource"], counts)
            self.assertEqual(row["scanner_inputs"]["pqDependency"], counts)
            self.verify(row)

    def test_wrapped_and_renamed_budget_calls_match(self):
        self.write("src/a.ts", "import { ComputeBudgetProgram as CB } from 'web3';\nCB.setComputeUnitLimit(x);\nComputeBudgetProgram\n  .setComputeUnitPrice(x);")
        row = self.pq()
        self.assertEqual(row["scanner_inputs"]["directBudget"], 2)
        self.verify(row)

    def test_pq_counts_and_citations(self):
        self.write(
            "src/client.ts",
            """const tx = new MlDsa44Signer();
ComputeBudgetProgram.setComputeUnitLimit({units: 500});
""",
        )
        row = self.pq()
        self.verify(row)
        for key in ("pqSource", "directBudget"):
            real = row["scanner_inputs"][key]
            row["scanner_inputs"][key] = 0
            with self.assertRaisesRegex(ValueError, key):
                self.verify(row)
            row["scanner_inputs"][key] = real
        row["checks"]["crypto_assumptions"]["evidence"][0]["snippet"] = "wrong"
        with self.assertRaisesRegex(ValueError, "evidence differs"):
            self.verify(row)

    def test_lean_and_python_agree_on_csharp_java_kotlin_sources_and_tests(self):
        self.write("src/Transaction.cs", "// comment\npublic class Transaction { public Signer S; }\n")
        self.write("src/TxBuilder.java", "/* block */\npublic class TxBuilder { static final int MAX_TX_SIZE = 4096; boolean check(int n) { return n > MAX_TX_SIZE; } }\n")
        self.write("src/Latest.java", "public class Latest {}\n")
        self.write("src/Message.kt", 'val note = "Signer"\nclass Message\n')
        self.write("src/TransactionTests.cs", "class TransactionTests { Signer s; }\n")
        self.write("src/PublicKeyTest.java", "class PublicKeyTest { Signer s; }\n")
        self.write("src/MessageTests.kt", "class MessageTests { val s = Signer }\n")
        self.write("src/tx_test.kt", "class TxTest\n")
        self.write("src/test.cs", "class T\n")
        self.write("core/src/commonTest/kotlin/Helper.kt", "class Helper\n")
        self.write("android/src/androidTest/java/Runner.java", "class Runner\n")
        row = self.pq()
        self.assertEqual(row["files_scanned"], 4)
        self.assertTrue(row["scanner_inputs"]["abstractSigner"])
        self.assertTrue(row["scanner_inputs"]["newerCap"])
        self.assertEqual(self.verify(row)["files"], 4)
        con = self.con()
        self.assertEqual(self.verify(con, "constellation")["files"], 4)

    def test_lean_and_python_agree_on_java_and_kotlin_method_declarations(self):
        self.write(
            "src/Tx.java",
            (
                "interface Tx {\n"
                "  default Tx setPriorityFeeLamports(final long fee) { return this; }\n"
                "  @Override public Tx setComputeUnitLimit(final int units) { return this; }\n"
                "  public <T> Tx setComputeUnitPrice(final long price) { return this; }\n"
                "  default Tx apply(final int units) { setComputeUnitLimit(units); return this; }\n"
                "}\n"
            ),
        )
        self.write(
            "src/Client.kt",
            (
                "class Client {\n"
                "  fun setComputeUnitPrice(price: Long) = price\n"
                "  fun <T> setComputeUnitLimit(units: Int) { }\n"
                "}\n"
            ),
        )
        self.write(
            "src/Ternary.ts",
            (
                "function check(ok: boolean, sig: string, ids: string[]) {\n"
                "  getBundleStatuses(ids);\n"
                "  return ok\n"
                "    ? confirmTransaction(sig) : false;\n"
                "}\n"
            ),
        )
        con = self.con()
        self.assertEqual(con["checks"]["fee_efficiency"]["points"], 10)
        self.assertEqual(con["checks"]["bundle_ordering"]["points"], 20)
        self.assertEqual(self.verify(con, "constellation")["files"], 3)

    def test_lean_and_python_agree_on_csharp_pascal_case_calls(self):
        self.write(
            "src/ComputeBudgetProgram.cs",
            (
                "public class ComputeBudgetProgram {\n"
                "  public static Tx SetComputeUnitLimit(uint units) { return null; }\n"
                "  public static Tx SetComputeUnitPrice(ulong price) { return null; }\n"
                "}\n"
            ),
        )
        self.write(
            "src/Sender.cs",
            (
                "public class Sender {\n"
                "  public async Task Send(IRpcClient rpc, byte[] tx, Sim sim, Block b) {\n"
                "    var cu = sim.UnitsConsumed;\n"
                "    ComputeBudgetProgram.SetComputeUnitLimit(cu);\n"
                "    ComputeBudgetProgram.SetComputeUnitPrice(100);\n"
                "    var h = b.LastValidBlockHeight;\n"
                "    await rpc.SendTransactionAsync(tx, MaxRetries: 3);\n"
                "  }\n"
                "}\n"
            ),
        )
        row = self.pq()
        self.assertEqual(row["scanner_inputs"]["directBudget"], 2)
        self.assertEqual(self.verify(row)["files"], 2)
        con = self.con()
        self.assertNotIn("no_client", con)
        self.assertEqual(con["checks"]["fee_efficiency"]["points"], 20)
        self.assertEqual(con["checks"]["dynamic_compute"]["points"], 20)
        self.assertEqual(con["checks"]["expiry_retry"]["points"], 20)
        self.assertEqual(self.verify(con, "constellation")["files"], 2)
