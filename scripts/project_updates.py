"""Collect merged SolPQ PRs for the next reviewed Pulse snapshot."""

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UPDATES = ROOT / "data/project-updates.json"
REPO = "0xNyk/solana-pq-readiness"
# The curated history through PR 188 intentionally omits some older merges.
START = "2026-12-26T16:42:45Z"
PAGE_SIZE = 100


def fetch_page(page):
    endpoint = (
        f"repos/{REPO}/pulls?state=closed&base=main&sort=updated"
        f"&direction=desc&per_page={PAGE_SIZE}&page={page}"
    )
    return json.loads(
        subprocess.check_output(
            ["gh", "api", "--hostname", "github.com", endpoint],
            cwd=ROOT,
        )
    )


def collect(existing, fetch, ancestors):
    """Read through the fixed boundary so late listings cannot leave gaps."""
    by_pr = {entry["pr"]: entry for entry in existing}
    if len(by_pr) != len(existing):
        raise ValueError("Duplicate project update")
    page = 1
    while True:
        rows = fetch(page)
        if not isinstance(rows, list):
            raise TypeError("Expected a GitHub pull request list")
        for pr in rows:
            at = pr["merged_at"]
            number = pr["number"]
            if not at or at < START or number in by_pr:
                continue
            if pr["base"]["ref"] != "main" or pr["head"]["ref"] == "rescan/daily":
                continue
            sha = pr["merge_commit_sha"]
            if sha not in ancestors:  # main advanced after checkout
                continue
            title = " ".join(pr["title"].split())
            if (
                not title
                or type(number) is not int
                or number < 1
                or not re.fullmatch(r"[a-f0-9]{40}", sha)
                or not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", at)
            ):
                raise ValueError("Invalid merge metadata")
            by_pr[number] = {
                "pr": number,
                "mergedAt": at,
                "title": title,
                "detail": f"Merged into main at {sha[:7]}.",
                "href": "/pulse/?category=project",
                "action": "All project updates",
                "commit": sha,
            }
        if len(rows) < PAGE_SIZE or rows[-1]["updated_at"] < START:
            break
        page += 1
    return sorted(by_pr.values(), key=lambda row: row["mergedAt"], reverse=True)


def main():
    if (
        subprocess.check_output(
            ["git", "rev-parse", "--is-shallow-repository"], cwd=ROOT, text=True
        ).strip()
        == "true"
    ):
        raise SystemExit("Pulse requires a full checkout to verify merge commits.")
    ancestors = set(
        subprocess.check_output(
            ["git", "rev-list", "HEAD"],
            cwd=ROOT,
            text=True,
        ).splitlines()
    )
    existing = json.loads(UPDATES.read_text(encoding="utf-8"))
    updates = collect(existing, fetch_page, ancestors)
    if updates != existing:
        UPDATES.write_text(
            json.dumps(updates, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
    print(f"Added {len(updates) - len(existing)} merged PRs to Pulse.")


if __name__ == "__main__":
    main()
