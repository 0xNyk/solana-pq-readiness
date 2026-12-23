"""Connect released parsers to saved, valid V2 wire fixtures by exact package name."""

import json
import re
from base64 import b64decode
from datetime import datetime
from functools import cache
from hashlib import sha256
from pathlib import Path

COMPAT = Path(__file__).resolve().parents[1] / "compat"
PACKAGES = {
    "jito-labs/jito-ts": "jito-ts",
    "anza-xyz/wallet-standard": "@solana/wallet-standard-wallet-adapter-base",
    "solana-foundation/solana-web3.js": "@solana/web3.js",
    "anza-xyz/kit": "@solana/kit",
    "gillsdk/gill": "gill",
    "metaplex-foundation/umi": "@metaplex-foundation/umi-bundle-defaults",
    "anza-xyz/solana-sdk": "solana-transaction",
    "kevinheavey/solders": "solders",
    "firedancer-io/firedancer": "Firedancer",
    "harmonic/samba": "Harmonic Firedancer",
    "jito-foundation/firebam": "FireBAM",
    "anza-xyz/agave-sdk": "agave-transaction-view",
    "ledgerhq/app-solana": "Ledger Solana app",
    "solflare-wallet/solflare-sdk": "@solflare-wallet/sdk",
}


SUITE = json.loads((COMPAT / "runtime-suite.json").read_text())
STABLE = re.compile(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}")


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
    if len({w["transaction"] for w in wires}) != len(wires):
        raise ValueError("Duplicate transaction identifier")
    hashes = {}
    for w in fixtures:
        raw = b64decode(w["wire"], validate=True)
        if (
            w["cluster"] != "edgenet"
            or type(w["bytes"]) is not int
            or not w["transaction"]
            or len(raw) != w["bytes"]
            or len(raw) > 8192
            or raw[:1] != b"\x82"
        ):
            raise ValueError("Invalid V2 fixture metadata")
        hashes[w["transaction"]] = sha256(raw).hexdigest()
    if hashes != SUITE["fixtures"] or len(set(hashes.values())) != len(hashes):
        raise ValueError("V2 fixture bytes or identifiers differ from the pinned suite")
    if set(PACKAGES.values()) != set(SUITE["builds"]):
        raise ValueError("Runtime package inventory differs from the pinned suite")
    lock = json.loads((COMPAT / "wallets/package-lock.json").read_text())["packages"]
    evidence = {}
    for repo, package in PACKAGES.items():
        wallet = package == "@solflare-wallet/sdk"

        def key_for(w):
            return f"v2 {w['bytes']} B" if wallet else w["transaction"]

        ids = {key_for(w) for w in fixtures}
        known = {
            f"{w['format']} {w['bytes']} B" if wallet else w["transaction"]
            for w in wires
        }
        if len(known) != len(wires):
            raise ValueError("Ambiguous V2 wallet fixture sizes")
        controls = {
            f"{w['format']} {w['bytes']} B" if wallet else w["transaction"]: w["format"]
            for w in wires
            if w["format"] in ("legacy", "v0")
        }
        if sorted(controls.values()) != ["legacy", "v0"]:
            raise ValueError("Missing or duplicate format controls")
        observed = set()
        versions = {}
        decoders = {}
        for row in results["wallets" if wallet else "tests"]:
            if row["sdk"] != package:
                continue
            if wallet and not row["check"].startswith("reads signed transaction"):
                continue
            outcomes = versions.setdefault(row["version"], {})
            key = row["subject" if wallet else "transaction"]
            if key not in known:
                raise ValueError(f"{package}: unknown fixture {key}")
            if key in controls:
                pair = (row["version"], key)
                acceptable = {"read", "exact"} if wallet else {"ok"}
                if package == "Ledger Solana app" and controls[key] == "v0":
                    acceptable.add("blind signing")
                if (
                    pair in observed
                    or row["result"] not in acceptable
                    or (row.get("error") and row["result"] != "blind signing")
                ):
                    raise ValueError(f"{package}: duplicate or failed format control")
                observed.add(pair)
            if key not in ids:
                continue
            if wallet:
                match = re.fullmatch(
                    r"reads signed transaction \((web3\.js [0-9]+\.[0-9]+\.[0-9]+)\)",
                    row["check"],
                )
                if not match:
                    raise ValueError("Unknown signed transaction decoder")
                nested = f"node_modules/{package}/node_modules/@solana/web3.js"
                installed = (
                    lock[nested]
                    if nested in lock
                    else lock["node_modules/@solana/web3.js"]
                )
                if match[1] != "web3.js " + installed["version"]:
                    raise ValueError(f"{package}: decoder differs from wallet lockfile")
                if decoders.setdefault(row["version"], match[1]) != match[1]:
                    raise ValueError(f"{package}: mixed decoder versions")
            if key in outcomes:
                raise ValueError(f"{package}: duplicate V2 outcome")
            result = row["result"]
            if wallet:
                # A legacy decode-only receipt cannot certify a byte round trip.
                if result.startswith("error: ") and result[7:].strip():
                    result = "cannot read"
                else:
                    result = {
                        "exact": "ok",
                        "read": "read only",
                        "read only": "read only",
                        "different bytes": "different bytes",
                    }.get(result)
            if result not in {
                "ok",
                "cannot read",
                "read only",
                "different bytes",
                "blind signing",
            }:
                raise ValueError(f"{package}: unknown V2 result {result}")
            if result == "ok" and row.get("error"):
                raise ValueError(f"{package}: passing outcome has an error")
            outcomes[key] = result
        if sorted(versions) != sorted(SUITE["builds"][package]):
            raise ValueError(f"{package}: missing or unexpected build in V2 suite")
        if not versions or any(set(v) != ids for v in versions.values()):
            raise ValueError(f"{package}: missing V2 outcomes")
        if len(observed) != len(versions) * len(controls):
            raise ValueError(f"{package}: missing format control")
        ordered = sorted(
            (v for v in versions if STABLE.fullmatch(v)),
            key=lambda version: tuple(map(int, version.split("."))),
        )
        # Never combine different builds to construct a passing test suite.
        if not ordered:
            raise ValueError(f"{package}: missing stable parser")
        current = versions[ordered[-1]]
        experimental = [
            {
                "version": version,
                "passed": sum(v == "ok" for v in versions[version].values()),
            }
            for version in sorted(versions.keys() - set(ordered))
        ]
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
            "outcomes": [
                {
                    "transaction": w["transaction"],
                    "bytes": w["bytes"],
                    "result": current[key_for(w)],
                }
                for w in sorted(fixtures, key=lambda w: w["bytes"])
            ],
            **({"experimental": experimental} if experimental else {}),
            **({"decoder": decoders[ordered[-1]]} if wallet else {}),
        }
    return evidence


