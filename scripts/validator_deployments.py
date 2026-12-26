#!/usr/bin/env python3
"""Capture public validator deployment and activation evidence.

A release tag, a repository checkout and a deployed node are different facts.
This collector deliberately stores only aggregated deployment information. It
never writes validator IPs, identities or vote accounts into the public file.
"""

from __future__ import annotations

import argparse
import json
from datetime import UTC, datetime
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
EDGENET = "https://edgenet.solana.com/info.json"


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def fetch(url: str) -> dict:
    request = Request(url, headers={"User-Agent": "solpq-validator-deployments"})
    with urlopen(request, timeout=30) as reply:
        value = json.loads(reply.read().decode())
    if not isinstance(value, dict):
        raise TypeError("Expected object from deployment source")
    return value


def short(sha: str | None) -> str | None:
    return sha[:8] if isinstance(sha, str) and len(sha) == 40 else None


def deployment(source: dict, observed_at: str) -> dict:
    nodes = source.get("nodes")
    if not isinstance(nodes, list):
        raise TypeError("Deployment source has no node list")
    grouped: dict[tuple[str, str, str], int] = {}
    for node in nodes:
        if not isinstance(node, dict):
            continue
        repo = node.get("repo")
        ref = node.get("ref")
        sha = node.get("sha")
        client = node.get("client")
        if not all(isinstance(value, str) for value in (repo, ref, sha, client)):
            continue
        grouped[(client, repo.removesuffix(".git"), sha)] = (
            grouped.get((client, repo.removesuffix(".git"), sha), 0) + 1
        )
    rows = [
        {
            "client": client,
            "repo": repo.removeprefix("https://github.com/"),
            "commit": sha,
            "commit_short": short(sha),
            "nodes": count,
            "source": f"https://github.com/{repo.removeprefix('https://github.com/')}/commit/{sha}",
        }
        for (client, repo, sha), count in sorted(grouped.items())
    ]
    return {
        "cluster": "Edgenet",
        "source": EDGENET,
        "observed_at": observed_at,
        "genesis_hash": source.get("genesis_hash"),
        "status": source.get("status"),
        "node_count": sum(row["nodes"] for row in rows),
        "builds": rows,
        "limits": [
            "Deployment counts are aggregated. Host addresses, node identities and vote accounts are deliberately omitted.",
            "A deployment record is not a measurement of stake, load, transaction acceptance or mainnet adoption.",
        ],
    }


def build(source: dict, observed_at: str) -> dict:
    releases = json.loads((DATA / "validator-releases.json").read_text())
    scoreboard = json.loads((DATA / "scoreboard.json").read_text())
    protocol = json.loads((DATA / "protocol-map.json").read_text())
    result = deployment(source, observed_at)
    indexed = {row["repo"]: row for row in scoreboard["repos"]}
    release_by_repo = {row["repo"]: row["release"] for row in releases["repositories"]}
    for row in result["builds"]:
        indexed_row = indexed.get(row["repo"])
        row["indexed_commit"] = indexed_row.get("head_sha") if indexed_row else None
        row["indexed_commit_short"] = short(row["indexed_commit"])
        row["release"] = release_by_repo.get(row["repo"], {"state": "not tracked"})
        row["snapshot_relation"] = (
            "same commit"
            if row["indexed_commit"] == row["commit"]
            else "different source snapshot"
            if indexed_row
            else "not indexed"
        )
        evidence = indexed_row.get("runtime_evidence", {}) if indexed_row else {}
        row["indexed_parser"] = (
            {
                "package": evidence.get("package"),
                "version": evidence.get("version"),
                "fixtures": evidence.get("fixtures"),
                "passed": evidence.get("passed"),
                "tested_at": evidence.get("tested_at"),
            }
            if evidence
            else None
        )
        row["deployment_parser_relation"] = "not published by the deployment record"
    result.update(
        {
            "schema_version": 1,
            "generated_at": now(),
            "release_registry_generated_at": releases["generated_at"],
            "source_snapshot_generated_at": scoreboard["generated_at"],
            "activations": [
                {
                    "id": proposal["id"],
                    "title": proposal["title"],
                    "proposal_state": proposal["proposal"]["state"],
                    "feature_gate": proposal.get("featureGate", {}),
                    "implementations": [
                        {
                            "client": item["client"],
                            "status": item["status"],
                            "url": item.get("evidence", {}).get("url")
                            if isinstance(item.get("evidence"), dict)
                            else None,
                        }
                        for item in proposal.get("implementations", [])
                    ],
                }
                for proposal in protocol["proposals"]
                if proposal["id"]
                in {"SIMD-0742", "SIMD-0759", "SIMD-0772", "SIMD-0791"}
            ],
            "limits": result["limits"]
            + [
                "Proposal status, implementation evidence, feature observations and deployment records are retained as separate evidence types.",
            ],
        }
    )
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output", type=Path, default=DATA / "validator-deployments.json"
    )
    parser.add_argument(
        "--input", type=Path, help="Use a saved Edgenet info.json response"
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Validate an existing output without network access",
    )
    args = parser.parse_args()
    if args.check:
        doc = json.loads(args.output.read_text())["deployment"]
        if doc["schema_version"] != 1 or doc["cluster"] != "Edgenet":
            raise ValueError("Unexpected deployment schema or cluster")
        if any("host" in json.dumps(row).lower() for row in doc["builds"]):
            raise ValueError("Expected aggregate build records only")
        print(f"validated {args.output}")
        return
    source = json.loads(args.input.read_text()) if args.input else fetch(EDGENET)
    observed_at = (
        source.get("published_at")
        if isinstance(source.get("published_at"), str)
        else now()
    )
    args.output.write_text(
        json.dumps({"deployment": build(source, observed_at)}, indent=2) + "\n"
    )
    print(f"wrote {args.output}")


if __name__ == "__main__":
    main()
