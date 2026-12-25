#!/usr/bin/env python3
"""Run every test under tests/ in parallel worker processes.

This finds the same tests as `python3 -m unittest discover -s tests`. Each unit of work runs in
its own forked process: a whole class if it or its module has shared setup, otherwise one test.
The Lean extractor is built once, before forking. Needs a system with fork (Linux or macOS).
"""

import argparse
import multiprocessing
import os
import pickle
import signal
import sys
import tempfile
import time
import traceback
import unittest
import warnings
from collections import Counter
from multiprocessing.connection import wait
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Parts of the ids of slow tests, slowest first. They start first so they don't finish last.
SLOW = (
    "test_lean_rejects_every_planted_mistake",
    "test_constellation_check_preserves_ordered_dynamic_compute_evidence",
    "test_hostile_source_does_not_stall_the_scan",
)


def flatten(suite):
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            yield from flatten(item)
        else:
            yield item


def unit_key(test, index):
    cls = type(test)
    module = sys.modules[cls.__module__]
    if hasattr(module, "setUpModule") or hasattr(module, "tearDownModule"):
        return ("module", cls.__module__)
    for name in ("setUpClass", "tearDownClass"):
        method = getattr(cls, name)
        base = getattr(unittest.TestCase, name)
        if getattr(method, "__func__", method) is not getattr(base, "__func__", base):
            return ("class", cls)
    return ("test", index)


def make_units(tests):
    units = {}
    for index, test in enumerate(tests):
        units.setdefault(unit_key(test, index), []).append(test)

    def rank(unit):
        return min((i for i, part in enumerate(SLOW) for test in unit if part in test.id()), default=len(SLOW))

    return sorted(units.values(), key=rank)


class Result(unittest.TestResult):
    def __init__(self):
        super().__init__()
        self.ran = []
        self.skipped_holders = set()

    def startTest(self, test):
        super().startTest(test)
        self.ran.append(test.id())

    def addSkip(self, test, reason):
        super().addSkip(test, reason)
        if not isinstance(test, unittest.TestCase):
            self.skipped_holders.add(test.id())


def fixture_skipped(test, skipped_holders):
    if not skipped_holders:
        return False
    cls = type(test)
    return (
        f"setUpModule ({cls.__module__})" in skipped_holders
        or f"setUpClass ({unittest.util.strclass(cls)})" in skipped_holders
    )


def work(unit, log, outcome):
    """Run one unit in a forked child and save what happened."""
    os.setpgid(0, 0)  # so that a timeout also stops any program the test started
    with open(log, "wb") as output:
        os.dup2(output.fileno(), 1)
        os.dup2(output.fileno(), 2)
    result = Result()
    unittest.TestSuite(unit).run(result)
    sys.stdout.flush()
    sys.stderr.flush()
    seen = set(result.ran)
    accounted = list(result.ran) + [
        test.id()
        for test in unit
        if test.id() not in seen and fixture_skipped(test, result.skipped_holders)
    ]
    data = {
        "ran": accounted,
        "skipped": len(result.skipped),
        "expected_failures": len(result.expectedFailures),
        "problems": [
            (kind, test.id(), trace)
            for kind, found in (("ERROR", result.errors), ("FAIL", result.failures))
            for test, trace in found
        ] + [("UNEXPECTED SUCCESS", test.id(), "") for test in result.unexpectedSuccesses],
    }
    Path(outcome).write_bytes(pickle.dumps(data))


