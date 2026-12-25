#!/usr/bin/env python3
"""Model how much block data multiple concurrent proposers need once signatures are post-quantum.

New Constellation v1.0 (Kniep and Wattenhofer, November 14, 2026) lets a user send one transaction to several of the
three proposers of a slot. Section 3.2 describes two ways. A plain transaction goes out as full copies. A private one is
encrypted, erasure coded into n fragments of which any t rebuild it, and every fragment travels with a key share and a
public header signed by the fee payer. The proposers share the capacity of a slot, and duplicates are removed only when
the blocks are merged, so every copy and every fragment uses block data.

Measured: the transactions of the nearly full mainnet blocks in capacity.csv.gz, and how many accounts each one
writes.
Modeled: every transaction as V2 with one scheme for every signer, sent in one of the ways below, with each block
scaled to a compute limit with its own mix. The paper gives no value for its block size limit and no wire format. The
model spreads Agave's 5 MiB per 200 ms over the four 50 ms slots, which leaves the ratio unchanged, and uses a plain
layout of the fields the paper names. The fee payer's address and post-quantum key each appear twice in a private
fragment. Slice padding, inclusion fees and changes in behavior are left out.
"""
import argparse, csv, gzip, io, json, sys, time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import capacity

DATA, RESULT = HERE / "proposers.csv.gz", HERE / "proposers.json"
FIELDS = ["slot", "index", "writable"]
# Scheme byte and signature. The post-quantum schemes add a framing byte and the public key.
SLOT = {"Ed25519": 1 + 64, "FN-DSA-512": capacity.SIGNER_BYTES["FN-DSA-512"], "ML-DSA-44": capacity.SIGNER_BYTES["ML-DSA-44"]}
LIMITS, CAPS = [50, 100], {"5 MiB": 5 * 2**20, "10 MiB": 10 * 2**20, "14.9 MiB": capacity.LEADERS[3]["bytes"]}  # the last is proposed for Agave
TAG = 16  # authentication tag of the encrypted transaction
# Transaction ID, fee payer, compute limit, priority fee, target slot, account count, n, t and the fragment index.
HEADER = 32 + 32 + 4 + 8 + 8 + 1 + 3
KEY_SHARE = 32  # its index is the fragment index
SHARES = [0, 25, 50, 75, 100]


def plain(message, signers, writable, slot, n):
    return n * (message + signers * slot + capacity.ENTRY_OVERHEAD)


