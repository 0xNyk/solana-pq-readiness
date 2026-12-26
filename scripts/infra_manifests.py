"""Refresh root workspace declarations at the exact indexed Git revisions."""
import concurrent.futures
import json
from pathlib import Path
import re
import time
import tomllib
import urllib.error
import urllib.request

DATA = Path(__file__).resolve().parents[1] / "data"
OUT = DATA / "infra-manifests.json"

# Explicit package ownership avoids inferring relationships from substrings.
SPL_REPOSITORY = "solana-program/token"
PACKAGES = {
    "solana-sdk": "anza-xyz/solana-sdk",
    "solana-transaction": "anza-xyz/solana-sdk",
    "solana-program": "anza-xyz/solana-sdk",
    "solana-client": "anza-xyz/agave",
    "solana-rpc-client": "anza-xyz/agave",
    "solana-runtime": "anza-xyz/agave",
    "solana-program-test": "anza-xyz/agave",
    "agave-feature-set": "anza-xyz/agave",
    "agave-geyser-plugin-interface": "anza-xyz/agave",
    "spl-token": SPL_REPOSITORY,
    "spl-token-2022": "solana-program/token-2022",
    "spl-associated-token-account": "solana-program/associated-token-account",
    "anchor-lang": "solana-foundation/anchor",
    "anchor-spl": "solana-foundation/anchor",
    "litesvm": "LiteSVM/litesvm",
    "mollusk-svm": "anza-xyz/mollusk",
    "pinocchio": "anza-xyz/pinocchio",
    "yellowstone-grpc-client": "rpcpool/yellowstone-grpc",
    "@solana/web3.js": "solana-foundation/solana-web3.js",
    "@solana/kit": "anza-xyz/kit",
    "@solana/transactions": "anza-xyz/kit",
    "@solana/wallet-adapter-base": "anza-xyz/wallet-adapter",
    "@solana/wallet-adapter-react": "anza-xyz/wallet-adapter",
    "@solana/spl-token": SPL_REPOSITORY,
    "@solana/pay": "solana-foundation/pay",
    "@coral-xyz/anchor": "solana-foundation/anchor",
    "@anchor-lang/core": "solana-foundation/anchor",
    "@metaplex-foundation/umi": "metaplex-foundation/umi",
    "gill": "gillsdk/gill",
    "helius-sdk": "helius-labs/helius-sdk",
    "jito-ts": "jito-labs/jito-ts",
}


def declarations(doc, rust):
    groups = ["dependencies", "dev-dependencies", "build-dependencies"] if rust else [
        "dependencies", "devDependencies", "peerDependencies", "optionalDependencies"
    ]
    tables = [(key, doc.get(key, {})) for key in groups]
    if rust:
        tables.append(("workspace.dependencies", doc.get("workspace", {}).get("dependencies", {})))
    for scope, table in tables:
        for name, value in table.items():
            if isinstance(value, dict):
                if set(value) & {"git", "path", "registry", "workspace"}:
                    continue
                name = value.get("package", name)
                value = value.get("version")
            if name in PACKAGES and isinstance(value, str) and re.fullmatch(r"[0-9a-zA-Z.*+|^<>=~ ,_-]+", value):
                yield dict(upstream=PACKAGES[name], package=name, requirement=value, scope=scope)


def load(row):
    repo, commit = row["repo"], row["head_sha"]
    rust = row["language"] == "Rust"
    path = "Cargo.toml" if rust else "package.json"
    url = f"https://raw.githubusercontent.com/{repo}/{commit}/{path}"
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=15) as response:
                raw = response.read(2_000_000).decode("utf-8-sig")
            doc = tomllib.loads(raw) if rust else json.loads(raw)
            return dict(commit=commit, path=path, links=[d for d in declarations(doc, rust) if d["upstream"] != repo])
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return dict(commit=commit, path=path, missing=True, links=[])
            if attempt == 2:
                raise
        except OSError:
            if attempt == 2:
                raise
        time.sleep(2**attempt)


def main():
    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    rows = [r for r in json.loads((DATA / "scoreboard.json").read_text())["repos"]
            if r["language"] in ("Rust", "TypeScript", "JavaScript")]
    def refresh(row):
        prev = old.get(row["repo"])
        if prev and not prev.get("unavailable") and prev["commit"] == row["head_sha"]:
            return prev
        try:
            return load(row)
        except (OSError, ValueError):
            return prev or dict(commit=row["head_sha"], path="", unavailable=True, links=[])
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        result = dict(zip((r["repo"] for r in rows), pool.map(refresh, rows)))
    OUT.write_text(json.dumps(result, indent=2, sort_keys=True) + "\n")
    if any(result[r["repo"]].get("unavailable") or result[r["repo"]]["commit"] != r["head_sha"] for r in rows):
        raise SystemExit("Some manifests unavailable. Stale declarations are excluded from the graph.")
    print(len(result), "projects,", sum(len(r["links"]) for r in result.values()), "declarations")


if __name__ == "__main__":
    main()
