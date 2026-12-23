"""Reproduce the source checks for a published repository at the recorded Git revision."""

import argparse
import json
from pathlib import Path
import re
import subprocess
import tempfile

import audit
import constellation
from verification.check import ROOT, verify_snapshot
from verification.source import extractor, verify_sources


def checkout(root, repo, sha, paths):
    if not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError("Expected a complete Git commit ID")

    def git(*args):
        return subprocess.check_output(
            ["git", "-C", root, *args], text=True, timeout=300
        ).strip()

    git("init", "--quiet")
    git("remote", "add", "origin", f"https://github.com/{repo}.git")
    if paths:
        git("sparse-checkout", "set", "--no-cone", *(f"/{p}" for p in paths))
    git(
        "fetch",
        "--quiet",
        "--depth=1",
        *(["--filter=blob:none"] if paths else []),
        "origin",
        sha,
    )
    git("checkout", "--quiet", "--detach", "FETCH_HEAD")
    if git("rev-parse", "HEAD") != sha:
        raise ValueError(f"{repo}: Git returned a different commit")


def replay(index, row, item):
    repo, sha = row["repo"], row["head_sha"]
    if "source_check" not in row:
        raise ValueError(f"{repo} has no archived source receipt at {sha}")
    binary = extractor()
    with tempfile.TemporaryDirectory(prefix="replay-source-") as tmp:
        root = Path(tmp)
        paths = audit.SOLANA_PATHS.get(item[1]) if index == "scoreboard" else None
        checkout(root, item[1], sha, paths)
        if index == "scoreboard":
            meta = dict(row, full_name=repo, html_url=row["url"])
            actual = audit.analyze_checkout(item, root, meta, sha)
            audit.verify_pins(repo, root)
        else:
            actual = dict(
                repo=repo, head_sha=sha, **constellation.analyze(root, repo, sha)
            )
        actual["source_check"] = verify_sources(binary, root, index, actual)
        keys = ["source_check", "scanner_inputs", "checks", "score", "grade"]
        if index == "scoreboard":
            keys.extend(
                [
                    "source_score",
                    "source_points",
                    "runtime_points",
                    "runtime_status",
                    "runtime_evidence",
                    "v2_failure",
                    "no_reader",
                    "untested_reason",
                    "library_test",
                    "max_score",
                ]
            )
        for key in keys:
            if actual.get(key) != row.get(key):
                raise ValueError(f"{repo} at {sha}: {key} differs from publication")
        verify_snapshot(
            index, {"repos": [actual], "total_repos": 1, "avg_score": actual["score"]}
        )
        print(f"Reproduced {index} for {repo} at {sha}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", help="owner/repository")
    parser.add_argument(
        "--index", choices=("scoreboard", "constellation"), default="scoreboard"
    )
    args = parser.parse_args()
    inventory = audit.REPOS if args.index == "scoreboard" else audit.CORE
    item = next((i for i in inventory if i[1].lower() == args.repo.lower()), None)
    if not item:
        parser.error("Repository is not in this index")
    rows = json.loads((ROOT / "data" / f"{args.index}.json").read_text())["repos"]
    replay(
        args.index, next(r for r in rows if r["repo"].lower() == item[1].lower()), item
    )


if __name__ == "__main__":
    main()
