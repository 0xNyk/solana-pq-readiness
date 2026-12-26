"""Connect released parsers to saved, valid V2 wire fixtures by exact package name."""

import json
import re
import subprocess
from base64 import b64decode
from datetime import datetime
from functools import cache
from hashlib import sha256
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[1]
_BUNDLED_COMPAT = _ROOT / "solpq_data" / "compat"
COMPAT = (
    _BUNDLED_COMPAT
    if not (_ROOT / "compat" / "projects.json").is_file() and _BUNDLED_COMPAT.is_dir()
    else _ROOT / "compat"
)
PACKAGES = {
    "jito-labs/jito-ts": "jito-ts",
    "anza-xyz/wallet-standard": "@solana/wallet-standard-wallet-adapter-base",
    "solana-foundation/solana-web3.js": "@solana/web3.js",
    "anza-xyz/kit": "@solana/kit",
    "gillsdk/gill": "gill",
    "metaplex-foundation/umi": "@metaplex-foundation/umi-bundle-defaults",
    "anza-xyz/solana-sdk": "solana-transaction",
    "kevinheavey/solders": "solders",
    "solana-foundation/solana-go": "solana-go",
    "firedancer-io/firedancer": "Firedancer",
    "harmonic/samba": "Harmonic Firedancer",
    "jito-foundation/firebam": "FireBAM",
    "anza-xyz/agave-sdk": "agave-transaction-view",
    "ledgerhq/app-solana": "Ledger Solana app",
    "solflare-wallet/solflare-sdk": "@solflare-wallet/sdk",
    "trustwallet/wallet-core": "Trust Wallet Core",
    "bmresearch/solnet": "Solnet",
    "sava-software/sava": "sava",
    "solana-mobile/web3-core": "web3-solana",
}


# Projects tested through their own transaction reader. Several can share one parser package.
PROJECTS = json.loads((COMPAT / "projects.json").read_text())
SUITE = json.loads((COMPAT / "runtime-suite.json").read_text())
STABLE = re.compile(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}")


def _outcomes_fields(fixtures, lookup, tested_at):
    items = [
        {
            "transaction": w["transaction"],
            "bytes": w["bytes"],
            "result": lookup(w),
        }
        for w in sorted(fixtures, key=lambda w: w["bytes"])
    ]
    return {
        "fixtures": len(items),
        "passed": sum(item["result"] == "ok" for item in items),
        "unreadable": sum(item["result"] == "cannot read" for item in items),
        "tested_at": tested_at,
        "outcomes": items,
    }


def _size_probes(tested_at, items):
    items = list(items)
    return {
        "tested_at": tested_at,
        "exact_at_limit": {
            str(limit): {
                "passed": sum(ok for size, ok in items if size == limit),
                "tested": sum(size == limit for size, _ in items),
            }
            for limit in (8192, 12288)
        },
    }


