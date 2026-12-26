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


def load_targets():
    data = json.loads(TARGETS.read_text())
    if data.get("schema_version") != 1:
        raise ValueError("unsupported target schema")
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
        )
    if done.returncode:
        raise ValueError(
            "could not resolve npm version for {}: {}".format(
                target["package"], done.stderr[-200:].strip()
            )
        )
    version = json.loads(done.stdout)
    if not isinstance(version, str) or not version:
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
    """Return exact downstream leads. Package evidence is not application proof."""
    if not RESOLVED.exists():
        return []
    records = json.loads(RESOLVED.read_text()).get("records", [])
    packages = {target["package"]}
    if target["package"] == "@solana/kit":
        packages.add("@solana/transactions")
    return [record["repo"] for record in records if record.get("package") in packages]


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
        install = runner(
            [
                "npm",
                "install",
                "--ignore-scripts",
                "--no-audit",
                "--no-fund",
                "--package-lock=false",
                "{}@{}".format(target["package"], version),
            ],
            cwd=work,
            text=True,
            capture_output=True,
            env=clean_env,
        )
        if install.returncode:
            return {
                "package": target["package"],
                "version": version,
                "fixtures": 0,
                "passed": 0,
                "failures": [
                    {"error": "install failed: " + install.stderr[-300:].strip()}
                ],
            }
        done = runner(
            ["node", "probe.mjs", target["package"], version],
            cwd=work,
            text=True,
            capture_output=True,
            env=clean_env,
        )
        if done.returncode:
            return {
                "package": target["package"],
                "version": version,
                "fixtures": 0,
                "passed": 0,
                "failures": [{"error": "probe failed: " + done.stderr[-300:].strip()}],
            }
        return json.loads(done.stdout)


def passed_fixtures(run):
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
    baseline = next(run for run in runs if run["version"] == target["baseline"])
    incomplete = [run["version"] for run in runs if not run.get("outcomes")]
    regressions = []
    for run in runs:
        version = run["version"]
        if version in incomplete:
            continue
        if version == target["preview"]:
            expected = expected_passes(target)
            comparison = "preview"
        else:
            expected = expected_passes(target, "baseline") | passed_fixtures(baseline)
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
    parser.add_argument("--version", action="append", default=[])
    parser.add_argument("--metadata-only", action="store_true")

    parser.add_argument("--fail-on-regression", action="store_true")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    targets = [
        t for t in load_targets() if not args.package or t["package"] in args.package
    ]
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
        except (OSError, ValueError) as error:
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
            report["runs"].append(result(target, args.version, release_info=latest))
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
