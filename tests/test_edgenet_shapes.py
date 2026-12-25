import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class EdgenetShapesTests(unittest.TestCase):
    def test_edgenet_rpc_and_shapes_error_handling(self):
        done = subprocess.run(
            ["node", "--test", str(ROOT / "tests/edgenet_shapes.test.mjs")],
            capture_output=True,
            text=True,
        )
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)


if __name__ == "__main__":
    unittest.main()