def _tested_at(results, rows):
    """Legacy rows inherit the last full run. One measurement must have one date."""
    stamps = set()
    for row in rows:
        stamp = row.get("tested_at", results["tested_at"])
        if not isinstance(stamp, str) or datetime.fromisoformat(stamp).tzinfo is None:
            raise ValueError("Missing test timezone")
        stamps.add(stamp)
    if len(stamps) != 1:
        raise ValueError("Missing or mixed test timestamps for a single build")
    return stamps.pop()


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
            return f"{w['format']} {w['bytes']} B" if wallet else w["transaction"]

        ids = {key_for(w) for w in fixtures}
        known = {key_for(w) for w in wires}
        if len(known) != len(wires):
            raise ValueError("Ambiguous V2 wallet fixture sizes")
        controls = {
            key_for(w): w["format"]
            for w in wires
            if w["format"] in ("legacy", "v0")
        }
        if sorted(controls.values()) != ["legacy", "v0"]:
            raise ValueError("Missing or duplicate format controls")
        observed = set()
        versions = {}
        decoders = {}
        build_rows = {}
        for row in results["wallets" if wallet else "tests"]:
            if row["sdk"] != package:
                continue
            if wallet and not row["check"].startswith("reads signed transaction"):
                continue
            build_rows.setdefault(row["version"], []).append(row)
            outcomes = versions.setdefault(row["version"], {})
            key = row["subject" if wallet else "transaction"]
            if key not in known:
                raise ValueError(f"{package}: unknown fixture {key}")
            if key in controls:
                pair = (row["version"], key)
                acceptable = {"read", "exact"} if wallet else {"ok"}
                if package == "Ledger Solana app" and controls[key] == "v0":
                    acceptable.add("blind signing")
                if package == "Solnet" and controls[key] == "v0":
                    acceptable.add("different bytes")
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
        dates = {version: _tested_at(results, rows) for version, rows in build_rows.items()}
        current = versions[ordered[-1]]
        experimental = [
            {
                "version": version,
                "passed": sum(v == "ok" for v in versions[version].values()),
            }
            for version in sorted(versions.keys() - set(ordered))
        ]
        evidence[repo] = {
            "package": package,
            "versions": ordered,
            "version": ordered[-1],
            **_outcomes_fields(fixtures, lambda w: current[key_for(w)], dates[ordered[-1]]),
            **({"experimental": experimental} if experimental else {}),
            **({"decoder": decoders[ordered[-1]]} if wallet else {}),
        }
    return evidence


# Repositories whose shipped code never decodes a raw transaction, with the commit we read.
NO_READER = json.loads((COMPAT / "no-reader.json").read_text())

# Subset of NO_READER repositories that still belong on Track 1 (wallets, tx SDKs, indexers, runtime).
TX_LIFECYCLE = json.loads((COMPAT / "tx-lifecycle.json").read_text())


def validate_tx_lifecycle():
    """Ensure every tx-lifecycle entry matches an exact commit pin in compat/no-reader.json."""
    no_reader_ci = {r.lower(): (r, c) for r, c in NO_READER.items()}
    for repo, entry in TX_LIFECYCLE.items():
        found = no_reader_ci.get(repo.lower())
        if not found:
            raise ValueError(
                f"{repo}: listed in compat/tx-lifecycle.json but missing from compat/no-reader.json"
            )
        if found[1] != entry.get("commit"):
            raise ValueError(
                f"{repo}: compat/tx-lifecycle.json commit {entry.get('commit')!r} "
                f"differs from compat/no-reader.json commit {found[1]!r}"
            )


validate_tx_lifecycle()

# Why the others have no result. Keyed to a commit for the same reason.
UNSCORED = json.loads((COMPAT / "untested.json").read_text())


# Transactions in compat/sizes.json, as (bytes, signers).
SIZES = [(8192, 1), (8192, 2), (12288, 1), (12288, 2), (12288, 3)]


def manifest():
    """Digest of the pins that saved project results were measured with."""
    return sha256(json.dumps(PROJECTS, sort_keys=True).encode()).hexdigest()