def attach_boundaries(evidence, profile):
    """Match offline size tests to exact builds. Never feed these into runtime_points."""
    from compat.run import check_boundaries

    tests = profile["tests"]
    check_boundaries(tests)
    if datetime.fromisoformat(profile["tested_at"]).tzinfo is None:
        raise ValueError("Missing boundary timezone")
    builds = {}
    for row in tests:
        builds.setdefault((row["sdk"], row["version"]), []).append(row)
    for proof in evidence.values():
        versions = [
            *proof["versions"],
            *(v["version"] for v in proof.get("experimental", [])),
        ]
        for version in versions:
            rows = builds.pop((proof["package"], version), None)
            if rows is None or (
                version != proof["version"] and STABLE.fullmatch(version)
            ):
                continue
            target = (
                proof
                if version == proof["version"]
                else next(
                    item for item in proof["experimental"] if item["version"] == version
                )
            )
            target["size_probes"] = {
                "tested_at": profile["tested_at"],
                "exact_at_limit": {
                    str(limit): {
                        "passed": sum(
                            r["bytes"] == limit and r["boundary"] == "exact"
                            for r in rows
                        ),
                        "tested": sum(r["bytes"] == limit for r in rows),
                    }
                    for limit in (8192, 12288)
                },
            }
    if builds:
        raise ValueError(f"Unmatched boundary builds: {sorted(builds)}")
    return evidence


@cache
def measurements():
    evidence = collect(
        json.loads((COMPAT / "results.json").read_text()),
        json.loads((COMPAT / "wires.json").read_text()),
    )
    return attach_boundaries(
        evidence, json.loads((COMPAT / "boundaries.json").read_text())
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
        fields["v2_failure"] = {
            k: v
            for k, v in evidence.items()
            if k not in {"outcomes", "experimental", "size_probes"}
        }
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
