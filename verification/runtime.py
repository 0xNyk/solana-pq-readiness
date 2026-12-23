"""Connect released parsers to saved, valid V2 wire fixtures by exact package name."""

from functools import cache
import json
from pathlib import Path
import re

COMPAT = Path(__file__).resolve().parents[1] / "compat"
PACKAGES = {
    "solana-foundation/solana-web3.js": "@solana/web3.js",
    "anza-xyz/kit": "@solana/kit",
    "gillsdk/gill": "gill",
    "metaplex-foundation/umi": "@metaplex-foundation/umi-bundle-defaults",
    "anza-xyz/solana-sdk": "solana-transaction",
    "kevinheavey/solders": "solders",
    "firedancer-io/firedancer": "Firedancer",
    "ledgerhq/app-solana": "Ledger Solana app",
    "solflare-wallet/solflare-sdk": "@solflare-wallet/sdk",
}


def collect(results, wires):
    fixtures = [w for w in wires if w["format"] == "v2"]
    transactions = {w["transaction"] for w in fixtures}
    if not fixtures or len(transactions) != len(fixtures):
        raise ValueError("Missing or duplicate V2 fixtures")
    evidence = {}
    for repo, package in PACKAGES.items():
        wallet = package == "@solflare-wallet/sdk"
        ids = {f"v2 {w['bytes']} B" for w in fixtures} if wallet else transactions
        if len(ids) != len(fixtures):
            raise ValueError("Ambiguous V2 wallet fixture sizes")
        versions = {}
        decoders = set()
        for row in results["wallets" if wallet else "tests"]:
            if row["sdk"] != package or not re.fullmatch(
                r"\d+\.\d+\.\d+", row["version"]
            ):
                continue
            if wallet and not row["check"].startswith("reads signed transaction"):
                continue
            key = row["subject" if wallet else "transaction"]
            if key not in ids:
                continue
            if wallet:
                match = re.fullmatch(
                    r"reads signed transaction \((web3\.js [0-9.]+)\)", row["check"]
                )
                if not match:
                    raise ValueError("Unknown signed transaction decoder")
                decoders.add(match[1])
            outcomes = versions.setdefault(row["version"], {})
            if key in outcomes:
                raise ValueError(f"{package}: duplicate V2 outcome")
            result = row["result"]
            if (wallet and result != "read" and not result.startswith("error:")) or (
                not wallet
                and result
                not in {
                    "ok",
                    "cannot read",
                    "read only",
                    "different bytes",
                }
            ):
                raise ValueError(f"{package}: unknown V2 result {result}")
            outcomes[key] = (
                result.startswith("error:") if wallet else result == "cannot read"
            )
        if not versions or any(set(v) != ids for v in versions.values()):
            raise ValueError(f"{package}: missing V2 outcomes")
        # A newer working release must not inherit a failure from an older one.
        if all(all(v.values()) for v in versions.values()):
            evidence[repo] = dict(
                package=package,
                versions=sorted(versions),
                fixtures=len(ids),
                tested_at=results["tested_at"],
                **({"decoder": ", ".join(sorted(decoders))} if decoders else {}),
            )
    return evidence


@cache
def failures():
    return collect(
        json.loads((COMPAT / "results.json").read_text()),
        json.loads((COMPAT / "wires.json").read_text()),
    )


def score_fields(repo, checks):
    subtotal = sum(c["points"] for c in checks.values())
    failure = failures().get(repo.lower())
    score = min(40, subtotal) if failure else subtotal
    grade = (
        "BROAD"
        if score >= 80
        else "MODERATE"
        if score >= 50
        else "LIMITED"
        if score >= 25
        else "MINIMAL"
    )
    fields = dict(score=score, grade=grade)
    if failure:
        fields.update(source_score=subtotal, v2_failure=failure)
    return fields