def collect_projects(results, wires):
    """Score each project's own reader. Call after collect() has validated the fixtures."""
    formats = {w["transaction"]: w["format"] for w in wires}
    fixtures = sorted(
        (w for w in wires if w["format"] == "v2"), key=lambda w: w["bytes"]
    )
    if results["manifest"] != manifest():
        raise ValueError("compat/projects.json changed. Rerun compat/run.py")
    observed = {repo: {} for repo in PROJECTS}
    project_rows = {repo: [] for repo in PROJECTS}
    for row in results["projects"]:
        repo, key = row["project"], row["transaction"]
        project = PROJECTS.get(repo)
        if not project or (row["sdk"], row["version"]) != (
            project["package"],
            project["version"],
        ):
            raise ValueError(f"{repo}: build differs from projects.json")
        if key not in formats or key in observed[repo]:
            raise ValueError(f"{repo}: unknown or duplicate fixture")
        if row["result"] not in {"ok", "cannot read", "read only", "different bytes"}:
            raise ValueError(f"{repo}: unknown result {row['result']}")
        if row["result"] == "ok" and row["error"]:
            raise ValueError(f"{repo}: passing outcome has an error")
        # A control proves that the call reaches the decoder. Some functions decode without returning the bytes.
        controls = project.get("controls", ["legacy", "v0"])
        if formats[key] in controls and row["result"] not in {"ok", "read only"}:
            raise ValueError(f"{repo}: failed format control")
        project_rows[repo].append(row)
        observed[repo][key] = row["result"]
    sizes = {repo: {} for repo in PROJECTS}
    for row in results["sizes"]:
        case = (row["bytes"], row["signers"])
        if row["sized"] not in sizes or case in sizes[row["sized"]] or type(row["ok"]) is not bool:
            raise ValueError(f"{row['sized']}: invalid size result")
        project_rows[row["sized"]].append(row)
        sizes[row["sized"]][case] = row["ok"]
    evidence = {}
    for repo, outcomes in observed.items():
        if outcomes.keys() != formats.keys():
            raise ValueError(f"{repo}: missing outcomes")
        if sizes[repo] and sorted(sizes[repo]) != SIZES:
            raise ValueError(f"{repo}: incomplete size results")
        if repo.lower() in PACKAGES:
            raise ValueError(f"{repo}: mapped twice")
        project = PROJECTS[repo]
        stamp = _tested_at(results, project_rows[repo])
        evidence[repo.lower()] = {
            "package": project["package"],
            "versions": [project["version"]],
            "version": project["version"],
            "entry": project["entry"],
            **({"source_built": True} if project.get("source_built") else {}),
            **_outcomes_fields(fixtures, lambda w: outcomes[w["transaction"]], stamp),
        }
        if sizes[repo]:
            evidence[repo.lower()]["size_probes"] = _size_probes(
                stamp,
                ((size, ok) for (size, _), ok in sizes[repo].items()),
            )
    return evidence


def collect_libraries(results, wires):
    """Test the library behind each unscored project. No V2 read caps the score like a failed reader. A pass earns nothing."""
    formats = {w["transaction"]: w["format"] for w in wires}
    builds = {}
    carrier_rows = {}
    for row in results["carriers"]:
        identity = (row["sdk"], row["version"])
        carrier_rows.setdefault(identity, []).append(row)
        build = builds.setdefault(identity, {})
        key = row["transaction"]
        if key not in formats or key in build:
            raise ValueError(f"{row['sdk']} {row['version']}: unknown or duplicate fixture")
        if row["result"] not in {"ok", "cannot read", "read only", "different bytes"}:
            raise ValueError(f"{row['sdk']} {row['version']}: unknown result {row['result']}")
        if formats[key] in ("legacy", "v0") and row["result"] != "ok":
            raise ValueError(f"{row['sdk']} {row['version']}: failed format control")
        build[key] = row["result"]
    evidence = {}
    for repo, entry in UNSCORED.items():
        if library := entry.get("library"):
            build = builds.get((library["package"], library["version"]), {})
            if build.keys() != formats.keys():
                raise ValueError(f"{repo}: missing library outcomes")
            v2 = [result for key, result in build.items() if formats[key] == "v2"]
            evidence[repo] = {
                **library,
                "fixtures": len(v2),
                "passed": v2.count("ok"),
                "tested_at": _tested_at(results, carrier_rows[library["package"], library["version"]]),
            }
    return evidence


@cache
def libraries():
    return collect_libraries(
        json.loads((COMPAT / "results.json").read_text()), json.loads((COMPAT / "wires.json").read_text())
    )


