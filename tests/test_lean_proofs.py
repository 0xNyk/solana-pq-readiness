"""Check that the Lean proofs say something, not only that they compile.

A theorem can pass with no `sorry` and still be empty, if its conditions are impossible or a
definition is wrong. So every theorem needs an example with concrete values, and each deliberate
mistake below must make Lean fail.
"""

import atexit
import json
import os
import re
import subprocess
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path

from verification.check import TOOLCHAIN

LEAN = Path(__file__).resolve().parents[1] / "verification"
AXIOMS = {"propext", "Classical.choice", "Quot.sound"}
SYNTAX_ERROR = re.compile(r"(?i)unexpected token|unknown (identifier|constant)")
BATCH_ANOMALY = re.compile(r"(?i)unexpected|expected|unterminated|unknown (identifier|constant)")
DECL_START = re.compile(
    r"^(?:(?:private|protected|noncomputable|partial|unsafe|local|scoped)\s+)*"
    r"(?P<kind>import|set_option|namespace|end|open|section|inductive|structure|class|"
    r"def|abbrev|theorem|lemma|example|instance|attribute|mutual|macro|syntax|notation|"
    r"infix|prefix|postfix|#guard|#print|#check|#eval)\b"
    r"(?:\s+(?P<name>[A-Za-z_][A-Za-z0-9_'.]*))?"
)
IDENT = re.compile(r"[A-Za-z_][A-Za-z0-9_']*")
UNSLICEABLE_KINDS = frozenset(
    {"instance", "attribute", "mutual", "macro", "syntax", "notation", "infix", "prefix", "postfix"}
)
NAMED_KINDS = frozenset(
    {"inductive", "structure", "class", "def", "abbrev", "theorem", "lemma", "namespace", "end", "open"}
)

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


DEPS = {
    "Dependencies": (),
    "Scopes": (),
    "Scores": (),
    "PQ": ("Scopes",),
    "Source": ("Dependencies", "Scopes", "PQ"),
}


@lru_cache(maxsize=1)
def _lean_command():
    """Resolve the toolchain's lean binary once so repeated runs skip elan's wrapper."""
    result = subprocess.run(
        ["lean", "+" + TOOLCHAIN, "--print-prefix"],
        capture_output=True,
        text=True,
        timeout=30,
    )
    if result.returncode == 0:
        binary = Path(result.stdout.strip()) / "bin" / "lean"
        if binary.is_file():
            return [str(binary)]
    return ["lean", "+" + TOOLCHAIN]


@lru_cache(maxsize=1)
def _lean_texts():
    return {p.stem: p.read_text() for p in LEAN.glob("*.lean")}


def _axiom_commands(name, text):
    theorems = re.findall(r"^theorem (\w+)", text, re.M)
    if not theorems:
        return ""
    space = f"{name}." if name == "Source" else ""
    return "\n" + "\n".join(f"#print axioms {space}{t}" for t in theorems) + "\n"


class _LeanModules:
    """Build only the `.olean` dependencies needed by proof tests, cached for this process."""

    def __init__(self):
        self._dir = tempfile.TemporaryDirectory(prefix="lean-proofs-")
        atexit.register(self._dir.cleanup)
        self.path = Path(self._dir.name)
        self.env = dict(os.environ, LEAN_PATH=str(self.path))
        self._lock = threading.Lock()
        self._done = {}

    def _compile_one(self, name):
        with self._lock:
            if name in self._done:
                return self._done[name]
        text = _lean_texts()[name]
        extra = _axiom_commands(name, text) if name in ("Scores", "Source") else ""
        src = self.path / f"{name}.lean"
        src.write_text(text + extra)
        result = subprocess.run(
            [
                *_lean_command(),
                "-DwarningAsError=true",
                "-o",
                str(self.path / f"{name}.olean"),
                str(src),
            ],
            cwd=self.path,
            env=self.env,
            capture_output=True,
            text=True,
            timeout=120,
        )
        outcome = (result.returncode, result.stdout + result.stderr)
        with self._lock:
            self._done[name] = outcome
        return outcome

    def ensure(self, targets, max_workers=4):
        """Build `targets` and their transitive dependencies in topological waves."""
        needed = set()

        def collect(name):
            if name in needed:
                return
            for dep in DEPS.get(name, ()):
                collect(dep)
            needed.add(name)

        for target in targets:
            collect(target)

        with self._lock:
            pending = {m for m in needed if m not in self._done}

        while pending:
            ready = sorted(
                m for m in pending if all(dep not in pending for dep in DEPS.get(m, ()))
            )
            if len(ready) == 1:
                self._compile_one(ready[0])
            else:
                with ThreadPoolExecutor(max_workers=min(len(ready), max_workers)) as pool:
                    list(pool.map(self._compile_one, ready))
            for m in ready:
                code, log = self._done[m]
                if code != 0 and m not in targets:
                    raise RuntimeError(f"Failed to build Lean dependency {m}:\n{log}")
                pending.remove(m)

        return {target: self._done[target] for target in targets}


