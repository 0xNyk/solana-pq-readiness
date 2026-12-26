"""Reproduce the reviewed downstream compatibility results without updating them."""

import argparse
import hashlib
import json
import sys
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from compat import run as compat

GROUPS = {
    "node": ("wallets", "pay", "helius", "providers"),
    "native": ("c", "go-firehose"),
    "rust": ("agave", "views", "shredstream"),
    "stream": ("yellowstone",),
}
PROBES = {
    name: dict(compat.PROBES)[name] for group in GROUPS.values() for name in group
}
RESULTS = compat.HERE / "results.json"


def baseline(folder):
    if folder not in PROBES:
        raise ValueError("unsupported probe")
    saved = json.loads(RESULTS.read_text())
    return [
        row
        for section in compat.RESULT_SECTIONS
        for row in saved[section]
        if compat.row_probe(section, row) == folder
    ]


def index(rows):
    indexed = {}
    for row in rows:
        if not isinstance(row, dict):
            raise TypeError("malformed result")
        key = tuple(
            sorted(
                (k, v)
                for k, v in row.items()
                if k not in ("result", "refused_by", "tested_at", "error")
            )
        )
        field = "refused_by" if "vector" in row else "result"
        if (
            not all(isinstance(v, str) for _, v in key)
            or not isinstance(row.get(field), str)
            or not row[field]
            or ("result" in row and "refused_by" in row)
        ):
            raise ValueError("missing or malformed outcome")
        if key in indexed:
            raise ValueError("duplicate observation")
        indexed[key] = row[field]
    return indexed


def compare(folder, rows):
    reference = baseline(folder)
    report = {
        "probe": folder,
        "status": "incomplete",
        "expected": len(reference),
        "observed": len(rows),
        "changes": [],
    }
    try:
        before = index(reference)
        after = index(rows)
    except (ValueError, TypeError) as exc:
        return {**report, "reason": str(exc)}
    if not before or before.keys() != after.keys():
        return {
            **report,
            "reason": "fixture or version mismatch",
            "missing": [dict(k) for k in sorted(before.keys() - after.keys())],
            "unexpected": len(after.keys() - before.keys()),
        }
    changes = [
        {"case": dict(k), "before": v, "after": after[k]}
        for k, v in before.items()
        if after[k] != v
    ]
    return {
        **report,
        "status": "changed" if changes else "unchanged",
        "changes": changes,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument(
        "--group",
        choices=GROUPS,
        help="replay every probe in one runner group",
    )
    selection.add_argument(
        "--probe",
        choices=PROBES,
        help="replay one named probe",
    )
    parser.add_argument("--output", type=Path)
    parser.add_argument("--summary", type=Path)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Validate baseline case identities without executing third-party readers",
    )
    args = parser.parse_args()
    probes = (
        GROUPS[args.group] if args.group else (args.probe,) if args.probe else PROBES
    )
    runs = []
    digest = (
        hashlib.sha256(RESULTS.read_bytes()).hexdigest() if RESULTS.is_file() else None
    )
    for folder in probes:
        expected = 0
        try:
            expected = len(baseline(folder))
            rows = (
                baseline(folder) if args.check else compat.run((folder, PROBES[folder]))
            )
            report = compare(folder, rows)
        except (
            OSError,
            ValueError,
            TypeError,
            KeyError,
            AttributeError,
            SystemExit,
        ) as exc:
            print(f"{folder} failed: {exc}", file=sys.stderr)
            report = {
                "probe": folder,
                "status": "incomplete",
                "observed": 0,
                "expected": expected,
                "changes": [],
                "reason": "probe execution failed",
            }
        runs.append(report)
    result = {
        "schemaVersion": 1,
        "mode": "baseline" if args.check else "replay",
        "testedAt": datetime.now(UTC).isoformat(),
        "baselineSha256": digest,
        "runs": runs,
    }
    output = json.dumps(result, indent=2) + "\n"
    if args.output:
        args.output.write_text(output)
    else:
        print(output, end="")
    if args.summary:
        with args.summary.open("a") as summary:
            print(
                "### Downstream replay\n\nUnchanged means the pinned reader reproduced its recorded outcomes, including known failures.\n\n| Probe | Observations | Changes | Status |\n|---|---:|---:|---|",
                file=summary,
            )
            for run in runs:
                print(
                    f"| {run['probe']} | {run['observed']}/{run['expected']} | {len(run['changes'])} | {run['status']} |",
                    file=summary,
                )
    return (
        2
        if any(r["status"] == "incomplete" for r in runs)
        else int(any(r["status"] == "changed" for r in runs))
    )


if __name__ == "__main__":
    raise SystemExit(main())