def verify_pins(repo, root):
    """Refuse a saved result when the scanned commit carries another parser."""
    project = next((p for r, p in PROJECTS.items() if r.lower() == repo.lower()), {})
    changed = []
    if pins := project.get("lock"):
        entries = (Path(root) / "Cargo.lock").read_text().split("[[package]]\n")
        for pin in pins:
            # Other dependencies may lock an older release. A newer one needs a retest.
            found = {
                tuple(map(int, re.findall(r"\d+", e.split("\n")[1])[:3])): e
                for e in entries
                if e.startswith(pin.split("\n", 1)[0] + "\n")
            }
            newest = found[max(found)] if found else ""
            if not newest.startswith(pin) or newest[len(pin) :].startswith(
                ("source", "checksum")
            ):
                changed.append("Cargo.lock")
                break
    for path, expected in project.get("objects", {}).items():
        actual = subprocess.run(
            ["git", "-C", str(root), "rev-parse", "HEAD:" + path],
            capture_output=True,
            text=True,
        ).stdout.strip()
        if actual != expected:
            changed.append(path)
    if changed:
        raise ValueError(
            f"{repo}: {', '.join(changed)} changed since the V2 test. "
            "Update compat/projects.json and rerun compat/run.py"
        )


def check_boundaries(rows, compat_dir=None):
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
    base = COMPAT if compat_dir is None else Path(compat_dir)
    lock = json.loads((base / "js/package-lock.json").read_text())["packages"]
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


def attach_boundaries(evidence, profile):
    """Match offline size tests to exact builds. 12 KiB probes only count when V2 runtime tests pass."""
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
            target["size_probes"] = _size_probes(
                profile["tested_at"],
                ((r["bytes"], r["boundary"] == "exact") for r in rows),
            )
    if builds:
        raise ValueError(f"Unmatched boundary builds: {sorted(builds)}")
    return evidence


@cache
def measurements():
    results = json.loads((COMPAT / "results.json").read_text())
    wires = json.loads((COMPAT / "wires.json").read_text())
    evidence = attach_boundaries(
        collect(results, wires),
        json.loads((COMPAT / "boundaries.json").read_text()),
    )
    evidence |= collect_projects(results, wires)
    # A project can share a tested package and still never receive V2 through it.
    skipped = {repo.lower() for repo in UNSCORED}
    return {repo: proof for repo, proof in evidence.items() if repo not in skipped}


def runtime_fields(repo, head=None):
    validate_tx_lifecycle()
    evidence = measurements().get(repo.lower())
    if not evidence:
        read_at = next((c for r, c in NO_READER.items() if r.lower() == repo.lower()), None)
        lc_entry = next((v for r, v in TX_LIFECYCLE.items() if r.lower() == repo.lower()), None)
        in_tx_lifecycle = lc_entry is not None
        # Both claims cover only the commit we read. A newer scan drops them.
        name, why = next(
            ((r, w) for r, w in UNSCORED.items() if r.lower() == repo.lower()),
            (None, None),
        )
        if head and head != read_at:
            read_at = None
        if lc_entry and head and head != lc_entry["commit"]:
            lc_entry = None
        if not read_at:
            lc_entry = None
        if why and head and head != why["commit"]:
            why = None
        return {
            "runtime_status": "UNTESTED",
            **({"no_reader": {"commit": read_at}} if read_at else {}),
            **({"tx_lifecycle": lc_entry} if lc_entry else {}),
            **({"source_only": True} if read_at and not in_tx_lifecycle else {}),
            **({"untested_reason": why["reason"]} if why else {}),
            **({"library_test": libraries()[name]} if why and name in libraries() else {}),
        }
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
            if k not in {"outcomes", "experimental", "size_probes", "pq_runtime"}
        }
    return fields


# Projects whose code outside the tested parser enforces a limit below 12,288 B at the recorded commit.
KIB12_CAPS = json.loads((COMPAT / "kib12-caps.json").read_text())


def kib12_capped(repo, head=None):
    cap = next((c for r, c in KIB12_CAPS.items() if r.lower() == repo.lower()), None)
    return bool(cap and (head is None or head == cap["commit"]))


