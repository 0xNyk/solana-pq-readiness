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
NPM_CI = "npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >&2"
NPM = ["sh", "-c", f"{NPM_CI} && node probe.mjs"]
CARGO = ["cargo", "run", "--quiet", "--locked"]
GO = ["go", "run", "-mod=readonly", "."]
PROBES = [
    ("js", ["sh", "-c", f"{NPM_CI} && node probe.mjs && node limits.mjs && node invalid.mjs"]),
    ("pay", NPM),
    ("wallets", NPM),
    ("agave", CARGO),
    ("rust", CARGO),
    ("go", GO),
    ("providers", NPM),
    ("trust", CARGO),
    ("yellowstone", CARGO),
    ("jvm", ["gradle", "--console=plain", "--quiet", "probe"]),
    ("dotnet", ["sh", "-c", "dotnet restore --locked-mode >&2 && dotnet run --no-restore"]),
    ("c", ["python3", "probe.py"]),
    # Projects tested through their own reader. See projects.json.
    ("apps", NPM),
    ("helius", NPM),
    # Functions that take their bytes from a server or a wallet, run against a local stand-in.
    ("callers", NPM),
    # Library versions that untested projects depend on. See untested.json.
    ("libraries", NPM),
    *((f"crates/{v}", CARGO) for v in ("2.2.2", "3.0.2", "3.1.0", "4.1.1", "4.1.2", "4.1.6", "4.3.0", "5.1.0", "6.0.0", "sdk-2.1.21")),
    *((folder, GO) for folder in ("ccip", "go-1.23.0", "go-firehose", "blocto")),
    *((folder, CARGO) for folder in ("views", "edgenet", "kora", "surfpool", "shredstream", "carbon")),
    ("chainlink", GO),
    ("jet", CARGO),
    ("keystone", ["python3", "probe.py"]),
    ("parsers", CARGO),
    (".", ["uv", "run", "--no-project", "--with", "solders==0.29.0", "python", "probe.py"]),
]


PROBE_FOLDERS = [folder for folder, _ in PROBES]
PROBE_INDEX = {folder: idx for idx, folder in enumerate(PROBE_FOLDERS)}
RESULT_SECTIONS = (
    "tests",
    "projects",
    "carriers",
    "sizes",
    "dependents",
    "limits",
    "wallets",
    "invalid",
    "libraries",
    "merchants",
    "streams",
)

SDK_TO_PROBE = {
    "@solana/web3.js": "js",
    "@solana/kit": "js",
    "gill": "js",
    "jito-ts": "js",
    "@metaplex-foundation/umi-bundle-defaults": "js",
    "@solana/wallet-standard-wallet-adapter-base": "wallets",
    "@solflare-wallet/sdk": "wallets",
    "agave-transaction-view": "agave",
    "solana-transaction": "rust",
    "solana-go": "go",
    "Trust Wallet Core": "trust",
    "sava": "jvm",
    "web3-solana": "jvm",
    "Solnet": "dotnet",
    "Firedancer": "c",
    "Harmonic Firedancer": "c",
    "FireBAM": "c",
    "Ledger Solana app": "c",
    "solders": ".",
}

PROJECT_TO_PROBE = {
    "x402-foundation/x402": "apps",
    "streamflow-finance/js-sdk": "apps",
    "trezor/trezor-suite": "apps",
    "solana-foundation/explorer": "apps",
    "okx/js-wallet-sdk": "apps",
    "helius-labs/helius-sdk": "helius",
    "solana-foundation/pay": "callers",
    "marinade-finance/marinade-ts-sdk": "callers",
    "helium/helium-program-library": "callers",
    "hyperlane-xyz/hyperlane-monorepo": "callers",
    "velocity-exchange/protocol-v2": "callers",
    "BitGo/BitGoJS": "callers",
    "mrgnlabs/mrgn-ts": "callers",
    "solayer-labs/solayer-cli": "libraries",
    "paulmillr/micro-sol-signer": "libraries",
    "rpcpool/preconfs-client": "crates/4.3.0",
    "solana-rpc/shipstern": "crates/4.3.0",
    "anza-xyz/agave": "views",
    "jito-foundation/jito-solana": "views",
    "harmonic/salsa": "views",
    "firedancer-io/agave": "views",
    "rakurai-io/rakurai-validator": "views",
    "anza-xyz/agave-block-production": "views",
    "paladin-bladesmith/paladin-solana": "views",
    "apfitzge/agave": "edgenet",
    "solana-foundation/kora": "kora",
    "solana-foundation/surfpool": "surfpool",
    "jito-labs/shredstream-proxy": "shredstream",
    "sevenlabs-hq/carbon": "carbon",
    "smartcontractkit/chainlink-solana": "chainlink",
    "rpcpool/yellowstone-jet": "jet",
    "KeystoneHQ/keystone3-firmware": "keystone",
    "tkhq/solana-parser": "parsers",
    "gemwalletcom/wallet": "parsers",
}

