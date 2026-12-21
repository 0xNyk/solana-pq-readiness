"""Reverify the curated public GitHub PRs in a scoreboard snapshot.

    python3 scripts/refresh_prs.py data/scoreboard.json
    python3 scripts/refresh_prs.py data/scoreboard.json --add owner/repo#123 SIMDs

Only include newly discovered PRs after reviewing their scope. No GitHub writes.
"""

import argparse
import json
import re
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path


def fetch_pr(item: tuple[str, str]) -> dict | None:
    key, scope = item
    if not re.fullmatch(r"[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+#[1-9][0-9]*", key):
        raise ValueError(f"Invalid repository or PR number: {key}")
    repo, number = key.split("#")
    result = subprocess.run(
        ["gh", "api", "--hostname", "github.com", f"repos/{repo}/pulls/{number}"],
        check=True, capture_output=True, text=True, timeout=30,
    )
    pr = json.loads(result.stdout)
    base = pr["base"]["repo"]
    if base["private"] or base["visibility"] != "public":
        raise ValueError("Only public repositories can be included")
    if pr["state"] == "closed":
        print(f"Removed {key} ({'merged' if pr['merged'] else 'closed'})")
        return None
    if pr["state"] != "open" or pr["number"] != int(number):
        raise ValueError(f"Unexpected PR response for {key}")
    return {
        "repo": base["full_name"],
        "number": pr["number"],
        "title": pr["title"].replace("—", "-").replace("–", "-"),
        "author": pr["user"]["login"],
        "status": "DRAFT" if pr["draft"] else "OPEN",
        "scope": scope,
        "updated_at": pr["updated_at"][:10],
        "url": pr["html_url"],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("--add", nargs=2, action="append", default=[], metavar=("OWNER/REPO#N", "SCOPE"))
    args = parser.parse_args()
    path = args.snapshot
    original = path.read_bytes()
    snapshot = json.loads(original)
    tracked = {f"{p['repo']}#{p['number']}": p["scope"] for p in snapshot["open_prs"]}
    tracked.update(args.add)

    with ThreadPoolExecutor(max_workers=4) as pool:
        verified = [pr for pr in pool.map(fetch_pr, tracked.items()) if pr]
    unique = {pr["url"]: pr for pr in verified}
    snapshot["open_prs"] = sorted(unique.values(), key=lambda p: p["updated_at"], reverse=True)
    now = datetime.now(timezone.utc)
    snapshot["open_prs_updated_at"] = f"{now:%b} {now.day}, {now.year}"

    # Fail closed on any API error or a concurrent scoreboard refresh.
    with tempfile.TemporaryDirectory(dir=path.parent) as directory:
        output = Path(directory) / path.name
        output.write_text(json.dumps(snapshot, indent=2) + "\n", encoding="utf-8")
        if path.read_bytes() != original:
            raise RuntimeError(f"{path} changed while verifying PRs. Retry the refresh.")
        output.replace(path)
    print(f"Verified {len(tracked)} PRs. {len(unique)} open as of {snapshot['open_prs_updated_at']}.")


if __name__ == "__main__":
    main()
