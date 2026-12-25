"""Replay scanner decisions and check scores before publishing a snapshot."""

import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
LEAN = "lean"
TOOLCHAIN = "leanprover/lean4:v4.36.0"
KEYS = {
    "scoreboard": "off_curve wire_limit crypto_assumptions txv2_config sdk_readiness",
    "constellation": "fee_efficiency dynamic_compute expiry_retry routing bundle_ordering",
}
GRADES = {"BROAD", "MODERATE", "LIMITED", "MINIMAL", "UNOBSERVED", "SOURCE"}
FLAGS = (
    "validator reject unsafeAta safeAta sizeSupport hardCap v1Only partialSelector newerCap "
    "pqSource pqDependency legacyCrypto fixedSignature abstractSigner header "
    "modernSdk sdkImported legacyCall legacySdk jsManifest"
).split()
COUNTS = ["directBudget", "optionalBudget"]
HITS = set(
    "price limit estimate adjusted_limit expiry retry send fanout proposers bundle confirm".split()
)

# These two pre-trace rows cannot be rescanned. Pin the exact historical
# classifications instead of allowing arbitrary source notes to bypass Lean.
ARCHIVE = {
    "scoreboard": ["PASS", "PASS", "PARTIAL", "FAIL", "PARTIAL"],
    "constellation": ["PASS", "PASS", "UNOBSERVED", "UNOBSERVED", "UNOBSERVED"],
}


def average(rows):
    """Average only the rows that have something to measure: a transaction reader or client code."""
    scored = [r["score"] for r in rows if r["grade"] != "SOURCE" and "no_client" not in r] or [r["score"] for r in rows]
    return round(sum(scored) / len(scored), 1)


def natural(n):
    if type(n) is not int or not 0 <= n <= 100:
        raise ValueError(f"Invalid point value {n!r}")
    return str(n)


def rules(index, facts):
    # Only emit fixed identifiers and validated literals into the Lean file.
    if index == "scoreboard":
        if not isinstance(facts, dict) or set(facts) != set(FLAGS + COUNTS):
            raise ValueError("Invalid PQ input fields")
        if any(type(facts[k]) is not bool for k in FLAGS):
            raise ValueError("Expected boolean matcher flags")
        fields = [f"{k} := {str(facts[k]).lower()}" for k in FLAGS]
        fields.extend(f"{k} := {natural(facts[k])}" for k in COUNTS)
        if max(facts[k] for k in COUNTS) > 5:
            raise ValueError("Budget counts exceed the scanner cap")
        return "pqRules { " + ", ".join(fields) + " }"
    if not isinstance(facts, list):
        raise ValueError("Expected a list of scopes")
    scopes = []
    for scope in facts:
        if not isinstance(scope, list) or not all(
            isinstance(h, str) and h in HITS for h in scope
        ):
            raise ValueError("Unknown Constellation signal")
        scopes.append("[" + ", ".join("." + h for h in scope) + "]")
    return "constellationRules [" + ", ".join(scopes) + "]"


def propositions(index, row):
    con = index == "constellation"
    signals = {
        "PASS": ".full",
        "PARTIAL": ".partialMatch",
        "UNOBSERVED" if con else "FAIL": ".absent",
    }
    keys = KEYS[index].split()
    if set(row["checks"]) != set(keys) or row["grade"] not in GRADES:
        raise ValueError("Unknown check or grade")
    claims, inputs = [], []
    for key in keys:
        check = row["checks"][key]
        if check["status"] not in signals:
            raise ValueError(f"Invalid {key} status")
        signal = signals[check["status"]]
        inputs.append(signal)
        claims.append(f"points {signal} = {natural(check['points'])}")
    if "scanner_inputs" in row:
        if "source_check" not in row:
            raise ValueError("Missing source check")
        receipt = row["source_check"]
        if (
            type(receipt["files"]) is not int
            or receipt["files"] <= 0
            or receipt["files"] != row["files_scanned"]
            or type(receipt["manifests"]) is not int
            or receipt["manifests"] < 0
            or (con and receipt["manifests"] != 0)
            or not re.fullmatch(r"[a-f0-9]{64}", receipt["sha256"])
        ):
            raise ValueError("Invalid source check")
        decision = rules(index, row["scanner_inputs"])
        claims.append(f"{decision} = [{', '.join(inputs)}]")
    elif not (
        "source_check" not in row
        and row["repo"] == "switchboard-xyz/solana-sdk"
        and row["head_sha"] == "2121341f9b4ac6afb2be9132a1db7a04d440fa22"
        and row.get("source_note")
        and [row["checks"][key]["status"] for key in keys] == ARCHIVE[index]
    ):
        raise ValueError("Missing scanner inputs")
    score = natural(row["score"])
    if con:
        from constellation import SENDERS

        nothing = row.get("scanner_inputs") == [] and row["repo"] not in SENDERS
        if row.get("no_client", False) is not nothing:
            raise ValueError("Client marker disagrees with the scanner inputs")
        claims.append(f"total {' '.join(inputs)} = {score}")
    else:
        from verification.runtime import kib12_capped, runtime_fields

        expected = runtime_fields(row["repo"], row["head_sha"])
        actual = {
            key: row[key]
            for key in ("runtime_status", "runtime_evidence", "v2_failure", "no_reader", "untested_reason", "library_test")
            if key in row
        }
        if json.dumps(actual, sort_keys=True) != json.dumps(expected, sort_keys=True):
            raise ValueError("V2 evidence differs from compatibility results")
        source = natural(row["source_score"])
        status = {
            "PASSED": ".passed",
            "FAILED": ".failed",
            "PARTIAL": ".incomplete",
            "UNTESTED": ".untested",
        }[expected["runtime_status"]]
        evidence = expected.get("runtime_evidence", {})
        outcomes = [
            {
                "ok": ".exact",
                "cannot read": ".unreadable",
                "different bytes": ".partialRead",
                "read only": ".partialRead",
                "blind signing": ".partialRead",
            }[item["result"]]
            for item in evidence.get("outcomes", [])
        ]
        counts = " ".join(
            natural(evidence.get(k, 0)) for k in ("fixtures", "passed", "unreadable")
        )
        tested = expected.get("library_test", {})
        library = f"(libraryUnread {natural(tested.get('fixtures', 0))} {natural(tested.get('passed', 0))})"
        probe12 = evidence.get("size_probes", {}).get("exact_at_limit", {}).get("12288", {})
        capped12 = str(kib12_capped(row["repo"], row["head_sha"])).lower()
        kib12 = f"(kib12Passed {natural(probe12.get('tested', 0))} {natural(probe12.get('passed', 0))} {capped12})"
        pq_rt = evidence.get("pq_runtime", {})
        pq_runtime = f"(pqRuntimePassed {natural(pq_rt.get('tested', 0))} {natural(pq_rt.get('passed', 0))})"
        no_reader = str("no_reader" in expected).lower()
        claims.extend(
            [
                f"total {' '.join(inputs)} = {source}",
                f"matchesEvidence [{', '.join(outcomes)}] {counts} = true",
                f"runtimeStatus {counts} = {status}",
                f"sourcePoints {source} = {natural(row['source_points'])}",
                f"runtimePoints {status} = {natural(row['runtime_points'])}",
                f"kib12Points {status} {kib12} = {natural(row['kib12_points'])}",
                f"pqRuntimePoints {status} {pq_runtime} = {natural(row['pq_runtime_points'])}",
                f"publishedScore {status} {library} {kib12} {pq_runtime} {source} = {score}",
                f"maxScore {no_reader} = {natural(row['max_score'])}",
            ]
        )
    claims.append(f"grade {str(con).lower()} {'false' if con else no_reader} {score} = .{row['grade'].lower()}")
    return "example : " + " ∧ ".join(claims) + " := by decide"


