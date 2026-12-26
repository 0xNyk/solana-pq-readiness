#!/usr/bin/env python3
"""Read a bundled SolPQ report or compare a local Git checkout with a commit."""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from contextlib import redirect_stdout
from pathlib import Path
from urllib.parse import quote

import audit
import constellation
from verification.check import verify_snapshot
from verification.source import extractor, verify_sources


def git(root, *args):
    return subprocess.check_output(
        ["git", "-C", root, *args],
        stderr=subprocess.PIPE,
        timeout=120,
        env={**os.environ, "GIT_NO_LAZY_FETCH": "1", "GIT_TERMINAL_PROMPT": "0"},
    )


def selected(name, paths):
    path = Path(name)
    if paths and not any(name == p or name.startswith(p + "/") for p in paths):
        return False
    if path.name in {"package.json", "Cargo.toml"}:
        chosen = not any(
            p.startswith(".") or p.lower() in audit.SKIP_DIRS for p in path.parts[:-1]
        )
    else:
        chosen = audit.is_source_file(name)
    # Only a file that the scanner would read can stop the scan.
    if chosen and (path.is_absolute() or ".." in path.parts or "\\" in name):
        raise ValueError(f"Unsupported Git path {name!r}")
    return chosen


def save(dest, name, data):
    path = dest / name
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as f:
        f.write(data)


def working_files(root, dest, paths):
    names = git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard")
    for raw in sorted(set(names.split(b"\0"))):
        name = os.fsdecode(raw)
        if not name or not selected(name, paths):
            continue
        path = root / name
        if not path.is_file() or path.resolve() != path:
            continue
        if (
            path.name not in {"package.json", "Cargo.toml"}
            and path.stat().st_size > 512000
        ):
            continue
        save(dest, name, path.read_bytes())


def committed_files(root, dest, paths, sha):
    # Read regular blobs in a single batch. Never switch branches or run a checkout filter.
    files = []
    for entry in git(root, "ls-tree", "-rlz", sha).split(b"\0"):
        if not entry:
            continue
        meta, raw = entry.split(b"\t", 1)
        mode, _, oid, size = meta.split()
        name = os.fsdecode(raw)
        if mode not in (b"100644", b"100755") or not selected(name, paths):
            continue
        if Path(name).name in {"package.json", "Cargo.toml"} or int(size) <= 512000:
            files.append((name, oid))
    with tempfile.TemporaryFile() as batch:
        batch.writelines(oid + b"\n" for _, oid in files)
        batch.seek(0)
        with subprocess.Popen(
            ["git", "-C", root, "cat-file", "--batch"],
            stdin=batch,
            stdout=subprocess.PIPE,
            env={**os.environ, "GIT_NO_LAZY_FETCH": "1", "GIT_TERMINAL_PROMPT": "0"},
        ) as proc:
            for name, oid in files:
                header = proc.stdout.readline().split()
                if len(header) != 3 or header[:2] != [oid, b"blob"]:
                    raise ValueError(f"Missing Git blob for {name}")
                data = proc.stdout.read(int(header[2]))
                if proc.stdout.read(1) != b"\n":
                    raise ValueError(f"Incomplete Git blob for {name}")
                save(dest, name, data)
            if proc.wait():
                raise ValueError("Could not read base commit")


def scan(root, item, sha, lean, index, base=False):
    repo = item[1]
    con = index == "constellation"
    dataset = "constellation" if con else "scoreboard"
    paths = audit.SOLANA_PATHS.get(repo)
    with tempfile.TemporaryDirectory(prefix="solpq-") as tmp:
        dest = Path(tmp)
        if base:
            committed_files(root, dest, paths, sha)
        else:
            working_files(root, dest, paths)
        if paths and any(not (dest / p).exists() for p in paths):
            raise ValueError(
                "Missing configured Solana paths. Check the repository and checkout scope."
            )
        meta = {
            "full_name": repo,
            "html_url": "https://github.com/" + repo,
            "stars": 0,
            "language": "",
            "default_branch": "",
            "pushed_at": "",
        }
        if con:
            row = dict(
                repo=repo, head_sha=sha, **constellation.analyze(dest, repo, sha)
            )
        else:
            row = audit.analyze_checkout(item, dest, meta, sha)
        if not row["files_scanned"]:
            raise ValueError(
                "No eligible source files in "
                + ("base commit" if base else "working tree")
            )
        if lean:
            row["source_check"] = verify_sources(extractor(), dest, dataset, row)
            with redirect_stdout(sys.stderr):
                verify_snapshot(
                    dataset,
                    {"repos": [row], "total_repos": 1, "avg_score": row["score"]},
                )
        # An edited file does not have a permalink. Never emit source lines into CI logs.
        for check in row["checks"].values():
            check["evidence"] = [
                {"file": e["file"], "line": e["line"]} for e in check["evidence"]
            ]
        result = {
            "source_score": sum(c["points"] for c in row["checks"].values()),
            "files_scanned": row["files_scanned"],
            "checks": row["checks"],
        }
        if con:
            result["no_client"] = row.get("no_client", False)
        if lean:
            result["source_check"] = row["source_check"]
        return result