def kib12_passed(repo, evidence, head=None):
    if not isinstance(evidence, dict) or kib12_capped(repo, head):
        return False
    probes = evidence.get("size_probes")
    exact = probes.get("exact_at_limit") if isinstance(probes, dict) else None
    probe = exact.get("12288") if isinstance(exact, dict) else None
    if not isinstance(probe, dict):
        return False
    tested, passed = probe.get("tested"), probe.get("passed")
    return type(tested) is int and type(passed) is int and tested > 0 and passed == tested


PQ_EXPECTED_RESULTS = {
    "verify": "verified",
    "reject": "rejected",
}


def pq_runtime_passed(repo, evidence, head=None):
    """Whether a stable build passed verified end-to-end PQ signing/verification tests."""
    pq = evidence.get("pq_runtime") if isinstance(evidence, dict) else None
    if not isinstance(pq, dict):
        return False
    tested, passed = pq.get("tested"), pq.get("passed")
    if type(tested) is not int or type(passed) is not int:
        return False
    if tested < 4 or passed != tested:
        return False
    outcomes = pq.get("outcomes")
    if not isinstance(outcomes, list) or len(outcomes) != tested:
        return False
    seen = set()
    pos_total = pos_passed = neg_total = neg_rejected = 0
    for item in outcomes:
        if not isinstance(item, dict):
            return False
        vector = item.get("vector")
        expected = item.get("expected")
        result = item.get("result")
        if (
            not isinstance(vector, str)
            or not vector.strip()
            or vector in seen
            or expected not in PQ_EXPECTED_RESULTS
            or result not in ("verified", "rejected")
        ):
            return False
        if "bytes" in item and (type(item["bytes"]) is not int or item["bytes"] <= 0):
            return False
        seen.add(vector)
        if expected == "verify":
            pos_total += 1
            if result == "verified":
                pos_passed += 1
        else:
            neg_total += 1
            if result == "rejected":
                neg_rejected += 1
    if pos_total == 0 or neg_total == 0:
        return False
    if pos_passed + neg_rejected != passed:
        return False
    if "positive_passed" in pq and (
        type(pq["positive_passed"]) is not int or pq["positive_passed"] != pos_passed
    ):
        return False
    if "negative_rejected" in pq and (
        type(pq["negative_rejected"]) is not int or pq["negative_rejected"] != neg_rejected
    ):
        return False
    return True


def score_fields(repo, checks, head=None):
    subtotal = sum(c["points"] for c in checks.values())
    fields = runtime_fields(repo, head)
    status = fields["runtime_status"]
    evidence = fields.get("runtime_evidence")
    source_only = bool(fields.get("source_only"))
    source_points = subtotal if source_only else subtotal // 2
    runtime_points = 0 if source_only else (20 if status == "PASSED" else 0)
    kib12_points = (
        0
        if source_only
        else (10 if status == "PASSED" and kib12_passed(repo, evidence, head) else 0)
    )
    pq_runtime_points = (
        0
        if source_only
        else (20 if status == "PASSED" and pq_runtime_passed(repo, evidence, head) else 0)
    )
    breakage_fail = any(
        checks.get(k, {}).get("status") == "FAIL"
        for k in ("off_curve", "wire_limit", "crypto_assumptions")
    )
    # A project whose reader or library reads no V2 transaction cannot score above 30.
    unread = status == "FAILED" or fields.get("library_test", {}).get("passed") == 0
    if source_only:
        score = min(60, source_points) if breakage_fail else source_points
    elif unread:
        score = min(30, source_points)
    else:
        score = source_points + runtime_points + kib12_points + pq_runtime_points
    # With no reader there is nothing to test, so these rows stay out of the grades and the average.
    no_reader = "no_reader" in fields
    grade = (
        "SOURCE"
        if no_reader
        else "BROAD"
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
        "kib12_points": kib12_points,
        "pq_runtime_points": pq_runtime_points,
        "score": score,
        "max_score": 100,
        "grade": grade,
    }
