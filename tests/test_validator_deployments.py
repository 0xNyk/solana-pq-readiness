import json
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ValidatorDeploymentTests(unittest.TestCase):
    def test_published_evidence_keeps_deployment_and_activation_separate(self):
        doc = json.loads((ROOT / "data/validator-deployments.json").read_text())[
            "deployment"
        ]
        self.assertEqual(doc["schema_version"], 1)
        self.assertEqual(doc["cluster"], "Edgenet")
        self.assertTrue(doc["builds"])
        self.assertTrue(doc["activations"])
        for row in doc["builds"]:
            self.assertNotIn("host", row)
            self.assertNotIn("identity", row)
            self.assertRegex(row["commit"], r"^[0-9a-f]{40}$")
            self.assertIn(
                row["snapshot_relation"],
                {"same commit", "different source snapshot", "not indexed"},
            )
            self.assertIn("deployment_parser_relation", row)

    def test_collector_validates_cached_output_offline(self):
        run = subprocess.run(
            ["python3", "scripts/validator_deployments.py", "--check"],
            cwd=ROOT,
            text=True,
            check=False,
            capture_output=True,
        )
        self.assertEqual(run.returncode, 0, run.stderr)


if __name__ == "__main__":
    unittest.main()