def compare(args):
    root = args.path.resolve()
    if (
        Path(
            os.fsdecode(git(root, "rev-parse", "--show-toplevel")).rstrip("\n")
        ).resolve()
        != root
    ):
        raise ValueError("Pass the root of the Git working tree")
    entries = git(root, "ls-files", "-t", "-z").split(b"\0")
    if any(entry.startswith((b"S ", b"M ")) for entry in entries):
        raise ValueError("Use a full checkout with no unresolved merges")
    sha = git(root, "rev-parse", "--verify", "HEAD").decode().strip()
    if not re.fullmatch(r"[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+", args.repo):
        raise ValueError("Expected --repo OWNER/REPOSITORY")
    item = next(
        (i for i in audit.REPOS if i[1].lower() == args.repo.lower()),
        ("Local", args.repo, args.repo, None),
    )
    base_sha = None
    if args.base is not None:
        if not args.base.strip():
            raise ValueError("Expected a non-empty --base ref")
        try:
            base_sha = (
                git(
                    root,
                    "rev-parse",
                    "--verify",
                    "--end-of-options",
                    args.base + "^{commit}",
                )
                .decode()
                .strip()
            )
        except subprocess.CalledProcessError as error:
            raise ValueError(
                f"Base commit {args.base!r} is unavailable. Fetch the base revision in the target checkout."
            ) from error
    current = scan(root, item, sha, args.lean, args.index)
    result = dict(
        kind="working-tree",
        index=args.index,
        repo=item[1],
        head_sha=sha,
        lean=args.lean,
        **current,
    )
    if base_sha:
        base = scan(root, item, base_sha, args.lean, args.index, True)
        diff = {
            key: c["points"] - base["checks"][key]["points"]
            for key, c in current["checks"].items()
        }
        result.update(
            base_sha=base_sha,
            base_source_score=base["source_score"],
            point_changes=diff,
            regressions=[k for k, d in diff.items() if d < 0],
        )
    return result


def report(args):
    con = args.index == "constellation"
    filename = "constellation.json" if con else "scoreboard.json"
    snapshot = json.loads((audit.DATA_DIR / filename).read_text())
    for row in snapshot["repos"]:
        if row["repo"].lower() == args.repo.lower():
            return dict(
                kind="snapshot",
                index=args.index,
                generated_at=snapshot["generated_at"],
                report_url=f"https://solpq.xyz/repositories/{row['repo'].lower()}/"
                + ("#constellation" if con else ""),
                **({"source_score": row["score"]} if con else {}),
                **row,
            )
    raise ValueError(
        "Repository missing from selected bundled index. Use check for a local project."
    )