@lru_cache(maxsize=1)
def _modules():
    return _LeanModules()


def compile_text(name, text, strict=True):
    """Compile one file against the built scanner modules and return Lean's exit code and log."""
    modules = _modules()
    deps = DEPS.get(name, ())
    if deps:
        built = modules.ensure(deps)
        for dep in deps:
            code, log = built[dep]
            if code != 0:
                return code, log
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / f"{name}.lean"
        path.write_text(text)
        result = subprocess.run(
            [*_lean_command(), f"-DwarningAsError={str(strict).lower()}", str(path)],
            env=modules.env,
            capture_output=True,
            text=True,
            timeout=120,
        )
    return result.returncode, result.stdout + result.stderr


def _parse_commands(text):
    """Split a Lean file into top-level command chunks without cutting inside comments or strings."""
    lines = text.splitlines(keepends=True)
    cmd_starts = []
    block_comment = 0
    in_string = False

    for line_idx, line in enumerate(lines):
        if block_comment == 0 and not in_string:
            if line and not line[0].isspace() and not line.startswith("--") and DECL_START.match(line):
                cmd_starts.append(line_idx)
        i = 0
        n = len(line)
        while i < n:
            ch = line[i]
            if in_string:
                if ch == "\\":
                    i += 2
                    continue
                if ch == '"':
                    in_string = False
                i += 1
                continue
            if block_comment > 0:
                if line.startswith("/-", i):
                    block_comment += 1
                    i += 2
                elif line.startswith("-/", i):
                    block_comment -= 1
                    i += 2
                else:
                    i += 1
                continue
            if line.startswith("--", i):
                break
            if line.startswith("/-", i):
                block_comment += 1
                i += 2
                continue
            if ch == '"':
                in_string = True
                i += 1
                continue
            if ch == "'":
                if i + 2 < n and line[i + 1] == "\\" and i + 3 < n and line[i + 3] == "'":
                    i += 4
                    continue
                if i + 2 < n and line[i + 1] != "'" and line[i + 2] == "'":
                    i += 3
                    continue
            i += 1

    offsets = []
    pos = 0
    for line in lines:
        offsets.append(pos)
        pos += len(line)
    offsets.append(pos)

    if not cmd_starts:
        return [
            {"idx": 0, "start": 0, "end": len(text), "text": text, "kind": "raw", "name": None, "private": False}
        ]

    commands = []
    for idx, start_line in enumerate(cmd_starts):
        chunk_start = 0 if idx == 0 else start_line
        chunk_end = cmd_starts[idx + 1] if idx + 1 < len(cmd_starts) else len(lines)
        match = DECL_START.match(lines[start_line])
        kind = match.group("kind") if match else "raw"
        name = match.group("name") if match and kind in NAMED_KINDS else None
        commands.append(
            {
                "idx": idx,
                "start": offsets[chunk_start],
                "end": offsets[chunk_end],
                "text": "".join(lines[chunk_start:chunk_end]),
                "kind": kind,
                "name": name,
                "private": bool(re.match(r"^private\s+", lines[start_line])),
            }
        )
    return commands


def _split_imports(commands):
    imports = "".join(c["text"] for c in commands if c["kind"] == "import")
    body = "".join(c["text"] for c in commands if c["kind"] != "import")
    return imports, body


