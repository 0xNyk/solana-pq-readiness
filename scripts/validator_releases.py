#!/usr/bin/env python3
"""Record release evidence for every public validator client in clients.json.

Usage: python3 scripts/validator_releases.py [--output data/validator-releases.json]

This is a release registry, not an adoption signal.  It intentionally records a
missing GitHub Release as missing evidence, rather than treating a repository tag
or a client stake share as a deployed version.  Set GITHUB_TOKEN to raise GitHub
API limits.  The token is sent only in the Authorization header and is never
written to the output.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
CLIENTS = ROOT / "data" / "clients.json"
API = "https://api.github.com"


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def fetch_json(url: str) -> object:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "solpq-validator-release-refresh",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = Request(url, headers=headers)
    with urlopen(request, timeout=30) as reply:
        return json.loads(reply.read().decode("utf-8"))


def release_record(release: dict) -> dict:
    return {
        "tag": release["tag_name"],
        "name": release.get("name") or release["tag_name"],
        "published_at": release.get("published_at"),
        "prerelease": bool(release.get("prerelease")),
        "url": release["html_url"],
        "notes_url": release["html_url"],
    }


def releases(repo: str) -> dict:
    releases_url = f"https://github.com/{repo}/releases"
    try:
        response = fetch_json(f"{API}/repos/{repo}/releases?per_page=100")
    except HTTPError as error:
        return {"state": "unavailable", "releases_url": releases_url, "error": f"GitHub HTTP {error.code}"}
    except URLError as error:
        return {"state": "unavailable", "releases_url": releases_url, "error": f"GitHub network error: {error.reason}"}
    if not isinstance(response, list):
        return {"state": "unavailable", "releases_url": releases_url, "error": "Unexpected GitHub response"}
    published = [r for r in response if not r.get("draft") and r.get("published_at")]
    published.sort(key=lambda r: r["published_at"], reverse=True)
    if not published:
        return {"state": "unpublished", "releases_url": releases_url}
    result = {"state": "published", "releases_url": releases_url, "latest": release_record(published[0])}
    if len(published) > 1:
        result["previous"] = release_record(published[1])
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "data" / "validator-releases.json")
    args = parser.parse_args()
    clients = json.loads(CLIENTS.read_text(encoding="utf-8"))
    existing = {}
    previous_generated_at = None
    retained = {}
    if args.output.exists():
        prior_output = json.loads(args.output.read_text(encoding="utf-8"))
        retained = {w["repo"]: w["preserved_generated_at"] for w in prior_output.get("refresh_warnings", [])}
        previous_generated_at = prior_output.get("generated_at")
        existing = {row["repo"]: row for row in prior_output.get("repositories", [])}
    grouped: dict[str, list[dict]] = {}
    for client in clients["clients"]:
        if repo := client.get("repo"):
            grouped.setdefault(repo, []).append(client)
    checked_at = now()
    rows = []
    warnings = []
    for repo, covered in sorted(grouped.items()):
        release = releases(repo)
        # A temporary GitHub failure must not replace useful prior evidence.
        if release["state"] == "unavailable" and repo in existing:
            previous = existing[repo].get("release", {})
            if previous.get("state") in {"published", "unpublished"}:
                warnings.append(
                    {
                        "repo": repo,
                        "error": release["error"],
                        "preserved_generated_at": retained.get(repo, previous_generated_at),
                    }
                )
                release = previous
        record = {
            "repo": repo,
            "source": f"https://github.com/{repo}",
            "client_ids": [
                {"id": client["id"], "name": client["name"], "gossip": client["gossip"]}
                for client in sorted(covered, key=lambda client: client["id"])
            ],
            "release": release,
        }
        rows.append(record)
    missing = [
        {"id": client["id"], "name": client["name"], "gossip": client["gossip"], "reason": client["note"] or "No public repository is recorded in the client registry."}
        for client in clients["clients"]
        if not client.get("repo")
    ]
    output = {
        "schema_version": 1,
        "generated_at": checked_at,
        "client_registry": {
            "url": clients["registry"],
            "checked_at": clients["checked_at"],
            "mainnet_slot": clients["mainnet_slot"],
            "indexed_stake_pct": clients["indexed_stake_pct"],
        },
        "repositories": rows,
        "missing_release_sources": missing,
        "refresh_warnings": warnings,
        "limits": [
            "A GitHub Release is publication evidence, not proof of validator deployment or cluster adoption.",
            "Operators must review the linked release notes before an upgrade.",
        ],
    }
    args.output.write_text(json.dumps(output, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    shown = args.output.relative_to(ROOT) if args.output.is_relative_to(ROOT) else args.output
    print(f"wrote {shown} for {len(rows)} public repositories")


if __name__ == "__main__":
    main()
