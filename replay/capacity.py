#!/usr/bin/env python3
"""Model how much block data Solana needs if every signer uses a post-quantum key.

Measured: size, signers and cost units of every non-vote transaction in two
random draws of finalized mainnet blocks over the same seven days. The first is
the draw in blocks.json. The second adds 900 blocks, because few blocks are full.

Modeled: the same transactions rebuilt as V2 with larger signatures, then each
nearly full block scaled to a higher compute limit with its own mix. Cost units
stay as measured, since SIMD-0759 charges every scheme the same signature cost.
Transactions keep their new size even where it exceeds a transaction size limit.
The summary also reports how many do, and the result without them.
"""
import argparse, csv, gzip, io, json, random, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import blocks as replay

DATA, RESULT = HERE / "capacity.csv.gz", HERE / "capacity.json"
FIELDS = ["slot", "index", "bytes", "signers", "message_bytes", "payer", "cost_units"]
DRAW, DRAW_SEED = 900, 20261224
# Two framing bytes, the public key and the signature.
SIGNER_BYTES = {"FN-DSA-512": 1565, "ML-DSA-44": 3734, "SLH-DSA-128s": 2 + 32 + 7856}
ENTRY_OVERHEAD = 56  # one transaction per entry: a 48 B entry header and an 8 B count
LIMITS = [50, 60, 70, 80, 90, 100]
BLOCK_COST, FULL = 50_000_000, 0.9
SHRED_CAP = 16_384
TRANSACTION_CAPS = (4096, 8192, 12288)


