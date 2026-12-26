#!/usr/bin/env python3
"""Check release metadata and retest exact published SDK versions against local V2 wires."""

import argparse
import json
import os
import re
import subprocess
import tempfile
from datetime import UTC, datetime
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
TARGETS = ROOT / "data" / "interop-retest-targets.json"
VERSION = re.compile(
    r"[0-9]+[.][0-9]+[.][0-9]+(?:-[a-zA-Z0-9-]+(?:[.][a-zA-Z0-9-]+)*)?"
)
RESOLVED = ROOT / "data" / "resolved-dependencies.json"
RESULTS = ROOT / "compat" / "results.json"
SCOREBOARD = ROOT / "data" / "scoreboard.json"


def fixture_contract():
    """Return the immutable set of fixture ids and formats a probe must report."""
    wires = json.loads((ROOT / "compat" / "wires.json").read_text())
    return {wire["transaction"]: wire["format"] for wire in wires}


def load_targets():
    data = json.loads(TARGETS.read_text())
    if data.get("schema_version") != 1:
        raise ValueError("unsupported target schema")
    expected = sorted(fixture_contract())
    reviewed = json.loads(RESULTS.read_text())["tests"]
    for target in data["targets"]:
        for version in (target["baseline"], target["preview"]):
            observed = sorted(
                row["transaction"]
                for row in reviewed
                if row["sdk"] == target["package"] and row["version"] == version
            )
            if not expected or observed != expected:
                raise ValueError(
                    f"Missing or duplicate reference results for {target['package']} {version}"
                )
    return data["targets"]


def release(target, fetch=urlopen):
    request = Request(
        "https://api.github.com/repos/{}/releases/latest".format(target["repository"]),
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": "solpq-interop-retest",
        },
    )
    with fetch(request, timeout=20) as response:
        data = json.load(response)
    return {
        "tag": data["tag_name"],
        "published_at": data.get("published_at"),
        "url": data["html_url"],
    }


def npm_latest(target, runner=subprocess.run):
    """Fetch registry metadata without executing package code."""
    with tempfile.TemporaryDirectory(prefix="solpq-npm-") as work:
        clean_env = minimal_env(Path(work))
        done = runner(
            ["npm", "view", target["package"], "version", "--json"],
            cwd=work,
            text=True,
            capture_output=True,
            env=clean_env,
            timeout=60,
        )
    if done.returncode:
        raise ValueError(
            "could not resolve npm version for {}: {}".format(
                target["package"], done.stderr[-200:].strip()
            )
        )
    version = json.loads(done.stdout)
    if not isinstance(version, str) or not VERSION.fullmatch(version):
        raise ValueError("npm returned no version for {}".format(target["package"]))
    return version


def minimal_env(work):
    """Environment allowed to reach a published package process."""
    return {
        "PATH": os.environ.get("PATH", ""),
        "HOME": str(work),
        "TMPDIR": os.environ.get("TMPDIR", tempfile.gettempdir()),
        "LANG": "C.UTF-8",
        "CI": "true",
        "npm_config_cache": str(Path(work) / ".npm"),
    }


def affected_records(target):
    """Return package-family context. This is not a version-exact application lead."""
    if not RESOLVED.exists():
        return []
    records = json.loads(RESOLVED.read_text()).get("records", [])
    packages = {target["package"]}
    if target["package"] == "@solana/kit":
        packages.add("@solana/transactions")
    return [record["repo"] for record in records if record.get("package") in packages]


