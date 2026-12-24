#!/usr/bin/env python3
"""Run saved transactions through published Solana SDK releases.

Needs Node, uv, Cargo, Go, .NET 11, Gradle and a C compiler. Versions come from the lockfiles in this folder.
--check compares a fresh run with results.json instead of replacing it.
"""

import argparse
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROBES = [
    (
        "js",
        [
            "sh",
            "-c",
            "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs && node limits.mjs && node invalid.mjs",
        ],
    ),
    (
        "pay",
        [
            "sh",
            "-c",
            "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs",
        ],
    ),
    (
        "wallets",
        [
            "sh",
            "-c",
            "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs",
        ],
    ),
    ("agave", ["cargo", "run", "--quiet", "--locked"]),
    ("rust", ["cargo", "run", "--quiet", "--locked"]),
    ("go", ["go", "run", "-mod=readonly", "."]),
    (
        "providers",
        [
            "sh",
            "-c",
            "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs",
        ],
    ),
    ("trust", ["cargo", "run", "--quiet", "--locked"]),
    ("yellowstone", ["cargo", "run", "--quiet", "--locked"]),
    ("jvm", ["gradle", "--console=plain", "--quiet", "probe"]),
    (
        "dotnet",
        ["sh", "-c", "dotnet restore --locked-mode >&2 && dotnet run --no-restore"],
    ),
    ("c", ["python3", "probe.py"]),
    # Projects tested through their own reader. See projects.json.
    ("apps", ["sh", "-c", "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs"]),
    ("helius", ["sh", "-c", "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs"]),
    # Functions that take their bytes from a server or a wallet, run against a local stand-in.
    ("callers", ["sh", "-c", "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs"]),
    # Library versions that untested projects depend on. See untested.json.
    ("libraries", ["sh", "-c", "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2 && node probe.mjs"]),
    *((f"crates/{v}", ["cargo", "run", "--quiet", "--locked"]) for v in ("2.2.2", "3.0.2", "3.1.0", "4.1.1", "4.1.2", "4.1.6", "4.3.0", "5.1.0", "6.0.0", "sdk-2.1.21")),
    *((folder, ["go", "run", "-mod=readonly", "."]) for folder in ("ccip", "go-1.23.0", "go-firehose", "blocto")),
    ("views", ["cargo", "run", "--quiet", "--locked"]),
    ("edgenet", ["cargo", "run", "--quiet", "--locked"]),
    ("kora", ["cargo", "run", "--quiet", "--locked"]),
    ("surfpool", ["cargo", "run", "--quiet", "--locked"]),
    ("shredstream", ["cargo", "run", "--quiet", "--locked"]),
    ("carbon", ["cargo", "run", "--quiet", "--locked"]),
    ("chainlink", ["go", "run", "-mod=readonly", "."]),
    ("jet", ["cargo", "run", "--quiet", "--locked"]),
    ("keystone", ["python3", "probe.py"]),
    ("parsers", ["cargo", "run", "--quiet", "--locked"]),
    (
        ".",
        [
            "uv",
            "run",
            "--no-project",
            "--with",
            "solders==0.29.0",
            "python",
            "probe.py",
        ],
    ),
]


def run(probe):
    folder, command = probe
    done = subprocess.run(command, cwd=HERE / folder, capture_output=True, text=True)
    if done.returncode:
        raise SystemExit(f"{folder} probe failed:\n{done.stderr[-2000:]}")
    # Solnet prints account keys while it reads, so skip lines that are not results.
    return [
        json.loads(line) for line in done.stdout.splitlines() if line.startswith("{")
    ]


def check_merchants(rows, wires):
    expected = sorted((w["transaction"], w["format"]) for w in wires)
    actual = sorted((r["transaction"], r["format"]) for r in rows)
    if (
        not expected
        or actual != expected
        or len({(r["merchant"], r["version"]) for r in rows}) != 1
    ):
        raise ValueError("Incomplete or mixed merchant fixture results")


