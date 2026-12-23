"""Generate closed Lean propositions from the two published JSON snapshots."""
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
KEYS = {
    "scoreboard": "off_curve wire_limit crypto_assumptions txv2_config sdk_readiness",
    "constellation": "fee_efficiency dynamic_compute expiry_retry routing bundle_ordering",
}
GRADES = {"BROAD", "MODERATE", "LIMITED", "MINIMAL", "UNOBSERVED"}


def natural(n):
    if type(n) is not int or not 0 <= n <= 100:
        raise ValueError(f"Invalid point value {n!r}")
    return str(n)


def propositions(index, row):
    con = index == "constellation"
    signals = {"PASS": ".full", "PARTIAL": ".partialMatch",
               "UNOBSERVED" if con else "FAIL": ".absent"}
    keys = KEYS[index].split()
    if set(row["checks"]) != set(keys) or row["grade"] not in GRADES:
        raise ValueError(f"Unknown check or grade for {row['repo']}")
    claims, inputs = [], []
    for key in keys:
        check = row["checks"][key]
        signal = signals[check["status"]]
        inputs.append(signal)
        claims.append(f"points {signal} = {natural(check['points'])}")
    score = natural(row["score"])
    claims.append(f"total {' '.join(inputs)} = {score}")
    claims.append(f"grade {str(con).lower()} {score} = .{row['grade'].lower()}")
    return "example : " + " ∧ ".join(claims) + " := by decide"


def main():
    source = [Path(__file__).with_name("Scores.lean").read_text()]
    count = 0
    for index in KEYS:
        data = json.loads((ROOT / "data" / f"{index}.json").read_text())
        rows = data["repos"]
        if not rows or len(rows) != data["total_repos"] or len({r["repo"] for r in rows}) != len(rows):
            raise ValueError(f"Missing or duplicate rows in {index}")
        for row in rows:
            source.append(propositions(index, row))
            count += 1
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "Snapshot.lean"
        path.write_text("\n".join(source) + "\n")
        subprocess.run(["lean", "+leanprover/lean4:v4.36.0", "-DwarningAsError=true", str(path)], check=True)
    print(f"Lean checked {count} rows across both indexes.")


if __name__ == "__main__":
    main()