def current_locks(target):
    """Return current lockfile leads for a target SDK.

    Matching evidence identifies a project that merits an application retest.
    It does not transfer a library verdict to the application. The score row
    and dependency evidence must agree on repository, commit, package, and
    reviewed library version. A lockfile may contain several versions, so a
    match records that ambiguity rather than selecting one for the application.
    """
    if not RESOLVED.exists() or not SCOREBOARD.exists():
        return []
    scoreboard = json.loads(SCOREBOARD.read_text()).get("repos", [])
    indexed = {row.get("repo"): row for row in scoreboard}
    records = json.loads(RESOLVED.read_text()).get("records", [])
    leads = []
    for record in records:
        repo = record.get("repo")
        row = indexed.get(repo)
        test = row.get("library_test", {}) if isinstance(row, dict) else {}
        if (
            not isinstance(row, dict)
            or not isinstance(test, dict)
            or row.get("runtime_status") != "UNTESTED"
            or test.get("passed") != 0
            or test.get("fixtures", 0) < 4
            or row.get("head_sha") != record.get("commit")
            or test.get("package") != target["package"]
            or record.get("package") != target["package"]
            or test.get("version") != record.get("tested_version")
            or record.get("status") not in ("single", "multiple")
            or not isinstance(record.get("versions"), list)
        ):
            continue
        leads.append(
            {
                "repo": repo,
                "commit": record["commit"],
                "lockfile": record["path"],
                "status": record["status"],
                "versions": record["versions"],
                "tested_version": record["tested_version"],
            }
        )
    return sorted(leads, key=lambda lead: lead["repo"].lower())


def exact_retest_leads(target, version):
    return [lead for lead in current_locks(target) if version in lead["versions"]]


def locked_versions(target):
    """Match the exact versions in the website queue, once per SDK build."""
    return sorted({
        version
        for lead in current_locks(target)
        for version in lead["versions"]
        if isinstance(version, str) and VERSION.fullmatch(version)
    })


# 1.87.6 imports dist/lib/client, missing in newer 7.x releases.
INSTALL_PINS = {("@solana/web3.js", "1.87.6"): "rpc-websockets@7.5.1"}


def run_probe(target, version, runner=subprocess.run):
    adapter = {"@solana/kit": "kit.mjs", "@solana/web3.js": "web3.mjs"}[
        target["package"]
    ]
    if not VERSION.fullmatch(version):
        raise ValueError("expected an exact npm version")
    with tempfile.TemporaryDirectory(prefix="solpq-interop-") as temp:
        work = Path(temp)
        package = ROOT / "compat" / "interop" / "package.json"
        (work / "package.json").write_text(package.read_text())
        (work / "reader.mjs").write_text((package.parent / adapter).read_text())
        # ESM resolves a bare package from the probe's own location. Copy the
        # tiny reviewed adapter beside the isolated node_modules directory.
        (work / "probe.mjs").write_text(
            (ROOT / "compat" / "interop" / "probe.mjs").read_text()
        )
        (work / "wires.json").write_text((ROOT / "compat" / "wires.json").read_text())
        clean_env = minimal_env(work)
        pin = INSTALL_PINS.get((target["package"], version))
        try:
            install = runner(
                [
                    "npm",
                    "install",
                    "--ignore-scripts",
                    "--no-audit",
                    "--no-fund",
                    "--package-lock=false",
                    "{}@{}".format(target["package"], version),
                    *([pin] if pin else []),
                ],
                cwd=work,
                text=True,
                capture_output=True,
                env=clean_env,
                timeout=120,
            )
        except (OSError, subprocess.TimeoutExpired) as error:
            return incomplete_run(target, version, f"install unavailable: {error}")
        if install.returncode:
            return incomplete_run(
                target,
                version,
                "install failed: " + install.stderr[-300:].strip(),
            )
        try:
            done = runner(
                ["node", "probe.mjs", target["package"], version],
                cwd=work,
                text=True,
                capture_output=True,
                env=clean_env,
                timeout=60,
            )
        except (OSError, subprocess.TimeoutExpired) as error:
            return incomplete_run(target, version, f"probe unavailable: {error}")
        if done.returncode:
            # The tail of a Node stack often contains only frames and a version.
            reason = next(
                (line for line in done.stderr.splitlines() if re.match(r"^\w*Error(?: \[.*?\])?:", line)),
                done.stderr.strip(),
            )
            return incomplete_run(target, version, "probe failed: " + reason[:300])
        try:
            run = json.loads(done.stdout)
        except (json.JSONDecodeError, TypeError) as error:
            return incomplete_run(target, version, f"invalid probe JSON: {error}")
        return validate_run(target, version, run)