EXTRA_REPO_PROBES = {
    "solana-foundation/pay": ("pay",),
    "rpcpool/yellowstone-grpc": ("yellowstone",),
}


def row_probe(section, row):
    """Return the probe folder in PROBES that owns a results.json row, or None."""
    if section in ("tests", "limits", "invalid"):
        return SDK_TO_PROBE.get(row.get("sdk"))
    if section == "projects":
        return PROJECT_TO_PROBE.get(row.get("project"))
    if section == "carriers":
        carrier = row.get("carrier")
        if carrier == "crates":
            version = row.get("version", "")
            if row.get("sdk") == "solana-sdk":
                return f"crates/sdk-{version}"
            return f"crates/{version}"
        return carrier
    if section == "sizes":
        return PROJECT_TO_PROBE.get(row.get("sized"))
    if section == "dependents":
        return "js"
    if section == "wallets":
        return "wallets"
    if section == "libraries":
        return "providers"
    if section == "merchants":
        return "pay"
    if section == "streams":
        return "yellowstone"
    return None


def _entity_key(section, row):
    if section == "projects":
        return ("project", row.get("project"))
    if section == "sizes":
        return ("sized", row.get("sized"))
    if section == "carriers":
        return ("carrier", row.get("carrier"), row.get("sdk"), row.get("version"))
    if section == "libraries":
        return ("library", row.get("library"))
    if section == "merchants":
        return ("merchant", row.get("merchant"))
    if section == "streams":
        return ("stream", row.get("stream"))
    return ("sdk", row.get("sdk"))


def categorize_rows(rows):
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
    return out, boundaries


def merge_results(existing, fresh, probe_folders):
    """Replace rows owned by probe_folders in existing with rows from fresh.

    Preserves unrelated probes, non-section metadata, and canonical row order without
    leaving stale duplicate rows when a probe upgrades a package version.
    """
    selected = set(probe_folders)
    merged = {k: v for k, v in existing.items() if k not in RESULT_SECTIONS}
    for key, value in fresh.items():
        if key not in RESULT_SECTIONS:
            merged[key] = value
    for section in RESULT_SECTIONS:
        old_rows = list(existing.get(section, []))
        new_rows = list(fresh.get(section, []))
        fresh_by_owner = {}
        for row in new_rows:
            probe = row_probe(section, row)
            if probe in selected:
                owner = ("probe", probe)
            else:
                owner = ("entity", _entity_key(section, row))
            fresh_by_owner.setdefault(owner, []).append(row)
        fresh_entities = {owner[1] for owner in fresh_by_owner if owner[0] == "entity"}

        combined = []
        emitted = set()
        for row in old_rows:
            probe = row_probe(section, row)
            entity = _entity_key(section, row)
            if probe in selected:
                owner = ("probe", probe)
                if owner not in emitted:
                    combined.extend(fresh_by_owner.pop(owner, []))
                    emitted.add(owner)
                continue
            if entity in fresh_entities:
                owner = ("entity", entity)
                if owner not in emitted:
                    combined.extend(fresh_by_owner.pop(owner, []))
                    emitted.add(owner)
                continue
            combined.append(row)

        def remaining_sort_key(item):
            owner, _ = item
            if owner[0] == "probe":
                return (0, PROBE_INDEX.get(owner[1], len(PROBE_FOLDERS)), owner[1])
            return (1, len(PROBE_FOLDERS), str(owner[1]))

        for owner, rows in sorted(fresh_by_owner.items(), key=remaining_sort_key):
            if owner[0] == "probe" and owner[1] in PROBE_INDEX:
                target_idx = PROBE_INDEX[owner[1]]
                insert_at = len(combined)
                for idx, existing_row in enumerate(combined):
                    existing_probe = row_probe(section, existing_row)
                    if existing_probe in PROBE_INDEX and PROBE_INDEX[existing_probe] > target_idx:
                        insert_at = idx
                        break
                combined[insert_at:insert_at] = rows
            else:
                combined.extend(rows)
        merged[section] = combined
    return merged