def verify_snapshot(index, data):
    rows = data["repos"]
    if (
        not rows
        or len(rows) != data["total_repos"]
        or len({r["repo"].lower() for r in rows}) != len(rows)
    ):
        raise ValueError(f"Missing or duplicate rows in {index}")
    source = Path(__file__).with_name("Scores.lean").read_text().splitlines()
    locations = {}
    for row in rows:
        locations[len(source) + 1] = row["repo"]
        try:
            source.append(propositions(index, row))
        except (ValueError, KeyError, TypeError) as error:
            raise ValueError(f"{row['repo']}: {error}") from error
    if data["avg_score"] != average(rows):
        raise ValueError(f"Wrong average in {index}")
    if index == "scoreboard" and "grade_counts" in data:
        runtime_counts = {
            status: sum(r["runtime_status"] == status for r in rows)
            for status in ("PASSED", "PARTIAL", "FAILED", "UNTESTED")
        }
        if data.get("runtime_counts") != runtime_counts:
            raise ValueError("Runtime counts disagree with repository rows")
    if "grade_counts" in data:
        counts = {
            g: sum(r["grade"] == g for r in rows) for g in GRADES - {"UNOBSERVED"}
        }
        if counts != data["grade_counts"]:
            raise ValueError("Grade counts disagree with repository rows")
    if "check_stats" in data:
        for key in KEYS[index].split():
            statuses = [r["checks"][key]["status"] for r in rows]
            fails, partials = statuses.count("FAIL"), statuses.count("PARTIAL")
            expected = {
                "fail_count": fails,
                "partial_count": partials,
                "pass_count": statuses.count("PASS"),
                "fail_pct": round(100 * fails / len(rows), 1),
                "non_pass_pct": round(100 * (fails + partials) / len(rows), 1),
            }
            if data["check_stats"][key] != expected:
                raise ValueError(f"Incorrect check totals for {key}")
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "Snapshot.lean"
        path.write_text("\n".join(source) + "\n")
        try:
            result = subprocess.run(
                [LEAN, "+" + TOOLCHAIN, "-DwarningAsError=true", str(path)],
                capture_output=True,
                text=True,
                timeout=180,
            )
        except (OSError, subprocess.TimeoutExpired) as error:
            raise RuntimeError(
                f"Cannot run Lean. Install Elan and {TOOLCHAIN}. {error}"
            ) from error
        if result.returncode:
            log = result.stdout + result.stderr
            failed = [
                locations[int(n)]
                for n in re.findall(r"Snapshot\.lean:(\d+):", log)
                if int(n) in locations
            ]
            raise RuntimeError(
                f"Lean rejected {index} {', '.join(failed)}\n{log[:1200]}"
            )
    traced = sum("scanner_inputs" in row for row in rows)
    print(
        f"Lean checked {index}: {traced} rows with scanner inputs, {len(rows)} scores "
        f"({len(rows) - traced} archived without matcher inputs)."
    )


def main():
    sys.path.insert(0, str(ROOT))
    import audit

    inventory = {item[1].lower() for item in audit.REPOS}
    for index in ("scoreboard", "constellation"):
        data = json.loads((ROOT / "data" / f"{index}.json").read_text())
        if index == "scoreboard" and not {
            "check_stats",
            "grade_counts",
            "runtime_counts",
        }.issubset(data):
            raise ValueError(f"Missing publication totals in {index}")
        if {r["repo"].lower() for r in data["repos"]} != inventory:
            raise ValueError(f"Repository inventory mismatch in {index}")
        verify_snapshot(index, data)


if __name__ == "__main__":
    main()