def incomplete_run(target, version, diagnostic):
    return {
        "package": target["package"],
        "version": version,
        "fixtures": 0,
        "passed": 0,
        "outcomes": [],
        "failures": [{"error": diagnostic}],
        "complete": False,
        "diagnostics": [diagnostic],
    }


def validate_run(target, version, run):
    """Reject partial or substituted probe output before using it as evidence."""
    expected = fixture_contract()
    diagnostics = []
    if not isinstance(run, dict):
        return incomplete_run(target, version, "probe result is not an object")
    if run.get("package") != target["package"]:
        diagnostics.append("probe reported a different package")
    if run.get("version") != version:
        diagnostics.append("probe reported a different version")
    if run.get("installPin") != INSTALL_PINS.get((target["package"], version)):
        diagnostics.append("probe reported a different dependency pin")
    outcomes = run.get("outcomes")
    if not isinstance(outcomes, list):
        diagnostics.append("probe did not report outcomes")
        outcomes = []
    ids = [row.get("transaction") for row in outcomes if isinstance(row, dict)]
    if not all(isinstance(item, str) for item in ids):
        return incomplete_run(target, version, "invalid transaction identifier")
    if (
        len(ids) != len(outcomes)
        or len(set(ids)) != len(ids)
        or set(ids) != set(expected)
    ):
        diagnostics.append("probe outcomes do not cover every saved wire exactly once")
    for row in outcomes:
        if not isinstance(row, dict) or row.get("format") != expected.get(
            row.get("transaction")
        ):
            diagnostics.append("probe outcome format differs from the saved wire")
            break
        if row.get("result") not in ("passed", "failed"):
            diagnostics.append("probe outcome has an invalid result")
            break
    passed = sum(
        row.get("result") == "passed" for row in outcomes if isinstance(row, dict)
    )
    controls = sum(
        row.get("result") == "passed" and row.get("format") != "v2"
        for row in outcomes
        if isinstance(row, dict)
    )
    v2 = sum(
        row.get("result") == "passed" and row.get("format") == "v2"
        for row in outcomes
        if isinstance(row, dict)
    )
    for key, actual in (
        ("fixtures", len(expected)),
        ("passed", passed),
        ("controls_passed", controls),
        ("v2_passed", v2),
    ):
        if type(run.get(key)) is not int or run.get(key) != actual:
            diagnostics.append(f"probe {key} total does not match outcomes")
    if diagnostics:
        return incomplete_run(target, version, "; ".join(diagnostics))
    return {**run, "complete": True, "diagnostics": []}


def passed_fixtures(run):
    if not run.get("complete"):
        return set()
    return {
        row["transaction"]
        for row in run.get("outcomes", [])
        if row["result"] == "passed"
    }


def expected_passes(target, channel="preview"):
    """Use the committed probe outputs as the expected pinned fixture contract."""
    results = json.loads(RESULTS.read_text())
    return {
        row["transaction"]
        for row in results.get("tests", [])
        if row.get("sdk") == target["package"]
        and row.get("version") == target[channel]
        and row.get("result") == "ok"
    }


def reviewed_passes(target, version):
    """Preserve a committed positive result for the exact release under test."""
    results = json.loads(RESULTS.read_text())
    return {
        row["transaction"]
        for row in results.get("tests", [])
        if row.get("sdk") == target["package"]
        and row.get("version") == version
        and row.get("result") == "ok"
    }


