import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import compat.run as compat_run

RUNNER = ROOT / "compat" / "run.py"


class CompatRunnerTests(unittest.TestCase):
    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, str(RUNNER), *args],
            cwd=ROOT,
            check=False,
            text=True,
            capture_output=True,
        )

    def test_list_probes_prints_all_probes(self):
        done = self.run_cli("--list-probes")
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(done.stderr, "")
        self.assertEqual(done.stdout.splitlines(), compat_run.PROBE_FOLDERS)

    def test_resolve_only_probes_supports_comma_and_repeatable_in_canonical_order(self):
        self.assertEqual(compat_run.resolve_only_probes(["callers"]), ["callers"])
        self.assertEqual(
            compat_run.resolve_only_probes(["wallets,js", "callers", "js"]),
            ["js", "wallets", "callers"],
        )
        self.assertEqual(
            compat_run.resolve_only_probes([".,crates/4.3.0"]),
            ["crates/4.3.0", "."],
        )

    def test_resolve_only_rejects_invalid_and_empty_probes(self):
        with self.assertRaises(ValueError):
            compat_run.resolve_only_probes(["does-not-exist"])
        with self.assertRaises(ValueError):
            compat_run.resolve_only_probes(["js,"])

        done = self.run_cli("--only", "no-such-probe")
        self.assertEqual(done.returncode, 2)
        self.assertIn("Unknown probe", done.stderr)

    def test_resolve_repo_probes_covers_packages_projects_and_untested(self):
        cases = (
            ("BitGo/BitGoJS", ["callers"]),
            ("bitgo/bitgojs", ["callers"]),
            ("anza-xyz/kit", ["js"]),
            ("solana-foundation/solana-web3.js", ["js"]),
            ("anza-xyz/wallet-standard", ["wallets"]),
            ("solflare-wallet/solflare-sdk", ["wallets", "libraries"]),
            ("kevinheavey/solders", ["."]),
            ("anza-xyz/agave", ["views"]),
            ("apfitzge/agave", ["edgenet"]),
            ("solana-foundation/explorer", ["apps"]),
            ("solana-foundation/pay", ["pay", "callers"]),
            ("solana-rpc/shipstern", ["crates/4.3.0"]),
            ("rpcpool/yellowstone-grpc", ["yellowstone", "crates/6.0.0"]),
            ("allbridge-io/allbridge-core-js-sdk", ["libraries"]),
            ("BitGo/BitGoWASM", ["crates/3.0.2"]),
            ("firedancer-io/firedancer", ["c"]),
            ("trustwallet/wallet-core", ["trust"]),
            ("bmresearch/Solnet", ["dotnet"]),
            ("sava-software/sava", ["jvm"]),
            ("solana-mobile/web3-core", ["jvm"]),
        )
        for repo, expected in cases:
            with self.subTest(repo=repo):
                self.assertEqual(compat_run.resolve_repo_probes([repo]), expected)

        # Repeatable --repo returns deduplicated union in canonical PROBES order.
        self.assertEqual(
            compat_run.resolve_repo_probes(["BitGo/BitGoJS", "anza-xyz/kit"]),
            ["js", "callers"],
        )

    def test_resolve_repo_rejects_unknown_or_unprobed_repo(self):
        with self.assertRaises(ValueError):
            compat_run.resolve_repo_probes(["unknown-org/unknown-repo"])
        done = self.run_cli("--repo", "unknown-org/unknown-repo")
        self.assertEqual(done.returncode, 2)
        self.assertIn("Unknown or unprobed repository", done.stderr)

    def test_selective_flags_rejected_with_check_or_boundaries(self):
        for args in (
            ("--only", "callers", "--check"),
            ("--repo", "BitGo/BitGoJS", "--check"),
            ("--only", "js", "--boundaries"),
            ("--repo", "anza-xyz/kit", "--boundaries"),
            ("--list-probes", "--only", "js"),
            ("--list-probes", "--repo", "BitGo/BitGoJS"),
            ("--list-probes", "--check"),
            ("--list-probes", "--boundaries"),
        ):
            with self.subTest(args=args):
                done = self.run_cli(*args)
                self.assertEqual(done.returncode, 2)
                self.assertIn("cannot be combined", done.stderr)

    def test_combined_only_and_repo_union_order(self):
        chosen = set(compat_run.resolve_only_probes(["kora"]))
        chosen.update(compat_run.resolve_repo_probes(["BitGo/BitGoJS"]))
        ordered = sorted(chosen, key=compat_run.PROBE_INDEX.__getitem__)
        self.assertEqual(ordered, ["callers", "kora"])

    def test_sizes_row_probe_does_not_fallback_to_apps(self):
        self.assertEqual(
            compat_run.row_probe("sizes", {"sized": "solana-foundation/explorer"}),
            "apps",
        )
        self.assertIsNone(
            compat_run.row_probe("sizes", {"sized": "unknown/project"})
        )

    def test_merge_results_inserts_new_probe_at_canonical_mid_list_position(self):
        existing = {
            "projects": [
                {"project": "x402-foundation/x402", "sdk": "@x402/svm", "version": "2.35.0", "transaction": "t1", "result": "ok", "error": ""},
                {"project": "BitGo/BitGoJS", "sdk": "@bitgo/sdk-coin-sol", "version": "8.23.1", "transaction": "t1", "result": "ok", "error": ""},
                {"project": "solana-foundation/kora", "sdk": "kora-lib", "version": "3.1.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
        }
        fresh = {
            "projects": [
                {"project": "helius-labs/helius-sdk", "sdk": "helius-sdk", "version": "5.0.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
        }
        # helius sits between apps and callers in PROBES order.
        merged = compat_run.merge_results(existing, fresh, ["helius"])
        self.assertEqual(
            [r["project"] for r in merged["projects"]],
            [
                "x402-foundation/x402",
                "helius-labs/helius-sdk",
                "BitGo/BitGoJS",
                "solana-foundation/kora",
            ],
        )

    def test_merge_results_replaces_upgraded_probe_rows_without_duplicates(self):
        existing = {
            "tested_at": "2026-12-20T00:00+00:00",
            "manifest": "old-manifest",
            "tests": [
                {"sdk": "@solana/kit", "version": "8.7.0", "transaction": "t1", "result": "ok", "error": ""},
                {"sdk": "solana-go", "version": "2.4.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
            "projects": [
                {"project": "x402-foundation/x402", "sdk": "@x402/svm", "version": "2.35.0", "transaction": "t1", "result": "ok", "error": ""},
                {"project": "BitGo/BitGoJS", "sdk": "@bitgo/sdk-coin-sol", "version": "8.23.1", "transaction": "t1", "result": "cannot read", "error": "old"},
                {"project": "solana-foundation/pay", "sdk": "@solana/pay", "version": "1.2.0", "transaction": "t1", "result": "cannot read", "error": "old"},
                {"project": "solana-foundation/kora", "sdk": "kora-lib", "version": "3.1.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
            "carriers": [],
            "sizes": [],
            "dependents": [],
            "limits": [],
            "wallets": [],
            "invalid": [],
            "libraries": [],
            "merchants": [],
            "streams": [],
        }
        fresh = {
            "projects": [
                {"project": "BitGo/BitGoJS", "sdk": "@bitgo/sdk-coin-sol", "version": "8.24.0", "transaction": "t1", "result": "ok", "error": ""},
                {"project": "solana-foundation/pay", "sdk": "@solana/pay", "version": "1.3.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
        }
        merged = compat_run.merge_results(existing, fresh, ["callers"])
        self.assertEqual(merged["tested_at"], "2026-12-20T00:00+00:00")
        self.assertEqual(merged["manifest"], "old-manifest")
        self.assertEqual(merged["tests"], existing["tests"])
        self.assertEqual(
            merged["projects"],
            [
                existing["projects"][0],
                fresh["projects"][0],
                fresh["projects"][1],
                existing["projects"][3],
            ],
        )

    def test_merge_results_multi_probe_preserves_interleaved_probes(self):
        existing = {
            "projects": [
                {"project": "x402-foundation/x402", "sdk": "@x402/svm", "version": "2.35.0", "transaction": "t1", "result": "cannot read", "error": ""},
                {"project": "helius-labs/helius-sdk", "sdk": "helius-sdk", "version": "5.0.0", "transaction": "t1", "result": "ok", "error": ""},
                {"project": "BitGo/BitGoJS", "sdk": "@bitgo/sdk-coin-sol", "version": "8.23.1", "transaction": "t1", "result": "ok", "error": ""},
                {"project": "solana-foundation/kora", "sdk": "kora-lib", "version": "3.1.0", "transaction": "t1", "result": "cannot read", "error": ""},
            ],
        }
        fresh = {
            "projects": [
                {"project": "x402-foundation/x402", "sdk": "@x402/svm", "version": "2.36.0", "transaction": "t1", "result": "ok", "error": ""},
                {"project": "solana-foundation/kora", "sdk": "kora-lib", "version": "3.2.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
        }
        merged = compat_run.merge_results(existing, fresh, ["apps", "kora"])
        self.assertEqual(
            [r["project"] for r in merged["projects"]],
            [
                "x402-foundation/x402",
                "helius-labs/helius-sdk",
                "BitGo/BitGoJS",
                "solana-foundation/kora",
            ],
        )
        self.assertEqual(merged["projects"][0]["version"], "2.36.0")
        self.assertEqual(merged["projects"][1], existing["projects"][1])
        self.assertEqual(merged["projects"][2], existing["projects"][2])
        self.assertEqual(merged["projects"][3]["version"], "3.2.0")

    def test_merge_results_crates_probe_only_replaces_its_own_version(self):
        existing = {
            "carriers": [
                {"carrier": "crates", "sdk": "solana-transaction", "version": "2.2.2", "transaction": "t1", "result": "ok", "error": ""},
                {"carrier": "crates", "sdk": "solana-transaction", "version": "4.3.0", "transaction": "t1", "result": "cannot read", "error": "old"},
                {"carrier": "crates", "sdk": "solana-transaction", "version": "6.0.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
            "projects": [
                {"project": "rpcpool/preconfs-client", "sdk": "solana-transaction", "version": "4.3.0", "transaction": "t1", "result": "cannot read", "error": "old"},
                {"project": "solana-foundation/kora", "sdk": "kora-lib", "version": "3.1.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
        }
        fresh = {
            "carriers": [
                {"carrier": "crates", "sdk": "solana-transaction", "version": "4.3.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
            "projects": [
                {"project": "rpcpool/preconfs-client", "sdk": "solana-transaction", "version": "4.3.0", "transaction": "t1", "result": "ok", "error": ""},
            ],
        }
        merged = compat_run.merge_results(existing, fresh, ["crates/4.3.0"])
        self.assertEqual(merged["carriers"][0], existing["carriers"][0])
        self.assertEqual(merged["carriers"][1]["result"], "ok")
        self.assertEqual(merged["carriers"][2], existing["carriers"][2])
        self.assertEqual(merged["projects"][0]["result"], "ok")
        self.assertEqual(merged["projects"][1], existing["projects"][1])

    def test_merge_results_is_exact_identity_for_every_real_probe(self):
        saved = json.loads((ROOT / "compat" / "results.json").read_text(encoding="utf-8"))
        for section in compat_run.RESULT_SECTIONS:
            for row in saved[section]:
                probe = compat_run.row_probe(section, row)
                self.assertIn(probe, compat_run.PROBE_INDEX, f"Unmapped row in {section}: {row}")
        for probe in compat_run.PROBE_FOLDERS:
            fresh = {
                section: [r for r in saved[section] if compat_run.row_probe(section, r) == probe]
                for section in compat_run.RESULT_SECTIONS
            }
            merged = compat_run.merge_results(saved, fresh, [probe])
            self.assertEqual(merged, saved, f"Identity merge mismatch for probe {probe}")


if __name__ == "__main__":
    unittest.main()