def kill(process):
    try:
        os.killpg(process.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        process.kill()
    process.join()


def run(units, workers, timeout, folder):
    """Run the units and return the ids that ran, the counts and the problems."""
    context = multiprocessing.get_context("fork")
    waiting = list(enumerate(units))
    running = {}
    ran, skipped, expected_failures, problems = [], 0, 0, []
    previous_term = signal.getsignal(signal.SIGTERM)

    def handle_term(signum, _frame):
        raise SystemExit(128 + signum)

    signal.signal(signal.SIGTERM, handle_term)
    try:
        while waiting or running:
            while waiting and len(running) < workers:
                number, unit = waiting.pop(0)
                log, outcome = folder / f"{number}.log", folder / f"{number}.result"
                process = context.Process(target=work, args=(unit, log, outcome))
                sys.stdout.flush()
                sys.stderr.flush()
                process.start()
                running[process.sentinel] = (process, unit, log, outcome, time.monotonic() + timeout)

            next_deadline = min(job[4] for job in running.values())
            ended = wait(list(running), max(0, next_deadline - time.monotonic()))
            now = time.monotonic()
            for sentinel, (process, unit, log, outcome, deadline) in list(running.items()):
                if sentinel not in ended and now < deadline:
                    continue
                del running[sentinel]
                names = ", ".join(test.id() for test in unit)
                found = []
                if sentinel not in ended:
                    kill(process)
                    found = [("HUNG", names, f"Stopped after {timeout:g} seconds.\n")]
                else:
                    process.join()
                    if process.exitcode == 0 and outcome.exists():
                        data = pickle.loads(outcome.read_bytes())
                        ran += data["ran"]
                        skipped += data["skipped"]
                        expected_failures += data["expected_failures"]
                        found = data["problems"]
                    else:
                        found = [("CRASHED", names, f"The worker exited with code {process.exitcode}.\n")]
                if found:
                    output = log.read_text(errors="replace") if log.exists() else ""
                    for kind, name, trace in found:
                        print(f"{'=' * 70}\n{kind}: {name}\n{'-' * 70}\n{trace}")
                    if output:
                        print(f"Output of that worker:\n{output}")
                    sys.stdout.flush()
                problems += found
    finally:
        signal.signal(signal.SIGTERM, previous_term)
        for job in running.values():
            kill(job[0])
    return ran, skipped, expected_failures, problems


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--workers", type=int, default=os.cpu_count() or 1)
    parser.add_argument("--timeout", type=float, default=300, help="seconds allowed for one unit")
    parser.add_argument("-v", "--verbose", action="store_true", help="list the id of every test that ran")
    args = parser.parse_args()
    if args.workers < 1 or args.timeout <= 0:
        parser.error("--workers and --timeout must be positive")
    started = time.monotonic()

    # The warning filter set here ends with this block, as it does in unittest.
    with warnings.catch_warnings():
        return run_all(args, started)


def run_all(args, started):
    # Import and warn as `python3 -m unittest` does when run from the repository root.
    os.chdir(ROOT)
    root = str(ROOT)
    if sys.path and sys.path[0] == str(Path(__file__).resolve().parent):
        sys.path[0] = root
    elif root not in sys.path:
        sys.path.insert(0, root)
    if not sys.warnoptions:
        warnings.simplefilter("default")
    tests = list(flatten(unittest.defaultTestLoader.discover("tests")))
    if not tests:
        print("No tests found.")
        return 1

    try:
        from verification.source import extractor

        extractor()  # build once; forked workers inherit it
    except Exception:
        traceback.print_exc()
        print("FAILED (the Lean extractor did not build)")
        return 1

    with tempfile.TemporaryDirectory(prefix="run-tests-") as folder:
        ran, skipped, expected_failures, problems = run(make_units(tests), args.workers, args.timeout, Path(folder))

    if args.verbose:
        print("\n".join(sorted(ran)))
    expected, actual = Counter(test.id() for test in tests), Counter(ran)
    for label, difference in (("did not run", expected - actual), ("ran unexpectedly", actual - expected)):
        for name in sorted(difference.elements()):
            print(f"{label}: {name}")

    print(f"{'-' * 70}\nRan {len(ran)} of {len(tests)} tests in {time.monotonic() - started:.3f}s")
    counts = Counter(kind for kind, _, _ in problems)
    if skipped:
        counts["skipped"] = skipped
    if expected_failures:
        counts["expected failures"] = expected_failures
    detail = ", ".join(f"{kind.lower()}={count}" for kind, count in counts.items())
    failed = bool(problems) or expected != actual
    print(("FAILED" if failed else "OK") + (f" ({detail})" if detail else ""))
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
