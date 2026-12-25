"""Check that the Lean proofs say something, not only that they compile.

A theorem can pass with no `sorry` and still be empty, if its conditions are impossible or a
definition is wrong. So every theorem needs an example with concrete values, and each deliberate
mistake below must make Lean fail.
"""

import os
import re
import subprocess
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from verification.check import TOOLCHAIN
from verification.source import extractor

LEAN = Path(__file__).resolve().parents[1] / "verification"
AXIOMS = {"propext", "Classical.choice", "Quot.sound"}

# file, correct code, mistake
PLANTED = [
    ("Scores", "| .full => 20", "| .full => 25"),
    ("Scores", "| .partialMatch => 10", "| .partialMatch => 20"),
    ("Scores", "fixtures >= 4)", "fixtures >= 1)"),
    ("Scores", "results.count .exact == passed &&", ""),
    ("Scores", "if unreadable == fixtures then .failed", "if unreadable == 0 then .failed"),
    ("Scores", "source * 7 / 10", "source * 8 / 10"),
    ("Scores", ".passed then 30 else 0", ".passed then 20 else 0"),
    ("Scores", ".failed || library then min 40", ".failed then min 40"),
    ("Scores", "then min 40", "then min 50"),
    ("Scores", "fixtures ≥ 4 && passed == 0", "fixtures ≥ 3 && passed == 0"),
    ("Scores", "if noReader then 70", "if noReader then 100"),
    ("Scores", "else if n ≥ 80", "else if n ≥ 79"),
    ("Scores", "else if n ≥ 50", "else if n ≥ 51"),
    ("Scores", "else if n ≥ 25", "else if n > 25"),
    ("Scores", "if n = 0 then .unobserved", "if n ≤ 1 then .unobserved"),
    ("Scores", "if f.reject then absent", "if f.reject && !f.safeAta then absent"),
    ("Scores", "else if f.safeAta then partialMatch", "else if f.safeAta then full"),
    ("Scores", "(if f.sizeSupport then partialMatch else absent)", "partialMatch"),
    ("Scores", "f.v1Only || f.partialSelector", "f.partialSelector"),
    ("Scores", "f.partialSelector || f.newerCap", "f.partialSelector"),
    ("Scores", "else if f.fixedSignature then absent", "else if false then absent"),
    ("Scores", "f.directBudget <= 2", "f.directBudget <= 3"),
    ("Scores", "f.header || f.directBudget == 0", "f.directBudget == 0"),
    ("Scores", "f.legacySdk || f.jsManifest) then absent", "f.jsManifest) then absent"),
    ("Scores", "if scopes.any strong", "if scopes.all strong"),
    ("Scores", "best ss (fun s => s.contains .price && s.contains .limit)", "best ss (fun s => s.contains .limit)"),
    ("Scores", "s.contains .retry && s.contains .send", "s.contains .retry"),
    ("Scores", "results.count .unreadable == unreadable &&", ""),
    ("Scores", "results.length == fixtures &&", ""),
    ("Scores", "else if !f.unsafeAta then full", "else if !f.unsafeAta || f.validator then full"),
    ("Scores", "(fun s => s.contains .expiry || retrying s)", "(fun s => s.contains .expiry)"),
    ("Scores", "(fun s => s.contains .estimate),", "(fun s => s.contains .estimate || s.contains .adjusted_limit),"),
    ("Scores", "f.v1Only || f.partialSelector", "f.v1Only"),
    ("Scores", "if f.pqSource || f.pqDependency || !f.legacyCrypto", "if f.pqDependency || !f.legacyCrypto"),
    ("Scores", "if f.pqSource || f.pqDependency || !f.legacyCrypto", "if f.pqSource || !f.legacyCrypto"),
    ("Scores", "f.validator || f.abstractSigner", "f.abstractSigner"),
    ("Scores", "f.validator || (f.directBudget", "(f.directBudget"),
    ("Scores", "f.directBudget == f.optionalBudget && ", ""),
    ("Scores", "f.legacySdk || f.jsManifest) then absent", "f.legacySdk) then absent"),
    ("Scores", "(f.modernSdk && f.sdkImported) || f.pqDependency || f.pqSource", "(f.modernSdk && f.sdkImported) || f.pqSource"),
    ("Scores", "(f.modernSdk && f.sdkImported) || f.pqDependency || f.pqSource", "(f.modernSdk && f.sdkImported) || f.pqDependency"),
    ("Scores", "else if (f.modernSdk && f.sdkImported)", "else if f.modernSdk"),
    ("Scores", "else if (f.modernSdk && f.sdkImported)", "else if f.sdkImported"),
    ("Scores", "!(f.modernSdk && f.sdkImported) &&", "!f.modernSdk &&"),
    ("Source", "bytes ≤ 512000 &&", "bytes ≤ 512001 &&"),
    ("Source", 'part.startsWith "." || [', "["),
    ("Source", '".test.", ', ""),
    ("Source", '"node_modules", ', ""),
    ("Source", ' && !n.startsWith "test_"', ""),
    ("Source", '".cjs", ".rs", ".go", ".c", ".h"', '".cjs"'),
    ("Source", '![".test.", ".spec.", ', '![".test.", '),
    ("Source", "!(con && [", "!(false && ["),
    ("Source", '["gen", "generated", ', '["gen", '),
    ("Source", '"rpc/src", ', ""),
    ("Source", "(if stop > i then 32 else c)", "c"),
    ("Source", "if i < stop then", "if false then"),
    ("PQ", "].contains s\n\ndef pqName", "].contains (s ++ \".\")\n\ndef pqName"),
    ("PQ", '"PostQuantum", "pq_tx"].contains s ||', '"PostQuantum", "pq_tx"].contains s || true ||'),
    ("PQ", 'method == "setComputeUnitLimit"', "false"),
    ("PQ", 'method == "set_compute_unit_price"', "false"),
    ("PQ", '| "Some" :: "(" :: _ => true', "=> true"),
    ("PQ", "direct := min 5 (direct + 1)", "direct := min 5 direct"),
    ("PQ", "| _ :: xs => budgetCall xs", "| _ :: _ => true"),
]


