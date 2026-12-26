"""Offline contracts for the infrastructure evidence refreshers."""

import base64
import importlib.util
import json
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]


def load_script(name):
    path = ROOT / "scripts" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


manifests = load_script("infra_manifests")
gates = load_script("infra_gates")


class ManifestTests(unittest.TestCase):
    def test_javascript_scopes_and_aliases_are_kept(self):
        doc = {
            "dependencies": {
                "@solana/kit": "^8.7.0",
                "@solana/web3.js": {"version": "1.99.0"},
                "local-package": "1.0.0",
            },
            "devDependencies": {"@solana/pay": "workspace:*"},
            "peerDependencies": {"@solana/transactions": "~2.0.0"},
        }
        links = list(manifests.declarations(doc, False))
        self.assertEqual(
            [(x["package"], x["requirement"], x["scope"]) for x in links],
            [
                ("@solana/kit", "^8.7.0", "dependencies"),
                ("@solana/web3.js", "1.99.0", "dependencies"),
                ("@solana/transactions", "~2.0.0", "peerDependencies"),
            ],
        )

    def test_rust_workspace_and_non_registry_dependencies_are_excluded(self):
        doc = {
            "dependencies": {
                "solana-sdk": "6.0.0",
                "anchor-lang": {"version": "0.32.1"},
                "solana-client": {"git": "https://example.test/agave"},
                "private": {"path": "../private"},
            },
            "workspace": {"dependencies": {"solana-transaction": "6.0.0"}},
        }
        links = list(manifests.declarations(doc, True))
        self.assertEqual({x["package"] for x in links}, {"solana-sdk", "anchor-lang", "solana-transaction"})
        self.assertEqual({x["scope"] for x in links}, {"dependencies", "workspace.dependencies"})


class GateTests(unittest.TestCase):
    def test_read_features_requires_matching_module_and_label(self):
        source = '''
        pub mod active_feature {
            solana_pubkey::declare_id!("11111111111111111111111111111111");
        }
        pub mod no_label {
            solana_pubkey::declare_id!("22222222222222222222222222222222");
        }
        (active_feature::id(), "SIMD-0772: PQ key registration"),
        (missing::id(), "SIMD-0001: no address"),
        '''
        self.assertEqual(list(gates.read_features(source)), [{"simd": "0772", "name": "active_feature", "address": "11111111111111111111111111111111", "line": 8}])

    def test_activation_states_cover_absent_pending_active_and_invalid(self):
        self.assertEqual(gates.activation(None, 100), {"state": "no account"})
        system = {"owner": "11111111111111111111111111111111", "data": ["", "base64"], "space": 0}
        self.assertEqual(gates.activation(system, 100), {"state": "system account"})
        pending = {"owner": gates.PROGRAM, "executable": False, "data": [base64.b64encode(b"\0" + b"\0" * 8).decode(), "base64"]}
        self.assertEqual(gates.activation(pending, 100), {"state": "pending"})
        active = {"owner": gates.PROGRAM, "executable": False, "data": [base64.b64encode(b"\1" + (99).to_bytes(8, "little")).decode(), "base64"]}
        self.assertEqual(gates.activation(active, 100), {"state": "activated", "activationSlot": 99})
        future = {"owner": gates.PROGRAM, "executable": False, "data": [base64.b64encode(b"\1" + (101).to_bytes(8, "little")).decode(), "base64"]}
        self.assertEqual(gates.activation(future, 100), {"state": "unknown"})
        invalid = {"owner": "11111111111111111111111111111111", "executable": False, "data": ["", "base64"]}
        self.assertEqual(gates.activation(invalid, 100), {"state": "unknown"})

    def test_published_snapshots_have_explicit_provenance(self):
        manifests_data = json.loads((ROOT / "data/infra-manifests.json").read_text())
        self.assertGreater(len(manifests_data), 200)
        for repo, record in manifests_data.items():
            self.assertRegex(record["commit"], r"^[0-9a-f]{40}$", repo)
            self.assertIn("links", record)
        releases = json.loads((ROOT / "data/validator-releases.json").read_text())
        self.assertEqual(releases["schema_version"], 1)
        self.assertTrue(releases["generated_at"].endswith("Z"))
        self.assertIsInstance(releases["missing_release_sources"], list)


if __name__ == "__main__":
    unittest.main()