def _build_case_block(text, commands, correct, mistake, case_id):
    """Build an isolated `namespace __Case_<id>` block for one planted mistake.

    When the mistake only edits plain value definitions (`def`/`abbrev`) in a file without
    global syntax/instance commands, emit only the mutated definition(s) plus every later
    command that transitively mentions them. Unchanged prior declarations come from the
    clean module; every theorem, example, and `#guard` that can observe the change is checked.
    """
    pos = text.index(correct)
    end_pos = pos + len(correct)
    mutated_indices = [c["idx"] for c in commands if c["end"] > pos and c["start"] < end_pos]
    first_idx, last_idx = mutated_indices[0], mutated_indices[-1]
    mutated_cmds = commands[first_idx : last_idx + 1]

    can_slice = (
        all(c["kind"] in ("def", "abbrev") and "@[" not in c["text"] for c in mutated_cmds)
        and all(c["kind"] not in UNSLICEABLE_KINDS for c in commands)
    )
    if not can_slice:
        mutated_full = text.replace(correct, mistake)
        _, body = _split_imports(_parse_commands(mutated_full))
        return f"namespace __Case_{case_id}\n{body}\nend __Case_{case_id}\n"

    ns_stack = []
    prefix_ctx = []
    for c in commands[:first_idx]:
        if c["kind"] in ("set_option", "open"):
            prefix_ctx.append(c["text"])
        elif c["kind"] == "namespace":
            ns_stack.append(c["name"])
        elif c["kind"] == "end" and ns_stack and ns_stack[-1] == c["name"]:
            ns_stack.pop()

    span_start = commands[first_idx]["start"]
    span_end = commands[last_idx]["end"]
    span_text = text[span_start:span_end]
    rel_pos = pos - span_start
    mutated_span = span_text[:rel_pos] + mistake + span_text[rel_pos + len(correct) :]

    affected = {c["name"].split(".")[-1] for c in mutated_cmds if c["name"]}
    selected = []
    cur_ns = list(ns_stack)
    for c in commands[last_idx + 1 :]:
        if c["kind"] == "namespace":
            cur_ns.append(c["name"])
            continue
        if c["kind"] == "end":
            if cur_ns and cur_ns[-1] == c["name"]:
                cur_ns.pop()
            continue
        if c["kind"] == "import":
            continue
        if set(IDENT.findall(c["text"])) & affected:
            selected.append((list(cur_ns), c["text"]))
            if c["name"]:
                affected.add(c["name"].split(".")[-1])

    out = [f"namespace __Case_{case_id}\n", *prefix_ctx]
    emitted_ns = []

    def transition_ns(target):
        while emitted_ns and (
            len(emitted_ns) > len(target) or emitted_ns != target[: len(emitted_ns)]
        ):
            out.append(f"end {emitted_ns.pop()}\n")
        while len(emitted_ns) < len(target):
            ns = target[len(emitted_ns)]
            emitted_ns.append(ns)
            out.append(f"namespace {ns}\nopen _root_.{'.'.join(emitted_ns)}\n")

    transition_ns(ns_stack)
    out.append(mutated_span if mutated_span.endswith("\n") else mutated_span + "\n")
    for target_ns, ctext in selected:
        transition_ns(target_ns)
        out.append(ctext if ctext.endswith("\n") else ctext + "\n")
    transition_ns([])
    out.append(f"end __Case_{case_id}\n")
    return "".join(out)


