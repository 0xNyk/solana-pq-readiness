"""Inventory public branch names, open PRs and issues. Never execute upstream code."""

import argparse
import json
import re
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = {
    "branches": 'refs(refPrefix:"refs/heads/",first:100,after:$branches){nodes{name target{oid}}',
    "prs": "pullRequests(states:OPEN,first:100,after:$prs){nodes{number title headRefName headRefOid}",
    "issues": "issues(states:OPEN,first:100,after:$issues){nodes{number title}",
}
TOPIC = re.compile(
    r"(?<![a-z0-9])(?:pq(?:c)?|post[ -]?quantum|ml[ -]?dsa(?:[ -]?44)?|"
    r"tx[ -]?v2|v2[ -]?transactions?|transactions?[ -]?v2|typed[ -]?signers?|"
    r"simd[ -]?0?(?:742|759|772|784)|(?:8|12)[ -]?ki?b|constellation|multi[ -]?proposer)(?![a-z0-9])",
    re.I,
)


def query(repo, cursors):
    owner, name = repo.split("/")
    variables = ",".join(f"${k}:String" for k in cursors)
    fields = " ".join(
        k + ":" + FIELDS[k] + " pageInfo{hasNextPage endCursor}}" for k in cursors
    )
    text = (
        f"query($owner:String!,$name:String!,{variables})"
        + "{repository(owner:$owner,name:$name){isPrivate databaseId defaultBranchRef{name} "
        + fields
        + "}}"
    )
    args = [
        "gh",
        "api",
        "graphql",
        "--hostname",
        "github.com",
        "-f",
        "query=" + text,
        "-f",
        "owner=" + owner,
        "-f",
        "name=" + name,
    ]
    for k, v in cursors.items():
        if v:
            args.extend(["-f", f"{k}={v}"])
    for attempt in range(3):
        p = subprocess.run(args, capture_output=True, text=True, timeout=60)
        if p.returncode == 0:
            response = json.loads(p.stdout)
            if not response.get("errors"):
                return response["data"]["repository"]
        if '"NOT_FOUND"' in p.stdout:
            return None
        time.sleep(2**attempt)
    raise RuntimeError(f"{repo}: GitHub request failed: {p.stderr[:160]}")


def inventory(row):
    repo = row["repo"]
    cursors = dict.fromkeys(FIELDS)
    seen = {k: set() for k in FIELDS}
    matches = {k: [] for k in FIELDS}
    result = {
        "repo": repo,
        "scanned_branch": row["default_branch"],
        "scanned_sha": row["head_sha"],
    }
    while cursors:
        page = query(repo, cursors)
        if page is None:
            if row.get("source_note") and not any(seen.values()):
                return {**result, "unavailable": True}
            raise ValueError(f"{repo}: missing repository")
        if page["isPrivate"] or (
            repo == "solana-foundation/anchor" and page["databaseId"] != 325891672
        ):
            raise ValueError(f"{repo}: unexpected repository")
        result["default_branch"] = (page["defaultBranchRef"] or {}).get("name")
        for kind in list(cursors):
            for node in page[kind]["nodes"]:
                key = node.get("name", node.get("number"))
                if key in seen[kind]:
                    continue
                seen[kind].add(key)
                if kind == "branches" and key == result["default_branch"]:
                    result["default_branch_sha"] = node["target"]["oid"]
                if kind == "branches" and key == row["default_branch"]:
                    result["branch_sha"] = node["target"]["oid"]
                subject = " ".join(
                    str(node.get(k, "")) for k in ("name", "title", "headRefName")
                ).replace("_", "-")
                if TOPIC.search(subject):
                    if kind == "branches":
                        matches[kind].append(
                            {"name": key, "sha": node["target"]["oid"]}
                        )
                    elif kind == "prs":
                        matches[kind].append({"number": key, "sha": node["headRefOid"]})
                    else:
                        matches[kind].append(key)
            info = page[kind]["pageInfo"]
            if info["hasNextPage"]:
                if not info["endCursor"] or info["endCursor"] == cursors[kind]:
                    raise ValueError(f"{repo}: stalled pagination")
                cursors[kind] = info["endCursor"]
            else:
                del cursors[kind]
    return {
        **result,
        "scanned_branch_status": (
            "missing"
            if "branch_sha" not in result
            else "unchanged"
            if result["branch_sha"] == result["scanned_sha"]
            else "changed"
        ),
        "checked": {k: len(v) for k, v in seen.items()},
        "matches": matches,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", help="Limit to one indexed repository")
    args = parser.parse_args()
    rows = json.loads((ROOT / "data/scoreboard.json").read_text())["repos"]
    if args.repo:
        rows = [r for r in rows if r["repo"].lower() == args.repo.lower()]
        if not rows:
            parser.error("Unknown repository")
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(inventory, rows))
    print(
        json.dumps(
            {
                "checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "repos": results,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