def render(result):
    print(f"{result['repo']}  {result['kind']}  HEAD {result['head_sha']}")
    if result.get("default_branch"):
        print(f"Scanned branch {result['default_branch']}")
    if result.get("source_note"):
        print(result["source_note"])
    print(
        f"Raw source subtotal {result['source_score']}/100 · {result['files_scanned']} files"
    )
    if result["index"] == "constellation":
        print("Constellation · source evidence only")
    if result["kind"] == "snapshot":
        print(
            f"Published {result['score']}/{result.get('max_score', 100)} · {result['generated_at']} · {result['report_url']}"
        )
    if result["kind"] == "snapshot" and result["index"] == "pq":
        if result.get("source_only"):
            print(
                f"Track 2 (source-only) · Source {result['source_points']}/100 · "
                f"V2 {result['runtime_status']}"
            )
            if result["score"] < result["source_points"]:
                print("Breakage FAIL caps source-only score at 60.")
        else:
            print(
                f"Source {result['source_points']}/50 · "
                f"V2 8 KiB {result['runtime_points']}/20 · "
                f"12 KiB {result.get('kib12_points', 0)}/10 · "
                f"PQ runtime {result.get('pq_runtime_points', 0)}/20 · "
                f"V2 {result['runtime_status']}"
            )
        if n := result.get("no_reader"):
            print(f"No shipped code decodes a raw transaction. Read at {n['commit'][:8]}.")
        if lc := result.get("tx_lifecycle"):
            print(f"Track 1 ({lc['role']}): {lc['reason']}")
        if why := result.get("untested_reason"):
            print(f"Why V2 is unscored: {why}")
        if test := result.get("library_test"):
            print(f"{test['uses']} {test['package']} {test['version']} read {test['passed']} of {test['fixtures']} V2 tests.")
            if test["passed"] == 0:
                print("Overall cap 30.")
        if result["runtime_status"] == "FAILED":
            print("No V2 fixtures read. Overall cap 30.")
        if f := result.get("runtime_evidence"):
            print(
                f"{f['package']} {f['version']} · {f['passed']}/{f['fixtures']} · {f['tested_at']}"
            )
            for item in f["outcomes"]:
                print(f"  {item['bytes']:,} B · {item['result']} · {item['transaction'][:12]}")
            for build in f.get("experimental", []):
                print(f"Experimental {build['version']} · {build['passed']}/{f['fixtures']} · unscored")
            for build in [f, *f.get("experimental", [])]:
                if probes := build.get("size_probes"):
                    counts = probes["exact_at_limit"]
                    summary = " · ".join(
                        f"{int(limit) // 1024} KiB {item['passed']}/{item['tested']}"
                        for limit, item in counts.items()
                    )
                    suffix = " · unscored" if build is not f else ""
                    print(f"Offline exact round trips · {build['version']} · {summary}{suffix}")
            print(compatibility_link(f))
    elif result["kind"] != "snapshot":
        print(
            "Source only. No local runtime test. Lean cross-check "
            + ("passed" if result["lean"] else "off")
        )
    if "base_sha" in result:
        print(f"Base {result['base_sha']} · {result['base_source_score']}/100")
    for key, c in result["checks"].items():
        delta = f" ({result['point_changes'][key]:+d})" if "base_sha" in result else ""
        print(f"\n{c['status']:7} {key} {c['points']}/20{delta}")
        print("  " + c["summary"])
        for e in c["evidence"]:
            print("  " + e.get("url", f"{e['file']}:{e['line']}"))
        if c["fix"] and c["status"] != "PASS":
            print("  Next: " + c["fix"])
    if "regressions" in result:
        print("\nRegressions: " + (", ".join(result["regressions"]) or "none"))


SARIF_SCHEMA = "https://json.schemastore.org/sarif-2.1.0.json"
SARIF_RULES = {
    "pq": (
        (
            "off_curve",
            "Off-curve accounts",
            "Checks for off-curve / PDA account handling issues such as missing allowOwnerOffCurve or strict curve checks.",
        ),
        (
            "wire_limit",
            "Transaction size limits",
            "Checks for hardcoded 1,232-byte or 4,096-byte transaction wire limits incompatible with 8-12 KiB TxV2 transactions.",
        ),
        (
            "crypto_assumptions",
            "Cryptographic signature assumptions",
            "Checks for hardcoded 64-byte signature sizes, Ed25519 coupling, or missing post-quantum signature support.",
        ),
        (
            "txv2_config",
            "TxV2 compute & priority fees",
            "Checks for TxV2 transaction configuration, compute unit budgets, and priority fee handling.",
        ),
        (
            "sdk_readiness",
            "SDK & dependency readiness",
            "Checks Solana SDK versions and legacy web3.js / spl-token dependency patterns for TxV2 readiness.",
        ),
    ),
    "constellation": (
        (
            "fee_efficiency",
            "Fee efficiency",
            "Checks that priority fee and compute unit limit settings are configured together.",
        ),
        (
            "dynamic_compute",
            "Dynamic compute",
            "Checks that compute usage is estimated before setting a compute unit limit.",
        ),
        (
            "expiry_retry",
            "Expiry and retries",
            "Checks for transaction blockhash lifetime tracking paired with bounded retry controls.",
        ),
        (
            "routing",
            "Multi-proposer routing",
            "Checks for leader fanout or multi-proposer transaction submission calls.",
        ),
        (
            "bundle_ordering",
            "Bundle handling",
            "Checks that bundle simulation or status observation is paired with individual transaction confirmation.",
        ),
    ),
}