def _run_planted_batch(name, text, commands, has_private, indexed_cases):
    """Run all planted cases for one module in a single Lean process, falling back on any anomaly."""
    modules = _modules()
    imports, clean_body = _split_imports(commands)
    parts = [imports, "\n"]
    # Modules with `private` helpers inline their clean body once so sliced namespaces stay in
    # the same Lean module; public-only modules import their already-compiled `.olean`.
    if has_private:
        parts.append(clean_body if clean_body.endswith("\n") else clean_body + "\n")
    else:
        parts.append(f"import {name}\n")

    cur_line = "".join(parts).count("\n") + 1
    ranges = []
    for idx, (_, correct, mistake) in indexed_cases:
        block = _build_case_block(text, commands, correct, mistake, idx)
        start = cur_line
        end = cur_line + block.count("\n") - 1
        ranges.append((idx, start, end))
        parts.append(block)
        cur_line = end + 1

    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / f"Batch_{name}.lean"
        path.write_text("".join(parts))
        result = subprocess.run(
            [*_lean_command(), "--json", "-DwarningAsError=false", str(path)],
            env=modules.env,
            capture_output=True,
            text=True,
            timeout=120,
        )

    per_case = {idx: [] for idx, _ in indexed_cases}
    unassigned = []
    non_json = []
    for line in (result.stdout + "\n" + result.stderr).splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        try:
            msg = json.loads(stripped)
        except json.JSONDecodeError:
            non_json.append(stripped)
            continue
        if msg.get("severity") != "error":
            continue
        line_no = (msg.get("pos") or {}).get("line", -1)
        for idx, start, end in ranges:
            if start <= line_no <= end:
                per_case[idx].append(msg.get("data", ""))
                break
        else:
            unassigned.append(msg)

    # If any case was accepted, hit a parser/syntax error, or emitted errors outside its block,
    # re-run this module's cases standalone so every failure gets exact full-file diagnostics.
    anomaly = bool(unassigned or non_json) or any(
        not errs or any(BATCH_ANOMALY.search(e) for e in errs) for errs in per_case.values()
    )
    if anomaly:
        def retry(item):
            idx, (_, correct, mistake) = item
            return idx, compile_text(name, text.replace(correct, mistake), strict=False)

        with ThreadPoolExecutor(max_workers=min(len(indexed_cases), 4)) as pool:
            return dict(pool.map(retry, indexed_cases))
    return {idx: (1, "\n".join(errs)) for idx, errs in per_case.items()}


class LeanProofTests(unittest.TestCase):
    def test_misspelled_names_are_errors(self):
        for name, text in _lean_texts().items():
            self.assertIn("set_option autoImplicit false", text, name)

    def test_every_theorem_has_an_example_and_only_standard_axioms(self):
        texts = _lean_texts()
        theorems_by_name = {}
        for name in ("Scores", "Source"):
            text = texts[name]
            theorems = re.findall(r"^theorem (\w+)", text, re.M)
            self.assertTrue(theorems)
            # Each example, up to the next blank line, comment or command.
            examples = re.findall(r"^example\b.*?(?=^(?:\S|\s*$))", text, re.M | re.S)
            for theorem in theorems:
                self.assertTrue(
                    any(re.search(rf"\b{theorem}\b", e) for e in examples), f"{theorem} has no example"
                )
            theorems_by_name[name] = theorems

        results = _modules().ensure(("Scores", "Source"))
        for name in ("Scores", "Source"):
            code, log = results[name]
            self.assertEqual(code, 0, log)
            reports = re.findall(r"depends on axioms: \[([^\]]*)\]", log)
            clean = log.count("does not depend on any axioms")
            self.assertEqual(len(reports) + clean, len(theorems_by_name[name]), log)
            for report in reports:
                self.assertLessEqual({a.strip() for a in report.split(",")}, AXIOMS)

    def test_lean_rejects_every_planted_mistake(self):
        texts = _lean_texts()
        grouped = {}
        for idx, case in enumerate(PLANTED):
            name, correct, _ = case
            self.assertEqual(texts[name].count(correct), 1, case)
            grouped.setdefault(name, []).append((idx, case))

        parsed = {name: _parse_commands(texts[name]) for name in grouped}
        has_private = {name: any(c["private"] for c in cmds) for name, cmds in parsed.items()}
        needed = []
        for name in grouped:
            if has_private[name]:
                needed.extend(DEPS.get(name, ()))
            else:
                needed.append(name)
        if needed:
            built = _modules().ensure(tuple(dict.fromkeys(needed)))
            for mod, (code, log) in built.items():
                self.assertEqual(code, 0, f"Failed to build Lean module {mod}:\n{log}")

        outcomes = {}
        with ThreadPoolExecutor(max_workers=min(len(grouped), 4)) as pool:
            futures = [
                pool.submit(_run_planted_batch, name, texts[name], parsed[name], has_private[name], cases)
                for name, cases in grouped.items()
            ]
            for future in futures:
                outcomes.update(future.result())

        for idx, case in enumerate(PLANTED):
            code, log = outcomes[idx]
            with self.subTest(case):
                # Warnings don't count, so an unused name can't stand in for a broken proof.
                self.assertNotEqual(code, 0, "Lean accepted this mistake")
                # The mistake has to break a proof or an example, not the syntax.
                self.assertNotRegex(log, SYNTAX_ERROR)


if __name__ == "__main__":
    unittest.main()
