#!/usr/bin/env python3
"""Freeze only the evidence needed by the first SolPQ Sync comparison.

Usage: python3 scripts/sync_baseline.py <commit>

The command reads a historical scoreboard from Git and writes data/sync-base.json.
It deliberately omits scores because score-model changes must not appear as
ecosystem progress.
"""

from __future__ import annotations

from datetime import datetime
import json
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "sync-base.json"


def historical_scoreboard(commit: str) -> dict:
    raw = subprocess.check_output(
        ["git", "show", f"{commit}:data/scoreboard.json"], cwd=ROOT, text=True
    )
    return json.loads(raw)


def compact(row: dict) -> dict:
    def evidence_fields(evidence: dict | None) -> dict | None:
        return {
            key: evidence[key]
            for key in ("package", "version", "fixtures", "passed", "tested_at")
            if evidence and key in evidence
        } or None

    return {
        "repo": row["repo"],
        "head_sha": row["head_sha"],
        "short_sha": row["short_sha"],
        "runtime_status": row["runtime_status"],
        "runtime_evidence": evidence_fields(row.get("runtime_evidence")),
        "library_test": evidence_fields(row.get("library_test")),
    }


def main() -> None:
    if len(sys.argv) != 2 or not sys.argv[1].strip():
        raise SystemExit("usage: sync_baseline.py <historical commit>")
    commit = subprocess.check_output(
        ["git", "rev-parse", "--verify", sys.argv[1] + "^{commit}"],
        cwd=ROOT,
        text=True,
    ).strip()
    snapshot = historical_scoreboard(commit)
    current = json.loads((ROOT / "data/scoreboard.json").read_text())
    if datetime.fromisoformat(snapshot["generated_at"]) >= datetime.fromisoformat(current["generated_at"]):
        raise SystemExit("The baseline must predate the current snapshot")
    output = {
        "schema": 1,
        "base_commit": commit,
        "base_at": snapshot["generated_at"],
        "repositories": [compact(row) for row in snapshot["repos"]],
    }
    OUT.write_text(json.dumps(output, indent=2, sort_keys=True) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)} from {commit[:12]} ({len(output['repositories'])} repositories)")


if __name__ == "__main__":
    main()
