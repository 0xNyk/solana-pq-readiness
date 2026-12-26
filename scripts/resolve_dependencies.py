"""Resolve recorded library evidence against public root dependency files.

This collector deliberately records resolution evidence, not application
compatibility.  A matching lockfile version only identifies the next useful
retest.  The runtime result stays attached to the library fixture.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import re
import time
import tomllib
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUT = DATA / "resolved-dependencies.json"
UNTESTED = ROOT / "compat" / "untested.json"
SCOREBOARD = DATA / "scoreboard.json"

RUST = {"solana-transaction", "solana-sdk", "agave-transaction-view"}
GO = {
    "solana-go": "github.com/gagliardetto/solana-go",
    "blocto/solana-go-sdk": "github.com/blocto/solana-go-sdk",
}


def files_for(package: str) -> list[str]:
    if package in RUST:
        return ["Cargo.lock"]
    if package in GO:
        return ["go.mod"]
    return ["pnpm-lock.yaml", "yarn.lock", "package-lock.json"]


def source_url(repo: str, commit: str, path: str) -> str:
    return f"https://github.com/{repo}/blob/{commit}/{path}"


def raw_url(repo: str, commit: str, path: str) -> str:
    return f"https://raw.githubusercontent.com/{repo}/{commit}/{path}"


def fetch(url: str) -> str | None:
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=15) as response:
                return response.read(4_000_000).decode("utf-8-sig")
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            if attempt == 2:
                return None
        except OSError:
            if attempt == 2:
                return None
        time.sleep(2**attempt)
    return None


def pnpm_versions(raw: str, package: str) -> tuple[list[str], list[dict[str, str]]]:
    package_records = [
        part.split("\nsnapshots:\n", 1)[0] for part in raw.split("\npackages:\n")[1:]
    ]
    versions = sorted(
        {
            version
            for records in package_records
            for version in re.findall(
                r"(?m)^  ['\"]?"
                + re.escape(package)
                + r"@(\d+\.\d+\.\d+(?:[-+][\w.]+)?)(?:['\"]|\(|:)",
                records,
            )
        }
    )
    imports: list[dict[str, str]] = []
    for importer_block in ("\n" + raw).split("\nimporters:\n")[1:]:
        importer_block = importer_block.split("\npackages:\n", 1)[0]
        workspace = None
        lines = importer_block.splitlines()
        for i, line in enumerate(lines):
            match = re.match(r"^  ([^ \n][^:]*):\s*$", line)
            if match:
                workspace = match.group(1).strip("\"'")
                continue
            if workspace and re.match(
                r"^      ['\"]?" + re.escape(package) + r"['\"]?:\s*$", line
            ):
                for child in lines[i + 1 :]:
                    if not child.startswith("        "):
                        break
                    if child.startswith("        specifier:"):
                        imports.append(
                            {
                                "workspace": workspace,
                                "requirement": child.split(":", 1)[1]
                                .strip()
                                .strip("\"'"),
                            }
                        )
                        break
    return versions, imports


def yarn_versions(raw: str, package: str) -> tuple[list[str], list[dict[str, str]]]:
    pattern = (
        r'(?m)^"?' + re.escape(package) + r'@[^\n]*\n  version:? "?([0-9][^"\n ]*)'
    )
    return sorted(set(re.findall(pattern, raw))), []


def npm_versions(raw: str, package: str) -> tuple[list[str], list[dict[str, str]]]:
    try:
        packages = json.loads(raw).get("packages", {})
    except json.JSONDecodeError:
        return [], []
    versions = sorted(
        {
            entry.get("version")
            for name, entry in packages.items()
            if name.endswith("node_modules/" + package)
            and isinstance(entry.get("version"), str)
        }
    )
    root = packages.get("", {})
    groups = [
        "dependencies",
        "devDependencies",
        "optionalDependencies",
        "peerDependencies",
    ]
    imports = [
        {"workspace": ".", "requirement": root[group][package]}
        for group in groups
        if isinstance(root.get(group), dict)
        and isinstance(root[group].get(package), str)
    ]
    return versions, imports


def cargo_versions(raw: str, package: str) -> tuple[list[str], list[dict[str, str]]]:
    try:
        packages = tomllib.loads(raw).get("package", [])
    except tomllib.TOMLDecodeError:
        return [], []
    return sorted(
        {entry["version"] for entry in packages if entry.get("name") == package}
    ), []


def go_versions(raw: str, package: str) -> tuple[list[str], list[dict[str, str]]]:
    module = GO[package]
    found = re.findall(r"(?m)^\s*" + re.escape(module) + r"\s+v(\S+)", raw)
    return sorted(set(found)), [
        {"workspace": ".", "requirement": "v" + value} for value in found
    ]


def extract(
    path: str, raw: str, package: str
) -> tuple[list[str], list[dict[str, str]]]:
    if path == "pnpm-lock.yaml":
        return pnpm_versions(raw, package)
    if path == "yarn.lock":
        return yarn_versions(raw, package)
    if path == "package-lock.json":
        return npm_versions(raw, package)
    if path == "Cargo.lock":
        return cargo_versions(raw, package)
    return go_versions(raw, package)


def record(entry: tuple[str, dict, dict, dict | None]) -> dict:
    repo, item, indexed, previous = entry
    package = item["library"]["package"]
    version = item["library"]["version"]
    commit = item["commit"]
    stale = indexed.get(repo, {}).get("head_sha") != commit
    result = {
        "repo": repo,
        "commit": commit,
        "package": package,
        "tested_version": version,
        "library_result": "0/4 V2 fixtures",
        "application_result": "untested",
        "role_note": item["label"],
        "reason": item["reason"],
        "uses": item["library"].get("uses", ""),
        "status": "stale" if stale else "unresolved",
        "versions": [],
        "importers": [],
    }
    if stale:
        return result
    fetched = False
    for path in files_for(package):
        raw = fetch(raw_url(repo, commit, path))
        if raw is None:
            continue
        fetched = True
        versions, importers = extract(path, raw, package)
        result.update(
            {
                "path": path,
                "source": source_url(repo, commit, path),
                "sha256": hashlib.sha256(raw.encode()).hexdigest(),
                "versions": versions,
                "importers": importers,
            }
        )
        if version in versions:
            result["status"] = (
                "go_requirement"
                if path == "go.mod"
                else "multiple"
                if len(versions) > 1
                else "single"
            )
        return result
    # A transient GitHub error must not erase a reviewed result. The preserved
    # row is safe because it is still attached to this exact repository commit.
    if (
        not fetched
        and previous
        and previous.get("commit") == commit
        and previous.get("package") == package
        and previous.get("tested_version") == version
    ):
        return previous
    return result


def snapshot() -> dict:
    untested = json.loads(UNTESTED.read_text())
    indexed = {row["repo"]: row for row in json.loads(SCOREBOARD.read_text())["repos"]}
    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    previous = {row["repo"]: row for row in old.get("records", [])}
    # Only current compatibility mappings tied to the indexed commit are
    # publishable. Old mappings remain in Git history, never this snapshot.
    entries = [
        (repo, item, indexed, previous.get(repo))
        for repo, item in sorted(untested.items())
        if "library" in item
        and repo in indexed
        and indexed[repo].get("head_sha") == item.get("commit")
    ]
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        records = list(pool.map(record, entries))
    counts = {
        status: sum(row["status"] == status for row in records)
        for status in ("single", "multiple", "go_requirement", "unresolved", "stale")
    }
    return {
        "schemaVersion": 1,
        "source": "compat/untested.json",
        "records": records,
        "counts": counts,
    }


def verify(doc: dict) -> None:
    if doc.get("schemaVersion") != 1:
        raise ValueError("unsupported schema")
    records = doc.get("records")
    if not isinstance(records, list) or not records:
        raise ValueError("missing records")
    indexed = {row["repo"]: row for row in json.loads(SCOREBOARD.read_text())["repos"]}
    expected = {
        repo
        for repo, item in json.loads(UNTESTED.read_text()).items()
        if "library" in item
        and repo in indexed
        and indexed[repo].get("head_sha") == item.get("commit")
    }
    actual = {row.get("repo") for row in records}
    if actual != expected or len(records) != len(actual):
        raise ValueError("records do not match untested library evidence")
    for row in records:
        test = indexed[row["repo"]]["library_test"]
        if (row["commit"], row["package"], row["tested_version"]) != (
            indexed[row["repo"]]["head_sha"],
            test["package"],
            test["version"],
        ):
            raise ValueError(
                "dependency evidence does not match the indexed library test"
            )
        if row.get("path") and (
            row["path"] not in files_for(row["package"])
            or row["source"] != source_url(row["repo"], row["commit"], row["path"])
            or not re.fullmatch("[0-9a-f]{64}", row["sha256"])
        ):
            raise ValueError("missing pinned dependency file")
        if row.get("status") not in {
            "single",
            "multiple",
            "go_requirement",
            "unresolved",
            "stale",
        }:
            raise ValueError("invalid status")
        if row["status"] in {"single", "multiple", "go_requirement"} and (
            row["tested_version"] not in row.get("versions", []) or not row.get("path")
        ):
            raise ValueError("resolved record lacks immutable evidence")
    counts = {
        status: sum(row["status"] == status for row in records)
        for status in ("single", "multiple", "go_requirement", "unresolved", "stale")
    }
    if doc.get("counts") != counts:
        raise ValueError("incorrect counts")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--refresh",
        action="store_true",
        help="fetch root dependency files at pinned commits",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="validate the checked-in snapshot offline without network access",
    )
    args = parser.parse_args(argv)
    if args.refresh == args.check:
        parser.error("choose exactly one of --refresh or --check")
    if args.check:
        verify(json.loads(OUT.read_text()))
        print("resolved dependency evidence is valid")
    else:
        doc = snapshot()
        verify(doc)
        OUT.write_text(json.dumps(doc, indent=2, sort_keys=True) + "\n")
        print(len(doc["records"]), "records", doc["counts"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
