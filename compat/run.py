#!/usr/bin/env python3
"""Run saved transactions through published Solana SDK releases.

Needs Node, uv, Cargo, Go, .NET 11, Gradle and a C compiler. Versions come from the lockfiles in this folder.
--check compares a fresh run with results.json instead of replacing it.
"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROBES = [
    ("js", ["sh", "-c", "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs && node limits.mjs && node invalid.mjs"]),
    ("wallets", ["sh", "-c", "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs"]),
    ("rust", ["cargo", "run", "--quiet", "--locked"]),
    ("go", ["go", "run", "-mod=readonly", "."]),
    ("providers", ["sh", "-c", "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs"]),
    ("trust", ["cargo", "run", "--quiet", "--locked"]),
    ("yellowstone", ["cargo", "run", "--quiet", "--locked"]),
    ("jvm", ["gradle", "--console=plain", "--quiet", "probe"]),
    ("dotnet", ["sh", "-c", "dotnet restore --locked-mode >&2 && dotnet run --no-restore"]),
    ("c", ["python3", "probe.py"]),
    (".", ["uv", "run", "--no-project", "--with", "solders==0.29.0", "python", "probe.py"]),
]


def run(probe):
    folder, command = probe
    done = subprocess.run(command, cwd=HERE / folder, capture_output=True, text=True)
    if done.returncode: raise SystemExit(f"{folder} probe failed:\n{done.stderr[-2000:]}")
    # Solnet prints account keys while it reads, so skip lines that are not results.
    return [json.loads(line) for line in done.stdout.splitlines() if line.startswith("{")]


def main():
    with ThreadPoolExecutor() as pool: rows = [row for part in pool.map(run, PROBES) for row in part]
    out = {"tests": [r for r in rows if "transaction" in r and "sdk" in r], "dependents": [r for r in rows if "requires" in r],
           "limits": [r for r in rows if "outcome" in r], "wallets": [r for r in rows if "check" in r],
           "invalid": [r for r in rows if "vector" in r],
           "libraries": [r for r in rows if "library" in r], "streams": [r for r in rows if "stream" in r]}
    path = HERE / "results.json"
    if "--check" in sys.argv:
        saved = json.loads(path.read_text())
        if {k: saved.get(k) for k in out} != out: raise SystemExit("results differ from results.json")
        print(f"verified {sum(map(len, out.values()))} results")
        return
    from datetime import datetime, timezone
    path.write_text(json.dumps({"tested_at": datetime.now(timezone.utc).isoformat(timespec="minutes"), **out}, indent=1) + "\n")
    print(f"saved {sum(map(len, out.values()))} results")


if __name__ == "__main__": main()
