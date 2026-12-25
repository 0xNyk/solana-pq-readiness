"""Measure tracked PRs without checking out or executing upstream code.

python3 scripts/measure_prs.py data/scoreboard.json data/constellation.json
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import audit
import constellation
from scripts.refresh_prs import github, write_snapshot


def exclusion(pr, row):
    if pr["status"] == "CLOSED":
        return "Closed without merging"
    if not row:
        return "Outside the scored repositories"
    if not pr.get("base_branch"):
        return "Refresh PR details first"
    if pr["base_branch"] != row["default_branch"]:
        return "Targets a different branch"
    if not pr["merge_sha"]:
        return "No merge commit available"
    if pr["status"] != "MERGED" and pr["base_sha"] != row["head_sha"]:
        return "Base differs from the scan"
    return None


def git(directory, *args):
    return subprocess.check_output(["git", "-C", directory, *args], timeout=300)


def fetch(directory, repo, revisions):
    git(directory, "init", "--bare", "--quiet")
    git(
        directory,
        "fetch",
        "--quiet",
        "--no-tags",
        "--depth=2",
        f"https://github.com/{repo}.git",
        *sorted(revisions),
    )


def solana_paths(repo):
    return next(
        (
            paths
            for name, paths in audit.SOLANA_PATHS.items()
            if name.lower() == repo.lower()
        ),
        None,
    )


def materialize(directory, sha, root, paths=None):
    """Read regular source blobs and manifests only. Ignore links and submodules."""
    entries = git(directory, "ls-tree", "-rlz", sha).split(b"\0")
    files = []
    for entry in filter(None, entries):
        metadata, raw_path = entry.split(b"\t", 1)
        mode, _, oid, size = metadata.split()
        if mode not in (b"100644", b"100755"):
            continue
        name = os.fsdecode(raw_path)
        path = Path(name)
        if path.is_absolute() or ".." in path.parts or ".git" in path.parts:
            raise ValueError("Unsafe tree path")
        if paths and not any(name == p or name.startswith(p + "/") for p in paths):
            continue
        if path.name in ("package.json", "Cargo.toml") or (
            int(size) <= 512_000 and audit.is_source_file(name)
        ):
            files.append((oid, root / path, int(size)))

    # Use files for batch I/O so large source trees don't fill memory or pipes.
    with tempfile.TemporaryFile() as batch:
        subprocess.run(
            ["git", "-C", directory, "cat-file", "--batch"],
            input=b"".join(oid + b"\n" for oid, _, _ in files),
            stdout=batch,
            check=True,
            timeout=180,
        )
        batch.seek(0)
        for oid, path, size in files:
            if batch.readline().split() != [oid, b"blob", str(size).encode()]:
                raise ValueError("Missing or unexpected git object")
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("xb") as target:
                target.write(batch.read(size))
            if batch.read(1) != b"\n":
                raise ValueError("Incomplete git object")


def scan(directory, row, sha, is_constellation):
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        materialize(directory, sha, root, solana_paths(row["repo"]))
        if is_constellation:
            result = constellation.analyze(root, row["repo"], sha)
        else:
            item = next(i for i in audit.REPOS if i[1].lower() == row["repo"].lower())
            meta = {**row, "full_name": row["repo"], "html_url": row["url"]}
            result = audit.analyze_checkout(item, root, meta, sha)
        if not result["files_scanned"]:
            raise ValueError(f"{row['repo']} has no source the scanner can read")
        return result["score"]


def verify_parents(pr, row, parents):
    if pr["status"] != "MERGED":
        if parents != [row["head_sha"], pr["head_sha"]]:
            return "Preview differs from the scanned base or PR head"
    else:
        # Accept a squash only when its sole parent is the recorded pre-merge base.
        # A rebase can otherwise credit the PR with only its final commit.
        if not (
            parents == [pr["base_sha"]]
            or (len(parents) == 2 and parents[1] == pr["head_sha"])
        ):
            return "Could not isolate this merge"
        if pr["merge_sha"] != row["head_sha"]:
            comparison = github(
                f"repos/{row['repo']}/compare/{pr['merge_sha']}...{row['head_sha']}?per_page=1"
            )
            if comparison["merge_base_commit"]["sha"] != pr["merge_sha"]:
                return "Merge absent from the scanned commit"
    return None


def measure_group(group):
    repo, entries = group
    revisions = {pr["merge_sha"] for pr, _, _ in entries}
    if not re.fullmatch(r"[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+", repo) or any(
        not re.fullmatch(r"[0-9a-f]{40}", sha) for sha in revisions
    ):
        raise ValueError("Invalid repository or revision")
    scores = {}
    with tempfile.TemporaryDirectory() as temp:
        directory = Path(temp)
        try:
            fetch(directory, repo, revisions)
        except subprocess.SubprocessError:
            # One expired GitHub preview can reject the entire fetch.
            for revision in revisions:
                try:
                    fetch(directory, repo, {revision})
                except subprocess.SubprocessError:
                    print(f"{repo} {revision} unavailable", file=sys.stderr)
        for pr, row, kind in entries:
            try:
                compare(directory, pr, row, kind, scores)
            except subprocess.SubprocessError:
                pr["impact_reason"] = "Could not read the comparison commits"
                print(f"{repo}#{pr['number']} comparison unavailable", file=sys.stderr)


def compare(directory, pr, row, kind, scores):
    repo = row["repo"]
    result = pr["merge_sha"]
    header = git(directory, "cat-file", "commit", result).split(b"\n\n", 1)[0]
    parents = [s[7:].decode() for s in header.splitlines() if s.startswith(b"parent ")]
    if reason := verify_parents(pr, row, parents):
        pr["impact_reason"] = reason
        return
    base = parents[0]
    for sha in (base, result):
        if (kind, sha) not in scores:
            scores[kind, sha] = scan(directory, row, sha, kind)
        if sha == row["head_sha"] and scores[kind, sha] != row["score"]:
            raise ValueError(f"{repo}: scanner cannot reproduce published score")
    pr["impact"] = {
        "base_sha": base,
        "result_sha": result,
        "before": scores[kind, base],
        "after": scores[kind, result],
    }
    print(
        f"{repo}#{pr['number']} {scores[kind, base]} -> {scores[kind, result]}",
        flush=True,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshots", type=Path, nargs="+")
    files = {}
    groups = defaultdict(list)
    for path in parser.parse_args().snapshots:
        original = path.read_bytes()
        data = json.loads(original)
        files[path] = (original, data)
        rows = {r["repo"].lower(): r for r in data["repos"]}
        for pr in data["open_prs"] + data.get("closed_prs", []):
            row = rows.get(pr["repo"].lower())
            pr.pop("impact", None)
            pr.pop("impact_reason", None)
            if reason := exclusion(pr, row):
                pr["impact_reason"] = reason
            else:
                groups[row["repo"]].append((pr, row, "proposal" in data))
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(measure_group, groups.items()))
    for path, (original, data) in files.items():
        write_snapshot(path, original, data)


if __name__ == "__main__":
    main()
