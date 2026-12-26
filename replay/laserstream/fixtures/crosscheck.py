# Cross-check: run the reference Python model (replay/blocks.py measure)
# on the same slots and compare per-transaction message_bytes and signer counts with the TS rows.
import argparse
import json
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
HARNESS = HERE.parent
REPLAY = HARNESS.parent
sys.path.insert(0, str(REPLAY))
import blocks

parser = argparse.ArgumentParser(description="Compare saved benchmark rows with the Python model.")
parser.add_argument("--offline", action="store_true", help="use only the saved examples")
parser.add_argument("--out", type=Path, default=HARNESS / "out")
args = parser.parse_args()
mode = "offline" if args.offline else "rpc-sample"
for rows_file in sorted(args.out.glob("rows-*.json"), reverse=True):
    bench_file = rows_file.with_name("benchmark-" + rows_file.name.removeprefix("rows-"))
    if not bench_file.is_file():
        continue
    bench = json.loads(bench_file.read_text())
    if bench["mode"] == mode:
        break
else:
    raise SystemExit(f"no {mode} rows found; run the harness with --rows first")

ts_rows = json.loads(rows_file.read_text())
slots = bench["totals"]["slots"]
if args.offline:
    published = json.loads((REPLAY.parent / "public" / "replay-rows.json").read_text())
    if published != ts_rows:
        raise SystemExit("offline rows differ from public/replay-rows.json")
    groups = {}
    fixtures = json.loads((HERE / "replay-examples-full.json").read_text())
    browser = json.loads((REPLAY.parent / "public" / "replay-examples.json").read_text())
    for signature, tx in fixtures.items():
        saved = browser[signature]
        n = tx["expected"]["signers"]
        if (saved["slot"] != tx["slot"] or saved["transaction"] != tx["transaction"]
                or any(saved[field][:n] != tx["meta"][field][:n] for field in ("preBalances", "postBalances"))):
            raise SystemExit(f"inspector input differs for {signature}")
        tx["transaction"] = [tx["transaction"], "base64"]
        groups.setdefault(tx["slot"], []).append((signature, tx))
    if sorted(groups) != slots or not slots:
        raise SystemExit("fixture slots differ from report")
    if [sig for slot in slots for sig, _ in groups[slot]] != [r["signature"] for r in ts_rows]:
        raise SystemExit("fixture identities differ from report")
    for row in ts_rows:
        sig = row["signature"]
        url = f"https://solpq.xyz/transactions/?sig={sig}#inspector"
        if row.get("inspectorUrl") != url or row.get("slot") != browser[sig]["slot"]:
            raise SystemExit(f"incorrect inspector link or slot for {sig}")
else:
    key = os.environ.get("HELIUS_API_KEY", "").strip()
    if not key:
        raise SystemExit("HELIUS_API_KEY is not set")
    blocks.RPC = "https://mainnet.helius-rpc.com/?api-key=" + key

ref = []
votes = 0
for bi, slot in enumerate(slots):
    if args.offline:
        transactions = [tx for _, tx in groups[slot]]
    else:
        transactions = blocks.rpc("getBlock", [slot, blocks.OPTS])["result"]["transactions"]
    for i, tx in enumerate(transactions):
        row = blocks.measure(bi, i, tx)
        if row is None:
            votes += 1
            continue
        ref.append(row)
print("slots", slots, "reference non-vote rows", len(ref), "reference votes", votes, "ts rows", len(ts_rows))
mism = 0
for a, t in zip(ref, ts_rows):
    exp = (int(a[3]), int(a[4]), int(a[5]), int(a[6]), int(a[7]), int(a[13]), str(a[1]))
    got = (t["signers"], t["oneOffSigners"], t["accounts"], t["instructions"], t["messageBytes"], t["unfundedSigners"], str(t["version"]))
    n, o, _, _, m, u, _ = exp
    counts = {"payer": 1, "sponsored": max(n - o - 1, 1), "funded": n - o - u, "wallets": n - o, "all": n}
    sizes = {k: m + pq * blocks.SLOTS["ml_dsa_44"] + (n - pq) * blocks.ED25519_SLOT for k, pq in counts.items()}
    if sizes != t["sizes"] or exp != got or sorted(a[10].split("|") if a[10] else []) != sorted(t["programs"]):
        mism += 1
        if mism <= 5:
            print("mismatch at row", t["seq"], "signature", t["signature"])
            if exp != got:
                print("reference fields", exp, "reported", got)
            if sizes != t["sizes"]:
                print("reference bytes", sizes, "reported", t["sizes"])
            if sorted(a[10].split("|") if a[10] else []) != sorted(t["programs"]):
                print("reference programs", a[10], "reported", t["programs"])
print("mismatches", mism)
if mism or len(ref) != len(ts_rows):
    raise SystemExit(1)