def check_boundaries(rows):
    expected = {
        (size, n)
        for cap in (8192, 12288)
        for size in range(cap - 1, cap + 2)
        for n in ((1, 2, 3) if cap == 12288 else (1, 2))
    }
    builds = {}
    for row in rows:
        key = (row["sdk"], row["version"])
        pair = (row["bytes"], row["signers"])
        cases = builds.setdefault(key, set())
        if (
            any(type(n) is not int for n in pair)
            or pair in cases
            or row["boundary"]
            not in {
                "read",
                "wrong format",
                "check",
                "write",
                "changed",
                "exact",
            }
        ):
            raise ValueError(f"Invalid boundary outcome for {key} {pair}")
        cases.add(pair)
    lock = json.loads((HERE / "js/package-lock.json").read_text())["packages"]
    aliases = (
        "web3js-v1",
        "web3js-latest",
        "web3js-experimental",
        "kit",
        "kit-experimental",
        "gill",
        "@metaplex-foundation/umi-bundle-defaults",
    )
    pinned = set()
    for alias in aliases:
        package = lock["node_modules/" + alias]
        pinned.add((package.get("name", alias), package["version"]))
    if builds.keys() != pinned or any(cases != expected for cases in builds.values()):
        raise ValueError("Incomplete SDK boundary matrix")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check", action="store_true", help="Compare against saved results"
    )
    parser.add_argument(
        "--boundaries",
        action="store_true",
        help="Check only the signed JavaScript size probes without changing saved results",
    )
    args = parser.parse_args()
    if args.boundaries:
        rows = run(("js", ["node", "invalid.mjs", "--boundaries"]))
    else:
        with ThreadPoolExecutor() as pool:
            rows = [row for part in pool.map(run, PROBES) for row in part]
    out = {
        "tests": [
            r for r in rows if "transaction" in r and "sdk" in r and not {"project", "carrier"} & r.keys()
        ],
        "projects": [r for r in rows if "project" in r],
        "carriers": [r for r in rows if "carrier" in r],
        "sizes": [r for r in rows if "sized" in r],
        "dependents": [r for r in rows if "requires" in r],
        "limits": [r for r in rows if "outcome" in r],
        "wallets": [r for r in rows if "check" in r],
        "invalid": [r for r in rows if "vector" in r],
        "libraries": [r for r in rows if "library" in r],
        "merchants": [r for r in rows if "merchant" in r],
        "streams": [r for r in rows if "stream" in r],
    }
    boundaries = [r for r in rows if "boundary" in r]
    check_boundaries(boundaries)
    profile = HERE / "boundaries.json"
    path = HERE / "results.json"
    if not args.boundaries:
        # Validate before either saved report can be replaced.
        sys.path.insert(0, str(HERE.parent))
        from verification.runtime import collect, collect_libraries, collect_projects, manifest

        digest = {"manifest": manifest()}
        stamp = datetime.now(timezone.utc).isoformat(timespec="minutes")
        wires = json.loads((HERE / "wires.json").read_text())
        check_merchants(out["merchants"], wires)
        collect({"tested_at": stamp, **out}, wires)
        collect_projects({"tested_at": stamp, **digest, **out}, wires)
        collect_libraries({"tested_at": stamp, **out}, wires)
    if args.check or args.boundaries:
        if json.loads(profile.read_text())["tests"] != boundaries:
            raise SystemExit("12 KiB probes differ from boundaries.json")
        print(f"verified {len(boundaries)} signed boundary results")
        if args.boundaries:
            return
        saved = json.loads(path.read_text())
        if {k: saved.get(k) for k in [*digest, *out]} != {**digest, **out}:
            raise SystemExit("results differ from results.json")
        print(f"verified {sum(map(len, out.values()))} results")
        return
    profile.write_text(
        json.dumps({"tested_at": stamp, "tests": boundaries}, indent=1) + "\n"
    )
    path.write_text(json.dumps({"tested_at": stamp, **digest, **out}, indent=1) + "\n")
    print(
        f"saved {sum(map(len, out.values()))} results and {len(boundaries)} signed boundary results"
    )


if __name__ == "__main__":
    main()