def _sarif_uri(raw_path):
    if not isinstance(raw_path, str) or not raw_path.strip():
        return None
    path = raw_path.replace("\\", "/")
    while path.startswith("./"):
        path = path[2:]
    path = path.lstrip("/")
    if not path or not path.strip():
        return None
    return quote(path, safe="/-._~")


def check_guide(key):
    # Only public rule identifiers belong in links, never checkout details.
    return f"https://solpq.xyz/developers/#check-{key}"


def to_sarif(result):
    index = result["index"]
    rules = [
        {
            "id": f"solpq/{index}/{key}",
            "name": name,
            "shortDescription": {"text": description},
            "helpUri": check_guide(key),
        }
        for key, name, description in SARIF_RULES[index]
    ]
    sarif_results = []
    checks_summary = {}
    for key, check in result["checks"].items():
        status = check["status"]
        evidence = check.get("evidence") or []
        checks_summary[key] = {
            "status": status,
            "points": check["points"],
            "summary": check.get("summary", ""),
            "fix": check.get("fix", ""),
            "evidence_count": len(evidence),
        }
        if status == "PASS":
            continue
        level = (
            "error"
            if status == "FAIL"
            else "note"
            if status == "UNOBSERVED"
            else "warning"
        )
        rule_id = f"solpq/{index}/{key}"
        base_parts = []
        if check.get("summary"):
            base_parts.append(check["summary"])
        if check.get("fix"):
            base_parts.append(f"Fix: {check['fix']}")
        for ev in evidence:
            uri = _sarif_uri(ev.get("file"))
            if uri is None:
                continue
            parts = list(base_parts)
            line = ev.get("line")
            has_line = isinstance(line, int) and not isinstance(line, bool) and line > 0
            if ev.get("snippet"):
                parts.append(f"Snippet: {ev['snippet']}")
            else:
                loc = f"{ev['file']}:{line}" if has_line else ev["file"]
                parts.append(f"Location: {loc}")
            physical = {"artifactLocation": {"uri": uri}}
            if has_line:
                physical["region"] = {"startLine": line}
            sarif_results.append(
                {
                    "ruleId": rule_id,
                    "level": level,
                    "message": {"text": " ".join(parts) or f"{key} ({status})"},
                    "locations": [{"physicalLocation": physical}],
                }
            )
    properties = {
        "repo": result["repo"],
        "index": index,
        "head_sha": result["head_sha"],
        "source_score": result["source_score"],
        "files_scanned": result["files_scanned"],
        "checks": checks_summary,
    }
    if "base_sha" in result:
        properties["base_sha"] = result["base_sha"]
        properties["base_source_score"] = result["base_source_score"]
        properties["point_changes"] = result["point_changes"]
        properties["regressions"] = result["regressions"]
    return {
        "$schema": SARIF_SCHEMA,
        "version": "2.1.0",
        "runs": [
            {
                "tool": {
                    "driver": {
                        "name": "SolPQ",
                        "informationUri": "https://solpq.xyz",
                        "rules": rules,
                    }
                },
                "results": sarif_results,
                "properties": properties,
            }
        ],
    }


def compatibility_link(evidence):
    # Same table as the report page in app/Evidence.tsx.
    if evidence.get("entry"):
        anchor = "project-tests"
    elif evidence.get("decoder"):
        anchor = "code-matrix"
    else:
        anchor = "sdk-tests"
    return "https://solpq.xyz/transactions/#" + anchor