def selective_results(saved, fresh, folders, only, repos, stamp):
    """Keep the full-suite date and stamp only results actually replaced."""
    # Direct project readers can share a probe. Explicit folder selections and
    # package or carrier requests still refresh their entire probe.
    whole = set(resolve_only_probes(only))
    projects = {repo.lower(): repo for repo in PROJECT_TO_PROBE}
    requested = set()
    for raw in repos:
        for name in raw.split(","):
            repo = name.strip().lower()
            if repo in projects:
                requested.add(projects[repo])
                whole.update(EXTRA_REPO_PROBES.get(repo, ()))
            else:
                whole.update(resolve_repo_probes([repo]))
    scoped = set(folders) - whole
    selected = {}
    for section, rows in fresh.items():
        selected[section] = [
            {**row, "tested_at": stamp} for row in rows
            if row_probe(section, row) not in scoped
            or row.get("project", row.get("sized")) in requested
        ]
    for repo in requested | {name for name, folder in PROJECT_TO_PROBE.items() if folder in whole}:
        if not any(row["project"] == repo for row in selected["projects"]):
            raise ValueError(f"{repo}: missing fresh reader results")
        if any(row["sized"] == repo for row in saved["sizes"]) and not any(
            row["sized"] == repo for row in selected["sizes"]
        ):
            raise ValueError(f"{repo}: missing fresh size results")
    return merge_results(saved, selected, whole)


def comparable_results(report):
    """Full replay compares measurements, independent of when they were taken."""
    return {
        section: [{k: v for k, v in row.items() if k != "tested_at"} for row in report[section]]
        for section in RESULT_SECTIONS
    }


def resolve_only_probes(values):
    """Resolve repeatable/comma-separated --only probe names into canonical PROBES order."""
    chosen = set()
    for raw in values:
        for item in raw.split(","):
            name = item.strip()
            if not name:
                raise ValueError("Empty probe name in --only")
            if name not in PROBE_INDEX:
                raise ValueError(
                    f"Unknown probe {name!r}. Run with --list-probes to see valid probe names."
                )
            chosen.add(name)
    return sorted(chosen, key=PROBE_INDEX.__getitem__)


