import importlib
import json
import shutil
import subprocess
import sys
import tempfile
import tomllib
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PYPROJECT = ROOT / "pyproject.toml"

REQUIRED_MODULES = {
    "solpq.py",
    "audit.py",
    "constellation.py",
    "verification/check.py",
    "verification/replay.py",
    "verification/runtime.py",
    "verification/source.py",
}

REQUIRED_LEAN = {
    "verification/Dependencies.lean",
    "verification/PQ.lean",
    "verification/Scopes.lean",
    "verification/Scores.lean",
    "verification/Source.lean",
}

REQUIRED_DATA = {
    "data/scoreboard.json": "solpq_data/data/scoreboard.json",
    "data/constellation.json": "solpq_data/data/constellation.json",
    "compat/boundaries.json": "solpq_data/compat/boundaries.json",
    "compat/kib12-caps.json": "solpq_data/compat/kib12-caps.json",
    "compat/no-reader.json": "solpq_data/compat/no-reader.json",
    "compat/projects.json": "solpq_data/compat/projects.json",
    "compat/results.json": "solpq_data/compat/results.json",
    "compat/runtime-suite.json": "solpq_data/compat/runtime-suite.json",
    "compat/tx-lifecycle.json": "solpq_data/compat/tx-lifecycle.json",
    "compat/untested.json": "solpq_data/compat/untested.json",
    "compat/wires.json": "solpq_data/compat/wires.json",
    "compat/js/package-lock.json": "solpq_data/compat/js/package-lock.json",
    "compat/wallets/package-lock.json": "solpq_data/compat/wallets/package-lock.json",
}

FORBIDDEN_PREFIXES = (
    "node_modules/",
    ".next/",
    "out/",
    "tests/",
    "app/",
    "lib/",
    "public/",
    "replay/",
    "bench/",
)


class PackagingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = tomllib.loads(PYPROJECT.read_text(encoding="utf-8"))

    def test_pyproject_metadata_and_zero_runtime_dependencies(self):
        build = self.doc["build-system"]
        self.assertEqual(build["build-backend"], "hatchling.build")
        self.assertTrue(any(r.startswith("hatchling") for r in build["requires"]))

        project = self.doc["project"]
        self.assertEqual(project["name"], "solpq")
        self.assertEqual(project["license"], "MIT")
        self.assertEqual(project["requires-python"], ">=3.11")
        self.assertEqual(project["dependencies"], [])
        self.assertEqual(project["scripts"], {"solpq": "solpq:main"})
        self.assertEqual(project["urls"]["Homepage"], "https://solpq.xyz")
        self.assertEqual(
            project["urls"]["Repository"],
            "https://github.com/0xNyk/solana-pq-readiness",
        )

        # Verify the declared console script target is importable and callable.
        module_name, attr_name = project["scripts"]["solpq"].split(":", 1)
        module = importlib.import_module(module_name)
        self.assertTrue(callable(getattr(module, attr_name)))

    def test_declared_wheel_and_sdist_files_exist_and_exclude_bloat(self):
        targets = self.doc["tool"]["hatch"]["build"]["targets"]
        wheel = targets["wheel"]
        sdist = targets["sdist"]
        force_include = wheel["force-include"]
        sdist_include = set(sdist["only-include"])

        self.assertTrue(wheel.get("bypass-selection"))

        # Every declared source path must exist and never pull in excluded trees.
        for src, dest in force_include.items():
            self.assertTrue((ROOT / src).is_file(), f"Missing wheel source: {src}")
            for prefix in FORBIDDEN_PREFIXES:
                self.assertFalse(src.startswith(prefix), f"Forbidden wheel source: {src}")
                self.assertFalse(dest.startswith(prefix), f"Forbidden wheel dest: {dest}")
            self.assertIn(src, sdist_include, f"sdist missing wheel input: {src}")

        for src in sdist_include:
            self.assertTrue((ROOT / src).is_file(), f"Missing sdist source: {src}")
            for prefix in FORBIDDEN_PREFIXES:
                self.assertFalse(src.startswith(prefix), f"Forbidden sdist source: {src}")

        for required in ("pyproject.toml", "README.md", "LICENSE"):
            self.assertIn(required, sdist_include)

        for mod in REQUIRED_MODULES | REQUIRED_LEAN:
            self.assertEqual(force_include.get(mod), mod)

        for src, dest in REQUIRED_DATA.items():
            self.assertEqual(force_include.get(src), dest)

    def test_gitignore_ignores_python_build_artifacts(self):
        lines = {
            line.strip()
            for line in (ROOT / ".gitignore").read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.strip().startswith("#")
        }
        self.assertTrue({"build/", "/build/"} & lines)
        self.assertTrue({"dist/", "/dist/"} & lines)
        self.assertIn("*.egg-info/", lines)

    def test_installed_wheel_layout_runs_outside_repo(self):
        force_include = self.doc["tool"]["hatch"]["build"]["targets"]["wheel"]["force-include"]
        with tempfile.TemporaryDirectory(prefix="solpq-installed-") as tmp:
            tmp_path = Path(tmp)
            site_packages = tmp_path / "site-packages"
            for src, dest in force_include.items():
                target = site_packages / dest
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / src, target)

            # Create a tiny Git repo outside the SolPQ checkout.
            sample = tmp_path / "sample-repo"
            (sample / "src").mkdir(parents=True)
            git = lambda *a: subprocess.run(
                ["git", "-C", str(sample), *a],
                check=True,
                capture_output=True,
                text=True,
            )
            git("init", "-q")
            git("config", "user.name", "SolPQ tests")
            git("config", "user.email", "solpq-tests@example.invalid")
            git("config", "commit.gpgsign", "false")
            (sample / "src" / "client.ts").write_text("export const ok = true;\n", encoding="utf-8")
            git("add", "-A")
            git("commit", "-q", "-m", "clean")

            def run_solpq(*cli_args):
                return subprocess.run(
                    [
                        sys.executable,
                        "-I",
                        "-c",
                        "import sys; sys.path.insert(0, sys.argv[1]); import solpq; sys.argv = ['solpq', *sys.argv[2:]]; sys.exit(solpq.main())",
                        str(site_packages),
                        *cli_args,
                    ],
                    cwd=tmp_path,
                    capture_output=True,
                    text=True,
                    check=False,
                )

            rep = run_solpq("report", "anza-xyz/agave", "--json")
            self.assertEqual(rep.returncode, 0, rep.stderr)
            self.assertEqual(json.loads(rep.stdout)["repo"], "anza-xyz/agave")

            con = run_solpq("report", "anza-xyz/agave", "--index", "constellation", "--json")
            self.assertEqual(con.returncode, 0, con.stderr)
            self.assertEqual(json.loads(con.stdout)["index"], "constellation")

            chk = run_solpq("check", str(sample), "--repo", "example/app", "--base", "HEAD", "--json")
            self.assertEqual(chk.returncode, 0, chk.stderr)
            parsed = json.loads(chk.stdout)
            self.assertEqual(parsed["repo"], "example/app")
            self.assertEqual(parsed["regressions"], [])

            (sample / "src" / "client.ts").write_text("const packet = 1232;\n", encoding="utf-8")
            sarif = run_solpq(
                "check",
                str(sample),
                "--repo",
                "example/app",
                "--base",
                "HEAD",
                "--fail-on-regression",
                "--sarif",
            )
            self.assertEqual(sarif.returncode, 1, sarif.stderr)
            sarif_doc = json.loads(sarif.stdout)
            self.assertEqual(sarif_doc["version"], "2.1.0")
            self.assertEqual(
                sarif_doc["runs"][0]["properties"]["regressions"], ["wire_limit"]
            )

    def test_wheel_archive_contains_only_expected_files(self):
        uv = shutil.which("uv")
        if uv is None:
            self.skipTest("uv is not installed")
        with tempfile.TemporaryDirectory(prefix="solpq-wheel-") as tmp:
            proc = subprocess.run(
                [uv, "build", "--wheel", "--offline", "--out-dir", tmp, str(ROOT)],
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode != 0:
                stderr_lower = proc.stderr.lower()
                if any(
                    tok in stderr_lower
                    for tok in ("no solution found", "offline", "not found in the cache")
                ):
                    self.skipTest(f"Offline wheel build unavailable: {proc.stderr.strip()}")
                self.fail(f"uv build --wheel failed:\n{proc.stderr}")
            wheels = list(Path(tmp).glob("solpq-*.whl"))
            self.assertEqual(len(wheels), 1)
            with zipfile.ZipFile(wheels[0]) as zf:
                names = set(zf.namelist())
            payload = {n for n in names if not n.startswith("solpq-") or ".dist-info/" not in n}
            expected_payload = REQUIRED_MODULES | REQUIRED_LEAN | set(REQUIRED_DATA.values())
            self.assertEqual(payload, expected_payload)
            for name in names:
                for prefix in FORBIDDEN_PREFIXES:
                    self.assertFalse(
                        name.startswith(prefix) or f"/{prefix}" in name,
                        f"Wheel bundled excluded path: {name}",
                    )
            entry_points = next(n for n in names if n.endswith(".dist-info/entry_points.txt"))
            with zipfile.ZipFile(wheels[0]) as zf:
                ep_text = zf.read(entry_points).decode("utf-8")
            self.assertIn("solpq = solpq:main", ep_text)


if __name__ == "__main__":
    unittest.main()