def github_summary(result):
    """Render only scanner-owned labels and metrics, never paths or source text."""
    index = result["index"]
    title = "Constellation" if index == "constellation" else "Post-quantum"
    compared = "base_sha" in result
    changes = result.get("point_changes", {})
    losses = result.get("regressions", [])
    score = result["source_score"]
    lines = [f"## SolPQ · {title}", ""]
    if compared:
        count = len(losses)
        verdict = f"{count} regression{'s' if count != 1 else ''}" if count else "No regressions"
        before = result["base_source_score"]
        lines.append(f"**{verdict}** · Source score {before} → {score}/100 ({score - before:+d})")
        lines.append(f"\nBase `{result['base_sha'][:12]}` · Working tree at `{result['head_sha'][:12]}`")
    else:
        lines.append(f"**Source score {score}/100** · No base supplied. Regressions were not evaluated.")
        lines.append(f"\nWorking tree at `{result['head_sha'][:12]}`")
    if result.get("no_client"):
        lines.append("\nNo transaction client was identified in the scanned source.")
    lines.extend(["", "| Check | Status | Points | Change |", "| --- | --- | ---: | ---: |"])
    for key, name, _ in sorted(SARIF_RULES[index], key=lambda rule: rule[0] not in losses):
        check = result["checks"][key]
        delta = f"{changes[key]:+d}" if compared else "—"
        label = f"[{name}]({check_guide(key)}) (`{key}`)"
        if key in losses:
            label = f"**{label}**"
            delta = f"**{delta}**"
        lines.append(f"| {label} | {check['status']} | {check['points']}/20 | {delta} |")
    if losses:
        lines.append("\nReview the checks that lost points. Gains in other checks do not offset a regression.")
    path = "constellation/" if index == "constellation" else ""
    lines.append(f"\n[Scoring rules](https://solpq.xyz/{path}#scoring) · Source checks do not establish runtime compatibility.")
    return "\n".join(lines) + "\n\n"


def append_github_summary(result):
    destination = os.environ.get("GITHUB_STEP_SUMMARY")
    if not destination:
        print("Skipping job summary: GITHUB_STEP_SUMMARY is unset.", file=sys.stderr)
        return
    try:
        with open(destination, "a", encoding="utf-8") as output:
            output.write(github_summary(result))
    except OSError:
        # A runner reporting failure must not change the scanner's exit code.
        print("Could not write the GitHub job summary.", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    published = commands.add_parser(
        "report", help="Show a report from this clone's bundled snapshot"
    )
    published.add_argument("repo", metavar="OWNER/REPO")
    local = commands.add_parser(
        "check", help="Scan a Git working tree without publishing"
    )
    local.add_argument(
        "path",
        type=Path,
        metavar="PATH",
        help="Root of a full Git checkout with a commit",
    )
    local.add_argument(
        "--repo",
        required=True,
        help="Upstream OWNER/REPO for scope and validator rules",
    )
    local.add_argument("--base", help="Compare with a local commit or ref, e.g. HEAD")
    local.add_argument(
        "--fail-on-regression",
        action="store_true",
        help="Exit 1 if any check loses points against --base",
    )
    local.add_argument(
        "--lean",
        action="store_true",
        help="Cross-check extraction and verdicts with pinned Lean",
    )
    local.add_argument(
        "--github-summary",
        action="store_true",
        help="Append a source score table to GITHUB_STEP_SUMMARY when available",
    )
    local.add_argument(
        "--sarif",
        action="store_true",
        help="Write one SARIF 2.1.0 document to stdout",
    )
    for command in [local, published]:
        command.add_argument("--index", choices=("pq", "constellation"), default="pq")
        command.add_argument(
            "--json", action="store_true", help="Write one JSON document to stdout"
        )
    args = parser.parse_args()
    if args.command == "check" and args.json and args.sarif:
        parser.error("--sarif cannot be combined with --json")
    if args.command == "check" and args.fail_on_regression and not args.base:
        parser.error("--fail-on-regression requires --base")
    try:
        result = report(args) if args.command == "report" else compare(args)
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        parser.error(str(error))
    if getattr(args, "github_summary", False):
        append_github_summary(result)
    if args.json:
        print(json.dumps(result, indent=2))
    elif getattr(args, "sarif", False):
        print(json.dumps(to_sarif(result), indent=2))
    else:
        render(result)
    return int(
        bool(getattr(args, "fail_on_regression", False) and result["regressions"])
    )


if __name__ == "__main__":
    sys.exit(main())