def result(target, versions, fetch=urlopen, runner=subprocess.run, release_info=None):
    latest = release_info or release(target, fetch)
    latest_version = latest.get("npm_version") or latest.get("tag", "").removeprefix(
        "v"
    )
    if not latest_version:
        raise ValueError("release metadata does not contain a package version")
    requested = list(
        dict.fromkeys(
            versions + [latest_version, target["baseline"], target["preview"]]
        )
    )
    runs = [run_probe(target, version, runner) for version in requested]
    for run in runs:
        run["exact_retest_leads"] = exact_retest_leads(target, run["version"])
    baseline = next(run for run in runs if run["version"] == target["baseline"])
    incomplete = [run["version"] for run in runs if not run.get("complete", False)]
    regressions = []
    for run in runs:
        version = run["version"]
        if version in incomplete:
            continue
        if version == target["preview"]:
            expected = expected_passes(target) | reviewed_passes(target, version)
            comparison = "preview"
        else:
            expected = (
                expected_passes(target, "baseline")
                | reviewed_passes(target, version)
                | passed_fixtures(baseline)
            )
            comparison = (
                "stable"
                if version in (latest_version, target["baseline"])
                else "requested"
            )
        for transaction in sorted(expected - passed_fixtures(run)):
            regressions.append(
                {
                    "comparison": comparison,
                    "transaction": transaction,
                    "message": f"{version} lost a {comparison} reference pass",
                }
            )
    return {
        "package": target["package"],
        "repository": target["repository"],
        "release": latest,
        "latest_version": latest_version,
        "affected_repositories": affected_records(target),
        "incomplete": incomplete,
        "regression": bool(regressions),
        "regressions": regressions,
        "runs": runs,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--package", action="append", default=[])
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument("--version", action="append", default=[])
    selection.add_argument("--locked", action="store_true", help="Include every exact version in current application lockfiles")
    parser.add_argument("--metadata-only", action="store_true")

    parser.add_argument("--fail-on-regression", action="store_true")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    targets = [
        t for t in load_targets() if not args.package or t["package"] in args.package
    ]
    if args.locked and args.metadata_only:
        parser.error("--locked requires a replay")
    if args.locked and (not RESOLVED.exists() or not SCOREBOARD.exists()):
        parser.error("--locked requires dependency evidence and the scoreboard")
    if any(not VERSION.fullmatch(v) for v in args.version):
        parser.error("supply an exact npm version")
    if args.version and len(targets) != 1:
        parser.error("select one --package with --version")
    if not targets or set(args.package) - {t["package"] for t in targets}:
        parser.error("no matching target package")
    report = {
        "schema_version": 1,
        "generated_at": datetime.now(UTC).isoformat(),
        "advisory": True,
        "runs": [],
    }
    for target in targets:
        try:
            latest = release(target)
        except (OSError, ValueError, KeyError):
            latest = {"warning": "GitHub release metadata unavailable"}
        try:
            latest["npm_version"] = npm_latest(target)
        except (OSError, ValueError, subprocess.TimeoutExpired) as error:
            report["runs"].append(
                {
                    "package": target["package"],
                    "release": latest,
                    "incomplete": ["npm latest"],
                    "error": str(error),
                    "runs": [],
                }
            )
            continue
        if args.metadata_only:
            report["runs"].append(
                {
                    "package": target["package"],
                    "repository": target["repository"],
                    "release": latest,
                    "affected_repositories": affected_records(target),
                }
            )
        else:
            versions = locked_versions(target) if args.locked else args.version
            report["runs"].append(result(target, versions, release_info=latest))
    encoded = json.dumps(report, indent=2) + "\n"
    if args.output:
        args.output.write_text(encoded)
    else:
        print(encoded, end="")
    if any(row.get("incomplete") for row in report["runs"]):
        raise SystemExit("incomplete interop run, see failures in the report")
    if args.fail_on_regression and any(row.get("regression") for row in report["runs"]):
        raise SystemExit("interop regression against pinned references")


if __name__ == "__main__":
    main()
