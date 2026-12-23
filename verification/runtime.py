"""Connect released parsers to saved, valid V2 wire fixtures by exact package name."""

import json
import re
from base64 import b64decode
from datetime import datetime
from functools import cache
from pathlib import Path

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
    if datetime.fromisoformat(results["tested_at"]).tzinfo is None:
        raise ValueError("Missing test timezone")
    if (
        len(fixtures) < 4
        or len(transactions) != len(fixtures)
        or not any(w["bytes"] == 8192 for w in fixtures)
    ):
        raise ValueError("Missing or duplicate V2 fixtures")
    for w in fixtures:
        raw = b64decode(w["wire"], validate=True)
        if (
            not w["transaction"]
            or len(raw) != w["bytes"]
            or len(raw) > 8192
            or raw[:1] != b"\x82"
        ):
            raise ValueError("Invalid V2 fixture metadata")
    evidence = {}
    for repo, package in PACKAGES.items():
        wallet = package == "@solflare-wallet/sdk"
        ids = {f"v2 {w['bytes']} B" for w in fixtures} if wallet else transactions
        if len(ids) != len(fixtures):
            raise ValueError("Ambiguous V2 wallet fixture sizes")
        versions = {}
        decoders = {}
        for row in results["wallets" if wallet else "tests"]:
            if row["sdk"] != package or not re.fullmatch(
                r"\d+\.\d+\.\d+", row["version"]
            ):
                continue
            if wallet and not row["check"].startswith("reads signed transaction"):
                continue
            outcomes = versions.setdefault(row["version"], {})
            key = row["subject" if wallet else "transaction"]
            if key not in ids:
                continue
            if wallet:
                match = re.fullmatch(
                    r"reads signed transaction \((web3\.js [0-9.]+)\)", row["check"]
                )
                if not match:
                    raise ValueError("Unknown signed transaction decoder")
                if decoders.setdefault(row["version"], match[1]) != match[1]:
                    raise ValueError(f"{package}: mixed decoder versions")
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
                    "blind signing",
                }
            ):
                raise ValueError(f"{package}: unknown V2 result {result}")
            outcomes[key] = (
                "ok"
                if wallet and result == "read"
                else "cannot read"
                if wallet
                else result
            )
        if not versions or any(set(v) != ids for v in versions.values()):
            raise ValueError(f"{package}: missing V2 outcomes")
        ordered = sorted(
            versions, key=lambda version: tuple(map(int, version.split(".")))
        )
        # Never combine different builds to construct a passing test suite.
        current = versions[ordered[-1]]
        passed = sum(outcome == "ok" for outcome in current.values())
        unreadable = sum(outcome == "cannot read" for outcome in current.values())
        evidence[repo] = {
            "package": package,
            "versions": ordered,
            "version": ordered[-1],
            "fixtures": len(ids),
            "passed": passed,
            "unreadable": unreadable,
            "tested_at": results["tested_at"],
            **({"decoder": decoders[ordered[-1]]} if wallet else {}),
        }
    return evidence


@cache
def measurements():
    return collect(
        json.loads((COMPAT / "results.json").read_text()),
        json.loads((COMPAT / "wires.json").read_text()),
    )


def runtime_fields(repo):
    evidence = measurements().get(repo.lower())
    if not evidence:
        return {"runtime_status": "UNTESTED"}
    if evidence["passed"] == evidence["fixtures"]:
        status = "PASSED"
    elif evidence["unreadable"] == evidence["fixtures"]:
        status = "FAILED"
    else:
        status = "PARTIAL"
    fields = {"runtime_status": status, "runtime_evidence": evidence}
    if status == "FAILED":
        # Preserve the original feed field for clients that consume decoder failures.
        fields["v2_failure"] = evidence
    return fields


def score_fields(repo, checks):
    subtotal = sum(c["points"] for c in checks.values())
    fields = runtime_fields(repo)
    status = fields["runtime_status"]
    source_points = subtotal * 7 // 10
    runtime_points = 30 if status == "PASSED" else 0
    score = (
        min(40, source_points) if status == "FAILED" else source_points + runtime_points
    )
    grade = (
        "BROAD"
        if score >= 80
        else "MODERATE"
        if score >= 50
        else "LIMITED"
        if score >= 25
        else "MINIMAL"
    )
    return {
        **fields,
        "source_score": subtotal,
        "source_points": source_points,
        "runtime_points": runtime_points,
        "score": score,
        "grade": grade,
    }