def firedancer_bytes(largest_transaction, shreds=SHRED_CAP):
    """fd_shred_batch_pack_data_max at 50dbd2ea: worst-case padding for the largest transaction."""
    payload, entry = 32 * 963, 48 + largest_transaction
    watermark = 2 * payload - 8
    first, last = -(-(8 + entry) // payload), -(-(watermark + 8 + entry) // payload)
    return (shreds // 32 - first - last - 2) // 2 * (watermark - entry)


# default.toml sets max_block_size_kib = 8000, which pack divides by the 1,203 B shred size.
# Post-quantum signers need transactions above 4,096 B, so padding is reserved for the proposed 8,192 B.
FIREDANCER_SHREDS = 8000 * 1024 // 1203
LEADERS = [
    {"id": "agave", "label": "Agave 4.5.1 and later", "bytes": 5 * 2**20},
    {"id": "agave-old", "label": "Agave 4.2 to 4.5.0", "bytes": 10 * 2**20},
    {"id": "firedancer", "label": "Firedancer default", "bytes": firedancer_bytes(8192, FIREDANCER_SHREDS)},
    # anza-xyz/agave pull request 17390 at 860d890b, not merged: 512 FEC sets less 4 reserved, before padding.
    {"id": "agave-proposed", "label": "Proposed for Agave", "bytes": (SHRED_CAP // 32 - 4) * 32 * 963},
]
OPTS = {"encoding": "base64", "maxSupportedTransactionVersion": 1, "transactionDetails": "full", "rewards": False, "commitment": "finalized"}


def collect():
    """Fetch the saved blocks again, or draw them if none are saved. Public RPC limits make this take about an hour."""
    if DATA.exists():
        draws = load().slots.tolist()
    else:
        saved = json.loads((HERE / "blocks.json").read_text())
        low, high = saved["window"]
        rng = random.Random(DRAW_SEED)
        edges = [low + (high - low) * i // DRAW for i in range(DRAW + 1)]
        draws = [b["slot"] for b in saved["blocks"]] + [rng.randrange(edges[i], edges[i + 1]) for i in range(DRAW)]

    def one(slot):
        began, tries = time.monotonic(), 0
        while True:
            body = replay.rpc("getBlock", [slot, OPTS])
            if body.get("result"): break
            if (body.get("error") or {}).get("code") not in (-32007, -32009):
                tries += 1
                if tries < 4: time.sleep(3 * tries); continue
                print(f"unavailable {slot}", flush=True); tries = 0
            slot += 1  # a skipped slot moves to the next produced block
        rows = []
        for index, tx in enumerate(body["result"]["transactions"]):
            r = replay.measure(0, index, tx)
            if r: rows.append([slot, index, r[2], r[3], r[7], r[9], tx["meta"]["costUnits"]])
        time.sleep(max(0, 2.4 - (time.monotonic() - began)))  # stay under the public data limit
        return slot, rows

    found = {}
    with ThreadPoolExecutor(3) as pool:
        for done, (slot, rows) in enumerate(pool.map(one, draws), 1):
            found.setdefault(slot, rows)
            if done % 50 == 0: print(f"{done}/{len(draws)} blocks", flush=True)
    return [r for slot in sorted(found) for r in found[slot]]


def save(rows):
    ids = {}  # payers only need to be told apart
    buffer = io.StringIO()
    w = csv.writer(buffer, lineterminator="\n"); w.writerow(FIELDS)
    w.writerows([*r[:5], ids.setdefault(r[5], len(ids)), r[6]] for r in rows)
    DATA.write_bytes(gzip.compress(buffer.getvalue().encode(), 9, mtime=0))


class Sample:
    def __init__(self, table, window):
        slot, _, self.raw, self.signers, self.message, self.payer, self.cost = table.T
        self.slots, self.block = np.unique(slot, return_inverse=True)
        self.count, self.window = len(self.slots), list(window)
        self.block_cost = self.total(self.cost)
        self.day = (self.slots - window[0]) * 7 // (window[1] - window[0] + 1)
        self.full = np.flatnonzero(self.block_cost >= FULL * BLOCK_COST)

    def total(self, values): return np.bincount(self.block, values, self.count)
    def sizes(self, scheme): return self.message + self.signers * SIGNER_BYTES[scheme]
    def density(self, sizes): return self.total(sizes + ENTRY_OVERHEAD) / self.block_cost


def load():
    with gzip.open(DATA, "rt") as f:
        header = f.readline().strip().split(",")
        if header != FIELDS: raise ValueError("unexpected columns")
        table = np.loadtxt(f, delimiter=",", dtype=np.int64)
    # blocks.json may be redrawn later, so this study keeps its own window.
    source = RESULT if RESULT.exists() else HERE / "blocks.json"
    return Sample(table, json.loads(source.read_text())["window"])


def kept(need, cap): return np.minimum(1, cap / need)


def summarize(s):
    pct = lambda v: round(100 * float(v), 1)
    mib = lambda v: round(float(v) / 2**20, 1)
    fullness = 100 * s.block_cost / BLOCK_COST
    out = {"window": s.window, "blocks": s.count, "transactions": len(s.raw), "fullness_p50": round(float(np.median(fullness)), 1),
           "full_blocks": len(s.full), "full_blocks_by_day": np.bincount(s.day[s.full], minlength=7).tolist(),
           "limits": LIMITS, "leaders": LEADERS, "firedancer_ceiling_bytes": firedancer_bytes(8192), "schemes": {}}
    in_full = np.isin(s.block, s.full)
    today = s.density(s.raw)[s.full]
    out["today_mib"] = {str(m): mib(np.median(today * m * 1e6)) for m in LIMITS}
    days = np.unique(s.day[s.full])
    for scheme, size in SIGNER_BYTES.items():
        every = s.density(s.sizes(scheme))
        own = every[s.full]
        rng = np.random.default_rng(DRAW_SEED)
        entry = {"signer_bytes": size, "need_mib": {}, "kept": {}, "kept_all_blocks": {}}
        for m in LIMITS:
            need = own * m * 1e6
            entry["need_mib"][str(m)] = {"p50": mib(np.median(need)), "p90": mib(np.percentile(need, 90)), "max": mib(need.max())}
        for leader in LEADERS:
            entry["kept"][leader["id"]] = [pct(kept(own * m * 1e6, leader["bytes"]).mean()) for m in LIMITS]
            entry["kept_all_blocks"][leader["id"]] = [pct(kept(every * m * 1e6, leader["bytes"]).mean()) for m in LIMITS]
        sizes = s.sizes(scheme)
        entry["transactions_over_pct"] = {str(v): pct((sizes[in_full] > v).mean()) for v in TRANSACTION_CAPS}
        fits = sizes <= 8192
        trimmed = (s.total((sizes + ENTRY_OVERHEAD) * fits) / s.total(s.cost * fits))[s.full]
        entry["kept_at_100m_within_8192"] = pct(kept(trimmed * 100e6, LEADERS[0]["bytes"]).mean())
        # Full blocks cluster in time, so whole days are resampled. Few days make the range indicative.
        share = kept(own * 100e6, LEADERS[0]["bytes"])
        groups = [share[s.day[s.full] == d] for d in days]
        draws = [np.concatenate([groups[i] for i in rng.integers(0, len(groups), len(groups))]).mean() for _ in range(3000)]
        entry["kept_at_100m_range"] = [pct(v) for v in np.percentile(draws, [2.5, 97.5])]
        half = []
        for _ in range(20):
            adopted = (rng.random(s.payer.max() + 1) < 0.5)[s.payer]
            half.append(kept(s.density(np.where(adopted, s.sizes(scheme), s.raw))[s.full] * 100e6, LEADERS[0]["bytes"]).mean())
        entry["kept_at_100m_half_adopted"] = pct(np.mean(half))
        out["schemes"][scheme] = entry
    return out


def shreds(s, binary):
    """Run Agave's shredder on each nearly full block, refilled to a limit by redrawing its own transactions."""
    def run(job):
        limit, scheme = job
        sizes, rng, lines = s.sizes(scheme) + 48, np.random.default_rng(DRAW_SEED), []
        for block in s.full:
            own = np.flatnonzero(s.block == block)
            pick = rng.choice(own, int(limit * 1.76e6 / s.cost[own].mean()) + 400)
            pick = pick[:np.searchsorted(np.cumsum(s.cost[pick]), limit * 1e6, "right")]
            lines.append(" ".join(map(str, sizes[pick])))
        done = subprocess.run([binary], input="\n".join(lines) + "\n", capture_output=True, text=True, check=True)
        data = [int(line.split()[1]) for line in done.stdout.splitlines()]
        if len(data) != len(s.full): raise RuntimeError("the shredder skipped a block")
        return {"scheme": scheme, "limit": limit, "mean": round(float(np.mean(data))), "max": max(data), "over_cap": sum(v > SHRED_CAP for v in data)}
    with ThreadPoolExecutor(4) as pool:
        return list(pool.map(run, [(m, k) for m in (50, 100) for k in SIGNER_BYTES]))


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--collect", action="store_true", help="fetch every block again")
    p.add_argument("--shreds", metavar="BINARY", help="count shreds with the built replay/shred-count tool")
    p.add_argument("--check", action="store_true", help="recompute the saved summary from the saved rows")
    a = p.parse_args()
    if a.collect: save(collect())
    old = json.loads(RESULT.read_text()) if RESULT.exists() else {}
    sample = load()
    result = {"collected_at": old.get("collected_at"), **summarize(sample), "shred_cap": SHRED_CAP, "shreds": old.get("shreds")}
    if a.collect or not result["collected_at"]: result["collected_at"] = datetime.now(timezone.utc).date().isoformat()
    if a.shreds: result["shreds"] = shreds(sample, a.shreds)
    if a.check:
        if result != old: raise SystemExit("the saved summary does not match the rows")
        print(f"verified {len(sample.raw):,} transactions in {sample.count:,} blocks" + ("" if a.shreds else ". Shred counts need --shreds")); return
    RESULT.write_text(json.dumps(result, indent=1) + "\n")
    print(f"saved {len(sample.raw):,} transactions in {sample.count:,} blocks, {len(sample.full)} nearly full")


if __name__ == "__main__": main()
