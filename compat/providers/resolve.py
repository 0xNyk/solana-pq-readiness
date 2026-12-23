#!/usr/bin/env python3
"""Record which Solana library a fresh install of each provider or app SDK brings in.

Each package gets its own dependency resolution, as in a real app, and nothing is downloaded or run.
Ranges move with new releases, so providers.json has a date. Rerun this to refresh it.
"""
import json, re, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

PACKAGES = {
    "helius-sdk": "5.0.0", "@triton-one/yellowstone-grpc": "10.1.0", "@turnkey/solana": "1.1.53", "@privy-io/server-auth": "1.32.5",
    "@dynamic-labs/solana": "5.27.1", "@crossmint/wallets-sdk": "1.28.0", "@orca-so/whirlpools": "8.0.1", "@raydium-io/raydium-sdk-v2": "0.2.89-alpha",
    "@meteora-ag/dlmm": "1.9.17", "@pump-fun/pump-sdk": "4.3.2", "@solana/spl-token": "0.4.15", "@solana/client": "1.7.0",
    "@lightprotocol/stateless.js": "0.23.3", "jito-ts": "4.2.1", "jito-js-rpc": "0.2.2",
    "@privy-io/node": "0.43.0", "@quicknode/sdk": "3.10.2", "@jup-ag/api": "6.0.48", "helius-laserstream": "2.1.0",
}
# The packages that read and write transactions. Kit is a wrapper around @solana/transactions.
LIBRARIES = ("@solana/web3.js", "@solana/kit", "@solana/transactions")


def resolve(item):
    name, version = item
    with tempfile.TemporaryDirectory() as folder:
        (Path(folder) / "package.json").write_text('{"name":"x","private":true}')
        done = subprocess.run(["npm", "install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error", f"{name}@{version}"], cwd=folder, capture_output=True, text=True)
        if done.returncode: raise SystemExit(f"{name}: {done.stderr[-800:]}")
        lock = json.loads((Path(folder) / "package-lock.json").read_text())["packages"]
    own = lock[f"node_modules/{name}"]
    asked = {**own.get("peerDependencies", {}), **own.get("dependencies", {})}
    found = []
    for library in LIBRARIES:
        entry = lock.get(f"node_modules/{name}/node_modules/{library}") or lock.get(f"node_modules/{library}")
        # Only count what the package itself asks for, not what some other dependency brings along.
        if entry and library in asked: found.append({"name": library, "range": asked[library], "version": entry["version"]})
    if any(f["name"] == "@solana/kit" for f in found): found = [f for f in found if f["name"] != "@solana/transactions"]
    return {"name": name, "version": version, "libraries": found}


with ThreadPoolExecutor(6) as pool: rows = list(pool.map(resolve, PACKAGES.items()))
path = Path(__file__).with_name("providers.json")
path.write_text(json.dumps({"resolved_at": datetime.now(timezone.utc).isoformat(timespec="minutes"), "packages": rows}, indent=1) + "\n")
for r in rows: print(r["name"], r["version"], *(f"{x['name']} {x['range']} -> {x['version']}" for x in r["libraries"]), sep=" | ")
