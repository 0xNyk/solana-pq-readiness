import sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench"))
import run as bench


def figure(p10, p50, p90, samples=9):
    return {"p10": p10, "p50": p50, "p90": p90, "samples": samples}


class Bench(unittest.TestCase):
    def test_merge_keeps_every_run_median_and_the_spread(self):
        runs = [{"rows": [{"scheme": "A", "ns": figure(p50 - 1, p50, p50 + 5)}]} for p50 in (30, 10, 20)]
        self.assertEqual(bench.merge(runs), {"rows": [{"scheme": "A", "ns": {
            "median": 20, "run_medians": [10, 20, 30], "p10": 19, "p90": 25, "samples_per_run": 9}}]})

    def test_merge_refuses_runs_that_did_different_work(self):
        with self.assertRaises(ValueError): bench.merge([{"data_shreds": 1}, {"data_shreds": 2}])
        with self.assertRaises(ValueError): bench.merge([{"rows": [1]}, {"rows": [1, 1]}])

    def test_thread_counts_include_physical_and_logical_cores(self):
        self.assertEqual(bench.threads(24, 48), [1, 2, 4, 8, 16, 24, 32, 48])
        self.assertEqual(bench.threads(1, 1), [1])

    def test_a_busy_machine_is_refused_unless_allowed(self):
        with patch.object(bench, "busy", return_value=0.5):
            with self.assertRaises(SystemExit): bench.settle(False, tries=2)
            self.assertEqual(bench.settle(True, tries=2), 0.5)
        with patch.object(bench, "busy", side_effect=[0.5, 0.02]):
            self.assertEqual(bench.settle(False), 0.02)

    def test_machine_reads_arm_linux(self):
        text = "Architecture: aarch64\nModel name: Neoverse-N1\nThread(s) per core: 1"
        with patch.object(bench.platform, "system", return_value="Linux"), patch.object(bench, "out", return_value=text), \
             patch.object(bench.os, "cpu_count", return_value=4), patch.object(bench, "is_virtual", return_value=True), \
             patch.object(bench.platform, "freedesktop_os_release", return_value={"PRETTY_NAME": "Ubuntu"}, create=True):
            m = bench.machine()
        self.assertEqual((m["cpu"], m["physical_cores"], m["virtual_machine"]), ("Neoverse-N1", 4, True))

    def test_build_ignores_the_machines_own_cargo_settings(self):
        env = {"CARGO_ENCODED_RUSTFLAGS": "-Ctarget-cpu=native", "CARGO_PROFILE_RELEASE_LTO": "fat", "RUSTFLAGS": "-Copt-level=0", "PATH": "/bin"}
        with tempfile.TemporaryDirectory() as folder, patch.dict(bench.os.environ, env, clear=True), patch.object(bench.subprocess, "run") as run, \
             patch.object(bench, "HERE", Path(folder)):
            program = Path(folder) / "target/release/validator-bench"
            program.parent.mkdir(parents=True)
            program.touch()  # an older build
            with self.assertRaises(SystemExit): bench.build("")
            run.side_effect = lambda *a, **k: program.touch()
            self.assertEqual(bench.build("-Ctarget-cpu=x86-64-v2"), program)
        self.assertEqual(run.call_args.kwargs["env"], {"RUSTFLAGS": "-Ctarget-cpu=x86-64-v2", "PATH": "/bin"})

    def test_a_wrong_answer_is_reported_and_a_crash_stops_the_run(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(bench, "HERE", Path(folder)), \
             patch.object(bench, "CASES_SHA256", bench.hashlib.sha256(b"{}").hexdigest()), patch.object(bench.subprocess, "run") as run:
            (Path(folder) / ".src").mkdir()
            cases = Path(folder) / ".src/mldsa_44_verify_test.json"
            cases.write_bytes(b"{}")
            run.return_value.stdout = '{"wrong_answers": 1}'
            self.assertEqual(bench.agreement(Path("agree"), 5, 1)["wrong_answers"], 1)
            run.return_value.stdout = ""
            with self.assertRaises(SystemExit): bench.agreement(Path("agree"), 5, 1)
            cases.write_bytes(b"changed")
            with self.assertRaises(SystemExit): bench.agreement(Path("agree"), 5, 1)


if __name__ == "__main__": unittest.main()
