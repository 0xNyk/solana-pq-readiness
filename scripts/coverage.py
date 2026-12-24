#!/usr/bin/env python3
"""Check which validator clients the index covers and whether published benchmark figures match their raw files.

Without flags, both checks run against GitHub and nothing is written. --record also reads the stake behind each
client ID from mainnet and saves data/clients.json. Public reads only.
"""
import argparse
import csv
import hashlib
import io
import json
import sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.verify_snapshot import MAINNET, rpc  # noqa: E402

CLIENTS = ROOT / "data/clients.json"
BENCHMARKS = ROOT / "data/benchmarks.json"
REGISTRY = "solana-foundation/solana-validator-client-ids"

# Client ID: (gossip name, source repository or None, index rows, note).
# The registry names a repository for most IDs. Each one was opened and checked by hand.
SOURCES = {
    0: ("SolanaLabs", "solana-labs/solana", [], "Archived in January 2025. Agave replaced it."),
    1: ("JitoLabs", "jito-foundation/jito-solana", ["jito-foundation/jito-solana"], ""),
    2: ("Frankendancer", "firedancer-io/firedancer", ["firedancer-io/firedancer", "firedancer-io/agave"], "Firedancer networking code with an Agave runtime."),
    3: ("Agave", "anza-xyz/agave", ["anza-xyz/agave"], ""),
    4: ("AgavePaladin", "paladin-bladesmith/paladin-solana", ["paladin-bladesmith/paladin-solana"], ""),
    5: ("Firedancer", "firedancer-io/firedancer", ["firedancer-io/firedancer"], ""),
    6: ("AgaveBam", "jito-foundation/jito-solana", ["jito-foundation/jito-solana"], "Jito-Solana reports this ID once it connects to BAM."),
    7: ("Sig", "Syndica/sig", [], "Written in Zig, which the scanner cannot read."),
    8: ("Rakurai", "rakurai-io/rakurai-validator", ["rakurai-io/rakurai-validator"], ""),
    9: ("HarmonicFiredancer", "harmonic/samba", ["harmonic/samba"], ""),
    10: ("HarmonicAgave", "harmonic/salsa", ["harmonic/salsa"], ""),
    11: ("HarmonicFrankendancer", "harmonic/samba", ["harmonic/samba"], ""),
    12: ("FireBAM", "jito-foundation/firebam", ["jito-foundation/firebam"], ""),
    13: ("Raiku", None, [], "We found no public source."),
    14: ("FrankenBAM", "jito-foundation/firebam", ["jito-foundation/firebam"], ""),
    15: ("Mithril", "Overclock-Validator/mithril", [], "Written in Go. The scanner can read it now, but we have not added it yet."),
    16: ("MithrilHarmonic", "Overclock-Validator/mithril", [], "Written in Go. The scanner can read it now, but we have not added it yet."),
}


def fetch(url):
    request = Request(url, headers={"User-Agent": "coverage-check"})
    with urlopen(request, timeout=30) as reply:
        return reply.read()


def registry():
    rows = csv.DictReader(io.StringIO(fetch(f"https://raw.githubusercontent.com/{REGISTRY}/main/client-ids.csv").decode()))
    return {int(r["client_id"]): r["client_name"].strip() for r in rows}


def stake_by_client(nodes, votes):
    """Group active stake by the client each voting node reports. Older RPC nodes answer Unknown(16) for new IDs."""
    names = {f"Unknown({i})": s[0] for i, s in SOURCES.items()}
    reported = {n["pubkey"]: n.get("clientId") for n in nodes}
    groups = defaultdict(lambda: [0, 0])
    for account in votes["current"] + votes["delinquent"]:
        if stake := account["activatedStake"]:
            client = reported.get(account["nodePubkey"])
            group = groups[names.get(client, client) or "Not in gossip"]
            group[0] += stake
            group[1] += 1
    return dict(groups)


def build(names, nodes, votes, slot, now):
    if names.keys() != SOURCES.keys():
        raise ValueError(f"Review new or removed client IDs: {sorted(names.keys() ^ SOURCES.keys())}")
    groups = stake_by_client(nodes, votes)
    total = sum(stake for stake, _ in groups.values())

    def share(client):
        stake, validators = groups.pop(client, (0, 0))
        return {"stake_pct": round(100 * stake / total, 2), "validators": validators}

    clients = [
        {"id": i, "name": names[i], "gossip": gossip, "repo": repo, "index": index, "note": note, **share(gossip)}
        for i, (gossip, repo, index, note) in SOURCES.items()
    ]
    # Whatever is left reported an ID outside the registry or no contact info at all.
    other = [{"gossip": name, **share(name)} for name in sorted(groups, key=lambda n: -groups[n][0])]
    return {
        "checked_at": now,
        "registry": f"https://github.com/{REGISTRY}",
        "mainnet_slot": slot,
        "indexed_stake_pct": round(sum(c["stake_pct"] for c in clients if c["index"]), 1),
        "clients": sorted(clients, key=lambda c: (-c["stake_pct"], c["id"])),
        "other": other,
    }


def raw_value(document, path):
    for key in path:
        document = document[key]
    return document


def shown(figure, documents):
    """Format a raw value exactly as the site prints it."""
    document = documents[figure.get("source", 0)]
    value = raw_value(document, figure["path"])
    if "over" in figure:
        value /= raw_value(document, figure["over"])
    value *= figure.get("scale", 1)
    return f"{value:,.{figure.get('digits', 0)}f}{figure.get('unit', '')}"


def check_benchmark(benchmark):
    documents = []
    for source in benchmark["raw"]:
        body = fetch(f"https://raw.githubusercontent.com/{source['repo']}/{source['commit']}/{source['file']}")
        if hashlib.sha256(body).hexdigest() != source["sha256"]:
            raise ValueError(f"{benchmark['id']}: {source['file']} differs from its recorded digest")
        documents.append(json.loads(body))
    for figure in benchmark["figures"]:
        if (actual := shown(figure, documents)) != figure["value"]:
            raise ValueError(f"{benchmark['id']}: {figure['label']} is {actual} in the raw file, published {figure['value']}")
    return len(benchmark["figures"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true", help="Save the client table with current mainnet stake")
    args = parser.parse_args()
    names = registry()
    if args.record:
        with ThreadPoolExecutor() as pool:
            calls = [
                pool.submit(rpc, MAINNET, "getClusterNodes", []),
                pool.submit(rpc, MAINNET, "getVoteAccounts", [{"commitment": "finalized"}]),
                pool.submit(rpc, MAINNET, "getSlot", [{"commitment": "finalized"}]),
            ]
            nodes, votes, slot = (c.result() for c in calls)
        table = build(names, nodes, votes, slot, datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
        CLIENTS.write_text(json.dumps(table, indent=2) + "\n")
    saved = {c["id"]: c["name"] for c in json.loads(CLIENTS.read_text())["clients"]}
    if saved != names:
        raise SystemExit("The client ID registry changed. Review SOURCES, then run with --record.")
    print(f"verified {len(names)} registered client IDs")
    benchmarks = [b for b in json.loads(BENCHMARKS.read_text())["benchmarks"] if b["raw"]]
    with ThreadPoolExecutor() as pool:
        count = sum(pool.map(check_benchmark, benchmarks))
    print(f"verified {count} figures from {len(benchmarks)} benchmarks against their raw files")


if __name__ == "__main__":
    main()
