#!/usr/bin/env python3
"""Import a reviewed interop artifact as concise, offline site evidence."""

import argparse
import json
import re
import sys
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
from scripts import interop_retest

DEFAULT_OUTPUT = ROOT / "data" / "reviewed-retests.json"
COMMIT = re.compile(r"[0-9a-f]{40}")
RUN_ID = re.compile(r"[0-9]+")


def load_artifact(path):
    """Validate one completed SDK workflow artifact and return site-safe rows."""
    artifact = json.loads(path.read_text())
    if (
        not isinstance(artifact, dict)
        or artifact.get("schema_version") != 1
        or artifact.get("advisory") is not True
    ):
        raise ValueError("unsupported artifact schema")
    tested_at = artifact.get("generated_at")
    try:
        parsed_at = (
            datetime.fromisoformat(tested_at) if isinstance(tested_at, str) else None
        )
    except ValueError:
        parsed_at = None
    if (
        parsed_at is None
        or parsed_at.tzinfo is None
        or parsed_at.utcoffset() != UTC.utcoffset(parsed_at)
    ):
        raise ValueError("artifact has no UTC generated_at timestamp")
    groups = artifact.get("runs")
    if not isinstance(groups, list) or not groups:
        raise ValueError("artifact has no SDK results")
    targets = {target["package"]: target for target in interop_retest.load_targets()}
    rows = []
    packages = set()
    for group in groups:
        if not isinstance(group, dict) or group.get("incomplete"):
            raise ValueError("artifact has an incomplete SDK result")
        package = group.get("package")
        target = targets.get(package)
        if target is None or package in packages:
            raise ValueError("artifact has an unsupported or duplicate SDK package")
        packages.add(package)
        latest = group.get("latest_version")
        if not isinstance(latest, str) or not interop_retest.VERSION.fullmatch(latest):
            raise ValueError("artifact has no valid latest SDK version")
        runs = group.get("runs")
        if not isinstance(runs, list) or not runs:
            raise ValueError("artifact has no completed SDK builds")
        required = {target["baseline"], target["preview"], latest}
        seen = set()
        for run in runs:
            if not isinstance(run, dict) or run.get("complete") is not True:
                raise ValueError("artifact has an invalid SDK run")
            version = run.get("version")
            if not isinstance(version, str) or not interop_retest.VERSION.fullmatch(
                version
            ):
                raise ValueError("artifact has an invalid SDK version")
            if version in seen:
                raise ValueError("artifact has duplicate SDK versions")
            seen.add(version)
            checked = interop_retest.validate_run(target, version, run)
            if not checked.get("complete"):
                raise ValueError(
                    "artifact has invalid fixture outcomes: "
                    + "; ".join(checked["diagnostics"])
                )
            rows.append(
                {
                    "sdk": package,
                    "version": version,
                    "testedAt": tested_at,
                    **({"installPin": checked["installPin"]} if checked.get("installPin") else {}),
                    "outcomes": [
                        {
                            "transaction": outcome["transaction"],
                            "format": outcome["format"],
                            "result": outcome["result"],
                        }
                        for outcome in checked["outcomes"]
                    ],
                }
            )
        if not required.issubset(seen):
            raise ValueError(
                "artifact is missing baseline, preview, or latest SDK build"
            )
    return rows


def publish(artifact_path, run_id, commit, output=DEFAULT_OUTPUT):
    if not RUN_ID.fullmatch(run_id):
        raise ValueError("run id must contain digits only")
    if not COMMIT.fullmatch(commit):
        raise ValueError("commit must be a lowercase 40-character SHA")
    rows = load_artifact(artifact_path)
    for row in rows:
        row["runId"] = run_id
        row["commit"] = commit
    previous = json.loads(output.read_text()) if output.exists() else []
    if not isinstance(previous, list) or not all(
        isinstance(row, dict) for row in previous
    ):
        raise ValueError("reviewed evidence must be an array of objects")
    merged = {(row.get("sdk"), row.get("version")): row for row in previous}
    for row in rows:
        key = (row["sdk"], row["version"])
        prior = merged.get(key)
        # A reviewed artifact cannot roll a later observation backwards.
        if not isinstance(prior, dict) or datetime.fromisoformat(
            prior["testedAt"]
        ) <= datetime.fromisoformat(row["testedAt"]):
            merged[key] = row
    published = sorted(
        merged.values(), key=lambda row: (row.get("sdk", ""), row.get("version", ""))
    )
    output.write_text(json.dumps(published, indent=2) + "\n")
    return published


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("artifact", type=Path)
    parser.add_argument("--run-id", required=True)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    publish(args.artifact, args.run_id, args.commit, args.output)


if __name__ == "__main__":
    main()