def resolve_repo_probes(repos, *, results=None, projects=None, untested=None):
    """Resolve repeatable/comma-separated --repo names into canonical PROBES order."""
    if str(HERE.parent) not in sys.path:
        sys.path.insert(0, str(HERE.parent))
    from verification.runtime import PACKAGES

    if results is None:
        results = json.loads((HERE / "results.json").read_text())
    if projects is None:
        projects = json.loads((HERE / "projects.json").read_text())
    if untested is None:
        untested = json.loads((HERE / "untested.json").read_text())

    packages_by_lower = {r.lower(): pkg for r, pkg in PACKAGES.items()}
    projects_by_lower = {r.lower(): r for r in projects}
    untested_by_lower = {r.lower(): entry for r, entry in untested.items()}
    extra_by_lower = {r.lower(): probes for r, probes in EXTRA_REPO_PROBES.items()}
    carrier_probes = {}
    for row in results.get("carriers", []):
        probe = row_probe("carriers", row)
        if probe in PROBE_INDEX:
            carrier_probes.setdefault((row.get("sdk"), row.get("version")), set()).add(probe)

    chosen = set()
    for raw in repos:
        for item in raw.split(","):
            repo = item.strip()
            if not repo:
                raise ValueError("Empty repository name in --repo")
            low = repo.lower()
            found = set()
            if low in packages_by_lower:
                probe = SDK_TO_PROBE.get(packages_by_lower[low])
                if probe:
                    found.add(probe)
            if low in projects_by_lower:
                canonical = projects_by_lower[low]
                probe = PROJECT_TO_PROBE.get(canonical)
                if probe:
                    found.add(probe)
            if low in untested_by_lower:
                library = untested_by_lower[low].get("library")
                if library:
                    found.update(
                        carrier_probes.get((library["package"], library["version"]), ())
                    )
            if low in extra_by_lower:
                found.update(extra_by_lower[low])
            if not found:
                raise ValueError(
                    f"Unknown or unprobed repository {repo!r}. "
                    "Use --list-probes or check compat/projects.json and compat/untested.json."
                )
            chosen.update(found)
    return sorted(chosen, key=PROBE_INDEX.__getitem__)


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
    if str(HERE.parent) not in sys.path:
        sys.path.insert(0, str(HERE.parent))
    from verification.runtime import check_boundaries as _check_boundaries

    return _check_boundaries(rows, HERE)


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
    parser.add_argument(
        "--only",
        action="append",
        default=[],
        metavar="PROBE[,PROBE...]",
        help="Run only the named probe folder(s) and merge into compat/results.json",
    )
    parser.add_argument(
        "--repo",
        action="append",
        default=[],
        metavar="OWNER/REPO",
        help="Run matching probes and merge the named project reader or its shared package probe",
    )
    parser.add_argument(
        "--list-probes",
        action="store_true",
        help="List available probe folder names and exit",
    )
    args = parser.parse_args()
    selective = bool(args.only or args.repo)
    if args.list_probes:
        if selective or args.check or args.boundaries:
            parser.error(
                "--list-probes cannot be combined with --only, --repo, --check, or --boundaries"
            )
        for folder in PROBE_FOLDERS:
            print(folder)
        return
    if selective and (args.check or args.boundaries):
        parser.error("--only and --repo cannot be combined with --check or --boundaries")
    selected_folders = None
    if selective:
        try:
            chosen = set()
            if args.only:
                chosen.update(resolve_only_probes(args.only))
            if args.repo:
                chosen.update(resolve_repo_probes(args.repo))
            selected_folders = sorted(chosen, key=PROBE_INDEX.__getitem__)
        except ValueError as error:
            parser.error(str(error))

    if args.boundaries:
        rows = run(("js", ["node", "invalid.mjs", "--boundaries"]))
    elif selective:
        probes = [p for p in PROBES if p[0] in set(selected_folders)]
        with ThreadPoolExecutor() as pool:
            rows = [row for part in pool.map(run, probes) for row in part]
    else:
        with ThreadPoolExecutor() as pool:
            rows = [row for part in pool.map(run, PROBES) for row in part]

    out, boundaries = categorize_rows(rows)
    profile = HERE / "boundaries.json"
    path = HERE / "results.json"

    if args.boundaries or not selective or boundaries or "js" in (selected_folders or ()):
        check_boundaries(boundaries)

    if not args.boundaries:
        # Validate before either saved report can be replaced.
        if str(HERE.parent) not in sys.path:
            sys.path.insert(0, str(HERE.parent))
        from verification.runtime import collect, collect_libraries, collect_projects, manifest

        digest = {"manifest": manifest()}
        run_stamp = datetime.now(timezone.utc).isoformat(timespec="minutes")
        stamp = run_stamp
        wires = json.loads((HERE / "wires.json").read_text())
        if selective:
            saved = json.loads(path.read_text())
            merged = selective_results(saved, out, selected_folders, args.only, args.repo, stamp)
            stamp = saved["tested_at"]
            out = {k: merged[k] for k in RESULT_SECTIONS}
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
        if saved.get("manifest") != digest["manifest"] or comparable_results(saved) != out:
            raise SystemExit("results differ from results.json")
        print(f"verified {sum(map(len, out.values()))} results")
        return
    if not selective or boundaries:
        profile.write_text(
            json.dumps({"tested_at": run_stamp, "tests": boundaries}, indent=1) + "\n"
        )
    path.write_text(json.dumps({"tested_at": stamp, **digest, **out}, indent=1) + "\n")
    if selective:
        print(
            f"merged {len(selected_folders)} probe(s) ({', '.join(selected_folders)}) into results.json "
            f"({sum(map(len, out.values()))} total results)"
        )
    else:
        print(
            f"saved {sum(map(len, out.values()))} results and {len(boundaries)} signed boundary results"
        )


if __name__ == "__main__":
    main()
