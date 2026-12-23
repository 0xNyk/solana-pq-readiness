"""Reverify the curated public GitHub PRs in a scoreboard snapshot.

    python3 scripts/refresh_prs.py data/scoreboard.json
    python3 scripts/refresh_prs.py data/constellation.json
    python3 scripts/refresh_prs.py data/scoreboard.json --add owner/repo#123 SIMDs

Only include newly discovered PRs after reviewing their scope. No GitHub writes.
"""

import argparse
import json
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from audit import public_repo
from verification.check import verify_snapshot


def github(endpoint: str, *, paginate: bool = False):
    args = ["gh", "api", "--hostname", "github.com"]
    if paginate:
        args.extend(["--paginate", "--slurp"])
        endpoint += "?per_page=100"
    result = subprocess.run(
        [*args, endpoint],
        check=True,
        capture_output=True,
        text=True,
        timeout=60,
    )
    data = json.loads(result.stdout)
    if not paginate:
        return data
    if not data or not all(isinstance(page, list) for page in data):
        raise ValueError(f"Incomplete activity response for {endpoint}")
    return [event for page in data for event in page]


def response_summary(
    author: str,
    reviews: list[dict],
    comments: list[dict],
    *,
    maintainers_only: bool = True,
) -> dict:
    """Track public responses, independent of the current review decision."""

    def qualifies(event):
        user = event.get("user")
        return (
            user is not None
            and user["type"] == "User"
            and user["login"].casefold() != author.casefold()
            and (
                not maintainers_only
                or event["author_association"] in {"OWNER", "MEMBER", "COLLABORATOR"}
            )
        )

    submitted = [
        r["submitted_at"]
        for r in reviews
        if r["state"] in {"APPROVED", "CHANGES_REQUESTED", "COMMENTED", "DISMISSED"}
        and r.get("submitted_at")
        and qualifies(r)
    ]
    replies = [c["created_at"] for c in comments if qualifies(c)]
    return {
        "reviewed": bool(submitted),
        # GitHub REST timestamps are UTC. Edits and pushes do not restart the clock.
        "first_response_at": min(submitted + replies, default=None),
        "last_response_at": max(submitted + replies, default=None),
    }


def fetch_pr(item: tuple[str, str]) -> dict:
    key, scope = item
    if not re.fullmatch(r"[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+#[1-9][0-9]*", key):
        raise ValueError(f"Invalid repository or PR number: {key}")
    repo, number = key.split("#")
    pull = f"repos/{repo}/pulls/{number}"
    pr = github(pull)
    base = pr["base"]["repo"]
    public_name = public_repo(repo, base)
    if base["private"] or base["visibility"] != "public":
        raise ValueError("Only public repositories can be included")
    if pr["state"] not in {"open", "closed"} or pr["number"] != int(number):
        raise ValueError(f"Unexpected PR response for {key}")
    if pr["state"] == "closed":
        status = "MERGED" if pr["merged"] else "CLOSED"
    else:
        status = "DRAFT" if pr["draft"] else "OPEN"
    reviews = github(f"{pull}/reviews", paginate=True)
    discussion = github(f"repos/{repo}/issues/{number}/comments", paginate=True)
    inline = github(f"{pull}/comments", paginate=True)
    author = pr["user"]["login"]
    comments = discussion + inline
    if closed := pr["closed_at"]:
        reviews = [
            r for r in reviews if r.get("submitted_at") and r["submitted_at"] <= closed
        ]
        comments = [c for c in comments if c["created_at"] <= closed]
    return {
        "repo": public_name,
        "number": pr["number"],
        "title": pr["title"].replace("—", "-").replace("–", "-"),
        "author": author,
        "status": status,
        "closed_at": pr["closed_at"],
        "merged_at": pr["merged_at"],
        "base_branch": pr["base"]["ref"],
        "base_sha": pr["base"]["sha"],
        "head_sha": pr["head"]["sha"],
        "merge_sha": pr["merge_commit_sha"]
        if status != "CLOSED" and pr.get("mergeable") is not False
        else None,
        "scope": scope,
        "created_at": pr["created_at"],
        "maintainers": response_summary(author, reviews, comments),
        "all_respondents": response_summary(
            author, reviews, comments, maintainers_only=False
        ),
        "updated_at": pr["updated_at"][:10],
        "url": f"https://github.com/{public_name}/pull/{number}",
    }


def record_age(pr: dict, as_of: date) -> None:
    if closed := pr.get("closed_at"):
        as_of = min(as_of, date.fromisoformat(closed[:10]))

    def days_since(timestamp: str) -> int:
        return (as_of - date.fromisoformat(timestamp[:10])).days

    pr["days_open"] = days_since(pr["created_at"])
    for group in ("maintainers", "all_respondents"):
        response = pr[group]
        last = response["last_response_at"]
        response["days_since_response"] = days_since(last) if last else None


def write_snapshot(path: Path, original: bytes, snapshot: dict) -> None:
    # Fail closed on any API error or a concurrent scoreboard refresh.
    with tempfile.TemporaryDirectory(dir=path.parent) as directory:
        output = Path(directory) / path.name
        output.write_text(
            json.dumps(snapshot, indent=2, ensure_ascii="proposal" not in snapshot)
            + "\n",
            encoding="utf-8",
        )
        if "repos" in snapshot or "repos" in json.loads(original):
            index = "constellation" if "proposal" in snapshot else "scoreboard"
            verify_snapshot(index, json.loads(output.read_text()))
        if path.read_bytes() != original:
            raise RuntimeError(
                f"{path} changed while verifying PRs. Retry the refresh."
            )
        output.replace(path)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument(
        "--add", nargs=2, action="append", default=[], metavar=("OWNER/REPO#N", "SCOPE")
    )
    args = parser.parse_args()
    path = args.snapshot
    original = path.read_bytes()
    snapshot = json.loads(original)
    previous = snapshot.get("open_prs", []) + snapshot.get("closed_prs", [])
    tracked = {f"{p['repo']}#{p['number']}": p["scope"] for p in previous}
    tracked.update(args.add)

    with ThreadPoolExecutor(max_workers=4) as pool:
        verified = list(pool.map(fetch_pr, tracked.items()))
    unique = {pr["url"]: pr for pr in verified}
    old = {pr["url"]: pr for pr in previous}
    now = datetime.now(UTC)
    for pr in unique.values():
        record_age(pr, now.date())
        prior = old.get(pr["url"], {})
        if all(
            pr[field] == prior.get(field)
            for field in ("status", "base_branch", "base_sha", "head_sha", "merge_sha")
        ):
            for field in ("impact", "impact_reason"):
                if field in prior:
                    pr[field] = prior[field]
    snapshot["open_prs"] = sorted(
        (p for p in unique.values() if not p["closed_at"]),
        key=lambda p: p["updated_at"],
        reverse=True,
    )
    snapshot["closed_prs"] = sorted(
        (p for p in unique.values() if p["closed_at"]),
        key=lambda p: p["closed_at"],
        reverse=True,
    )
    snapshot["open_prs_updated_at"] = f"{now:%b} {now.day}, {now.year}"

    write_snapshot(path, original, snapshot)
    print(
        f"Verified {len(tracked)} PRs. {len(snapshot['open_prs'])} active, {len(snapshot['closed_prs'])} resolved as of {snapshot['open_prs_updated_at']}."
    )


if __name__ == "__main__":
    main()
