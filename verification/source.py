"""Cross-check live checkout extraction before discarding scanner worktrees."""

import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from functools import lru_cache

from verification.check import TOOLCHAIN

HERE = Path(__file__).resolve().parent


@lru_cache(maxsize=1)
def _build():
    # Build only the verifier in a private directory, never in the scanned repo.
    directory = tempfile.TemporaryDirectory(prefix="lean-extractor-")
    work = Path(directory.name)
    env = dict(os.environ, LEAN_PATH=str(work))
    modules = ("Dependencies", "Scopes", "PQ", "Source")
    for module in modules:
        shutil.copyfile(HERE / f"{module}.lean", work / f"{module}.lean")
        subprocess.run(
            [
                "lean",
                "+" + TOOLCHAIN,
                "-DwarningAsError=true",
                "-o",
                module + ".olean",
                "-c",
                module + ".c",
                module + ".lean",
            ],
            cwd=work,
            env=env,
            timeout=180,
            check=True,
        )
    subprocess.run(
        [
            "elan",
            "run",
            TOOLCHAIN,
            "leanc",
            "-O2",
            *(m + ".c" for m in modules),
            "-o",
            "extract",
        ],
        cwd=work,
        timeout=180,
        check=True,
    )
    return directory


def extractor():
    return Path(_build().name) / "extract"


def _run_extractor(*args, **kwargs):
    # A verifier error must never enter the missing-Git-repository fallback.
    try:
        subprocess.run(*args, check=True, timeout=300, **kwargs)
    except subprocess.SubprocessError as error:
        raise RuntimeError("Lean source verification failed") from error


def _manifest_paths(root, skipped):
    for folder, dirs, names in os.walk(root):
        dirs[:] = [
            d for d in dirs if not d.startswith(".") and d.lower() not in skipped
        ]
        for name in {"Cargo.toml", "package.json"}.intersection(names):
            path = Path(folder) / name
            if not path.is_symlink():
                yield path.relative_to(root).as_posix()


def verify_sources(binary, root, index, row):
    import audit
    import constellation

    con = index == "constellation"
    files = dict(
        constellation.source_files(root) if con else audit.walk_source_files(root)
    )
    if not files or len(files) != row["files_scanned"]:
        raise ValueError(f"{row['repo']}: source count differs")
    inputs = row["scanner_inputs"]
    manifests = {}
    digests = {}
    scopes = []
    with tempfile.TemporaryFile() as output, tempfile.TemporaryFile() as requests:
        _run_extractor([binary, index, root], stdout=output)
        output.seek(0)
        for header in output:
            rel, value = json.loads(header)
            if isinstance(value, list):
                manifests[rel] = value
                digests[rel] = hashlib.sha256((root / rel).read_bytes()).hexdigest()
                continue
            if rel not in files:
                raise ValueError(f"{row['repo']}: unexpected source {rel}")
            raw = files.pop(rel).read_bytes()
            digests[rel] = hashlib.sha256(raw).hexdigest()
            text = raw.decode().replace("\r\n", "\n").replace("\r", "\n")
            rust = rel.lower().endswith(".rs")
            masked = output.read(value)
            if masked != audit.mask_non_code(text, rust=rust).encode():
                raise ValueError(f"{row['repo']}: mask differs in {rel}")
            code = masked.decode()
            if con and constellation.RPC_METHOD.search(text):
                code = constellation.mask_source(text, rust=rust)
            if rust:
                code = audit.mask_rust_test_blocks(code)
            go = rel.lower().endswith(".go")
            csharp = rel.lower().endswith(".cs")
            if con and go:
                code = audit.go_calls(code)
            elif con and csharp:
                code = audit.csharp_calls(code)
            if not con:
                code = audit.prepare_code(row["repo"], rel, code)
            requests.write(
                (json.dumps([rust, code], ensure_ascii=False) + "\n").encode()
            )
            if con:
                scopes.append(
                    (rel, sorted(sorted(s) for s in constellation.signals(text, rust, go, csharp)))
                )
        if files:
            raise ValueError(f"{row['repo']}: Lean omitted {next(iter(files))}")
        if not con and set(manifests) != set(_manifest_paths(root, audit.SKIP_DIRS)):
            raise ValueError(f"{row['repo']}: manifest selection differs")
        requests.seek(0)
        output.seek(0)
        output.truncate()
        _run_extractor(
            [binary, "scopes" if con else "pq"],
            stdin=requests,
            stdout=output,
        )
        output.seek(0)
        if con:
            combined = set()
            for (rel, expected), line in zip(scopes, output, strict=True):
                found = sorted(sorted(s) for s in json.loads(line))
                if expected != found:
                    raise ValueError(
                        f"{row['repo']} {rel}: Python {expected}, Lean {found}"
                    )
                combined.update(tuple(s) for s in found)
            if inputs != [list(s) for s in sorted(combined)]:
                raise ValueError(f"{row['repo']}: scope aggregation differs")
        else:
            summaries = [json.loads(line) for line in output]
            if len(summaries) != row["files_scanned"]:
                raise ValueError(f"{row['repo']}: incomplete PQ extraction")
            derived = {
                "abstractSigner": any(v[0] for v in summaries),
                "pqSource": any(v[1][0] for v in summaries),
                "directBudget": min(5, sum(v[1][1][0] for v in summaries)),
                "optionalBudget": min(5, sum(v[1][1][1] for v in summaries)),
                "jsManifest": any(Path(p).name == "package.json" for p in manifests),
                "legacySdk": any(v[0] for v in manifests.values()),
                "modernSdk": any(v[1][0] for v in manifests.values()),
                "pqDependency": any(
                    v[1][1] and not audit.signs_other_data(row["repo"], rel) for rel, v in manifests.items()
                ),
            }
            for key, actual in derived.items():
                if inputs[key] != actual:
                    raise ValueError(f"{row['repo']}: source mismatch on {key}")
    for check in row["checks"].values():
        for ev in check["evidence"]:
            rel, n = ev["file"], ev["line"]
            if rel not in digests or n < 1:
                raise ValueError(f"Unknown source location {rel}:{n}")
            line = audit.split_lines((root / rel).read_text(encoding="utf-8"))[n - 1]
            if audit.clean_snippet(line) != ev["snippet"]:
                raise ValueError(f"Source evidence differs at {rel}:{n}")
    payload = json.dumps(digests, sort_keys=True, separators=(",", ":")).encode()
    return {
        "files": len(digests) - len(manifests),
        "manifests": len(manifests),
        "sha256": hashlib.sha256(payload).hexdigest(),
    }