def compile_text(name, text, strict=True):
    """Compile one file against the built scanner modules and return Lean's exit code and log."""
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / f"{name}.lean"
        path.write_text(text)
        result = subprocess.run(
            ["lean", "+" + TOOLCHAIN, f"-DwarningAsError={str(strict).lower()}", str(path)],
            env=dict(os.environ, LEAN_PATH=str(extractor().parent)),
            capture_output=True,
            text=True,
            timeout=120,
        )
    return result.returncode, result.stdout + result.stderr


class LeanProofTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        extractor()  # build once, before the threads need it
        cls.text = {p.stem: p.read_text() for p in LEAN.glob("*.lean")}

    def test_misspelled_names_are_errors(self):
        for name, text in self.text.items():
            self.assertIn("set_option autoImplicit false", text, name)

    def test_every_theorem_has_an_example_and_only_standard_axioms(self):
        for name in ("Scores", "Source"):
            text = self.text[name]
            theorems = re.findall(r"^theorem (\w+)", text, re.M)
            self.assertTrue(theorems)
            # Each example, up to the next blank line, comment or command.
            examples = re.findall(r"^example\b.*?(?=^(?:\S|\s*$))", text, re.M | re.S)
            for theorem in theorems:
                self.assertTrue(
                    any(re.search(rf"\b{theorem}\b", e) for e in examples), f"{theorem} has no example"
                )
            space = "Source." if name == "Source" else ""
            code, log = compile_text(
                name, text + "\n" + "\n".join(f"#print axioms {space}{t}" for t in theorems)
            )
            self.assertEqual(code, 0, log)
            reports = re.findall(r"depends on axioms: \[([^\]]*)\]", log)
            clean = log.count("does not depend on any axioms")
            self.assertEqual(len(reports) + clean, len(theorems), log)
            for report in reports:
                self.assertLessEqual({a.strip() for a in report.split(",")}, AXIOMS)

    def test_lean_rejects_every_planted_mistake(self):
        def attempt(case):
            name, correct, mistake = case
            self.assertEqual(self.text[name].count(correct), 1, case)
            # Warnings don't count, so an unused name can't stand in for a broken proof.
            return compile_text(name, self.text[name].replace(correct, mistake), strict=False)

        with ThreadPoolExecutor(4) as pool:
            for case, (code, log) in zip(PLANTED, pool.map(attempt, PLANTED)):
                with self.subTest(case):
                    self.assertNotEqual(code, 0, "Lean accepted this mistake")
                    # The mistake has to break a proof or an example, not the syntax.
                    self.assertNotRegex(log, r"(?i)unexpected token|unknown (identifier|constant)")


if __name__ == "__main__":
    unittest.main()
