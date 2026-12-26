# Cross-check: run the reference Python model (replay/blocks.py measure)
# on the same slots and compare per-transaction message_bytes and signer counts with the TS rows.
import glob
import json
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
HARNESS = HERE.parent
REPLAY = HARNESS.parent
sys.path.insert(0, str(REPLAY))
import blocks

key = os.environ.get("HELIUS_API_KEY", "").strip()
if not key:
    raise SystemExit("HELIUS_API_KEY is not set")
blocks.RPC = "https://mainnet.helius-rpc.com/?api-key=" + key

rows_files = sorted(glob.glob(str(HARNESS / "out" / "rows-*.json")))
if not rows_files:
    raise SystemExit("no out/rows-*.json files; run the harness with --rows first")
rows_file = rows_files[-1]
bench_file = rows_file.replace("rows-", "benchmark-")
ts_rows = json.load(open(rows_file))
slots = json.load(open(bench_file))["totals"]["slots"]
ref = []
votes = 0
for bi, slot in enumerate(slots):
    b = blocks.rpc("getBlock", [slot, blocks.OPTS])["result"]
    for i, tx in enumerate(b["transactions"]):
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
    if exp != got or sorted(a[10].split("|") if a[10] else []) != sorted(t["programs"]):
        mism += 1
        if mism <= 5:
            print("mismatch", exp, got, a[10], t["programs"])
print("mismatches", mism)
for scen in ("payer", "wallets", "all"):
    s = []
    for a in ref:
        n, o, u, m = int(a[3]), int(a[4]), int(a[13]), int(a[7])
        pq = {"payer": 1, "wallets": n - o, "all": n}[scen]
        s.append(m + pq * 3734 + (n - pq) * 65)
    print("reference", scen, "over8192", sum(x > 8192 for x in s), "over12288", sum(x > 12288 for x in s))
if mism or len(ref) != len(ts_rows):
    raise SystemExit(1)