def private(message, signers, writable, slot, n, t, inner=0, header=1):
    """n fragments. `inner` signatures are dropped from the hidden transaction, and each header carries `header`."""
    hidden = message + (signers - inner) * slot + TAG
    return n * (-(-hidden // t) + KEY_SHARE + HEADER + 32 * writable + header * slot + capacity.ENTRY_OVERHEAD)


WAYS = {
    "one": ("One copy", lambda *a: plain(*a, 1)),
    "two": ("Two copies", lambda *a: plain(*a, 2)),
    "three": ("Three copies", lambda *a: plain(*a, 3)),
    "private": ("Private, 2 of 3, as described", lambda *a: private(*a, 3, 2)),
    # Safe only if the transaction ID commits to the whole hidden message and header signatures cannot be reused elsewhere.
    "one_signature": ("Private, 2 of 3, fee payer signs once", lambda *a: private(*a, 3, 2, inner=1)),
    # The fee payer's signature moves into the hidden part, so a header can only be checked after decryption.
    "late_check": ("Private, 2 of 3, signature only in the fragments", lambda *a: private(*a, 3, 2, header=0)),
}


def collect(s):
    """Count the accounts each transaction in a nearly full block locks for writing."""
    import inclusion
    rows = []
    for slot in s.slots[s.full].tolist():
        block = capacity.replay.rpc("getBlock", [slot, capacity.OPTS]).get("result")
        if not block: raise RuntimeError(f"block {slot} is unavailable")
        wanted = set(s.index[s.block == np.searchsorted(s.slots, slot)].tolist())
        rows += [[slot, i, len(inclusion.writable(tx)[1])] for i, tx in enumerate(block["transactions"]) if i in wanted]
        time.sleep(1)
    buffer = io.StringIO()
    w = csv.writer(buffer, lineterminator="\n"); w.writerow(FIELDS); w.writerows(rows)
    DATA.write_bytes(gzip.compress(buffer.getvalue().encode(), 9, mtime=0))


def load_sample():
    """Load the block sample and per-transaction indexes from capacity.csv.gz."""
    s = capacity.load()
    with gzip.open(capacity.DATA, "rt") as f:
        f.readline(); s.index = np.loadtxt(f, delimiter=",", dtype=np.int64)[:, 1]
    return s


def load():
    """The rows of the nearly full blocks, with the writable accounts of each."""
    s = load_sample()
    if not DATA.exists(): return s, None
    with gzip.open(DATA, "rt") as f:
        if f.readline().strip().split(",") != FIELDS: raise ValueError("unexpected columns")
        found = {(a, b): c for a, b, c in np.loadtxt(f, delimiter=",", dtype=np.int64).tolist()}
    rows = np.flatnonzero(np.isin(s.block, s.full))
    keys = list(zip(s.slots[s.block[rows]].tolist(), s.index[rows].tolist()))
    if set(keys) != set(found): raise ValueError("proposers.csv.gz and capacity.csv.gz hold different transactions")
    return s, (rows, np.array([found[k] for k in keys]))


def summarize(s, picked):
    rows, writable = picked
    message, signers, block = s.message[rows], s.signers[rows], np.searchsorted(s.full, s.block[rows])
    cost, day = s.block_cost[s.full], s.day[s.full]
    pct = lambda v: round(100 * float(v), 1)
    out = {"window": s.window, "blocks": len(s.full), "transactions": len(rows), "writable_p50": int(np.median(writable)), "limits": LIMITS, "schemes": {}}
    for scheme, slot in SLOT.items():
        out["schemes"][scheme] = {}
        sizes = {way: size(message, signers, writable, slot) for way, (_, size) in WAYS.items()}
        need = {way: np.bincount(block, v, len(s.full)) / cost for way, v in sizes.items()}
        for way, per_unit in need.items():
            entry = {"bytes_p50": int(np.median(sizes[way])), "times_one_copy": round(float(sizes[way].sum() / sizes["one"].sum()), 2), "need_mib": {}, "kept": {}}
            for m in LIMITS:
                entry["need_mib"][str(m)] = round(float(np.median(per_unit * m * 1e6)) / 2**20, 1)
                entry["kept"][str(m)] = {name: pct(capacity.kept(per_unit * m * 1e6, cap).mean()) for name, cap in CAPS.items()}
            # Full blocks cluster in time, so whole days are resampled. Few days make the range indicative.
            share, rng = capacity.kept(per_unit * 100e6, CAPS["5 MiB"]), np.random.default_rng(capacity.DRAW_SEED)
            groups = [share[day == d] for d in np.unique(day)]
            draws = [np.concatenate([groups[i] for i in rng.integers(0, len(groups), len(groups))]).mean() for _ in range(3000)]
            entry["kept_at_100m_range"] = [pct(v) for v in np.percentile(draws, [2.5, 97.5])]
            # Part of every block's transactions uses this way and the rest sends one copy.
            entry["kept_at_100m_by_share"] = [pct(capacity.kept((x * per_unit + (100 - x) * need["one"]) * 1e6, CAPS["5 MiB"]).mean()) for x in SHARES]
            out["schemes"][scheme][way] = entry
    out["shares"] = SHARES
    # The smallest case in the text: a transfer with one signer that writes two accounts.
    transfer = (np.array([156]), np.array([1]), np.array([2]))
    out["transfer"] = {scheme: {way: int(size(*transfer, slot)[0]) for way, (_, size) in WAYS.items()} for scheme, slot in SLOT.items()}
    return out


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--collect", action="store_true", help="fetch the nearly full blocks again")
    p.add_argument("--check", action="store_true", help="recompute the saved summary from the saved rows")
    a = p.parse_args()
    old = json.loads(RESULT.read_text()) if RESULT.exists() else {}
    if a.collect: collect(load_sample())
    result = {"collected_at": old.get("collected_at"), **summarize(*load())}
    if a.collect or not result["collected_at"]: result["collected_at"] = datetime.now(timezone.utc).date().isoformat()
    if a.check:
        if result != old: raise SystemExit("the saved summary does not match the rows")
        print(f"verified {result['transactions']:,} transactions in {result['blocks']} nearly full blocks"); return
    RESULT.write_text(json.dumps(result, indent=1) + "\n")
    print(f"saved {result['transactions']:,} transactions in {result['blocks']} nearly full blocks")


if __name__ == "__main__": main()
