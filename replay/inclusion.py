#!/usr/bin/env python3
"""Model which transactions get into a block when more are waiting than fit, before and after a post-quantum switch.

The pool is real transactions from the nearly full blocks in fees.csv.gz, mixed until they need more compute than one
block has. A simplified copy of the paced greedy scheduler in Agave v5.0.0-beta.0 then fills the block. It follows
rank order and releases compute, bytes and new account space evenly over the first 150 ms of a 200 ms slot, in steps
of 1 ms. It holds requested compute while a transaction runs, which takes one step, and stops at 20M units for one
writable account. A transaction that hits a block or account limit waits for the next slot. Each transaction carries
its own 56 bytes of entry overhead, where Agave shares that within a batch. The model leaves out threads, lock
conflicts, bundles, tips and later blocks.
"""
import argparse, base64, csv, gzip, heapq, io, json, sys, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import blocks as replay
import fees

DATA, RESULT = HERE / "inclusion.csv.gz", HERE / "inclusion.json"
FIELDS = ["slot", "index", "payer", "accounts"]
ACCOUNT_COST, ENTRY_OVERHEAD, STEPS, FILL, DRAWS, RESAMPLES, SEED = 20_000_000, 56, 200, 0.75, 12, 200, 20261225
SCHEME, DEMANDS, SHARES = "ML-DSA-44", (1.25, 1.5, 2, 3), (10, 50, 100)
WORLDS = ("old_rule", "new_rule", "less_compute", "less_compute_today")
# Every other assumption is tested at twice the demand.
VARIANTS = {"5 ms steps": {"steps": 40}, "budget released over the whole slot": {"fill": 1}, "all waiting at the start": {"waiting": True}, "100M block": {"block_cost": 100_000_000},
            "100M block with 10 MiB of data": {"block_cost": 100_000_000, "entry_bytes": 2 * fees.ENTRY_BYTES}}


def writable(tx):
    """The fee payer and every account a transaction locks for writing."""
    d = replay.decode_wire_transaction(base64.b64decode(tx["transaction"][0]), tx.get("version"))
    keys, signers = d["static_keys"], d["num_signatures"]
    own = [k for i, k in enumerate(keys) if i < signers - d["num_readonly_signed"] or signers <= i < len(keys) - d["num_readonly_unsigned"]]
    return keys[0], own + [replay.b58decode(a) for a in (tx["meta"].get("loadedAddresses") or {}).get("writable") or []]


def save(found):
    """Keep only accounts that could reach the limit if the whole pool ran. The others can never matter."""
    s = fees.load()
    total, payers, ids = {}, {}, {}
    rows = [(int(s.slot[i]), int(s.index[i]), int(s.requested_cost[i])) for i in np.flatnonzero(s.full)]
    for slot, index, cost in rows:
        for a in found[slot, index][1]: total[a] = total.get(a, 0) + cost
    buffer = io.StringIO()
    w = csv.writer(buffer, lineterminator="\n"); w.writerow(FIELDS)
    for slot, index, _ in rows:
        payer, accounts = found[slot, index]
        w.writerow([slot, index, payers.setdefault(payer, len(payers)), " ".join(str(ids.setdefault(a, len(ids))) for a in accounts if total[a] > ACCOUNT_COST)])
    DATA.write_bytes(gzip.compress(buffer.getvalue().encode(), 9, mtime=0))


def collect():
    s, found = fees.load(), {}
    for slot in np.unique(s.slot[s.full]).tolist():
        block = replay.rpc("getBlock", [slot, fees.OPTS]).get("result")
        if not block: raise RuntimeError(f"block {slot} is unavailable")
        found.update(((slot, i), writable(tx)) for i, tx in enumerate(block["transactions"]))
        time.sleep(1)
    return found


def fill_block(rank, arrive, requested, charged, sizes, allocated, accounts, block_cost=fees.BLOCK_COST, steps=STEPS, pace=FILL, entry_bytes=fees.ENTRY_BYTES):
    """Fill one block in rank order. Returns which transactions land, and the compute and bytes used."""
    due = np.maximum(1, np.ceil(arrive * steps)).astype(int)
    order, queue, taken, landed = np.argsort(due, kind="stable"), [], 0, np.zeros(len(rank), bool)
    used = sent = created = 0
    locked = {}
    for step in range(1, steps + 1):
        while taken < len(order) and due[order[taken]] <= step:
            i = order[taken]; taken += 1
            heapq.heappush(queue, (-rank[i], arrive[i], i))
        units, room, new = (limit * min(1, step / steps / pace) - spent for limit, spent in ((block_cost, used), (entry_bytes, sent), (fees.ALLOCATED, created)))
        held, waiting, running = 0, [], []
        while queue and units > 0 and room > ENTRY_OVERHEAD:
            item = heapq.heappop(queue); i = item[2]
            cost, size = requested[i], sizes[i] + ENTRY_OVERHEAD
            if size > room or allocated[i] > new:
                waiting.append(item); continue
            if used + held + cost > block_cost or any(locked.get(a, 0) + cost > ACCOUNT_COST for a in accounts[i]): continue
            for a in accounts[i]: locked[a] = locked.get(a, 0) + cost
            units -= cost; room -= size; new -= allocated[i]
            held += cost; sent += size; created += allocated[i]
            landed[i] = True; running.append(i)
        for i in running:  # a finished transaction gives back the compute it did not use
            used += charged[i]
            for a in accounts[i]: locked[a] -= requested[i] - charged[i]
        for item in waiting: heapq.heappush(queue, item)
    return landed, used, sent


class Pool:
    def __init__(self):
        s = fees.load(); own = np.flatnonzero(s.full)
        with gzip.open(DATA, "rt") as f: rows = list(csv.DictReader(f))
        if [(int(r["slot"]), int(r["index"])) for r in rows] != list(zip(s.slot[own].tolist(), s.index[own].tolist())): raise ValueError("the account rows do not match fees.csv.gz")
        self.payer = np.array([int(r["payer"]) for r in rows])
        self.accounts = [[int(a) for a in r["accounts"].split()] for r in rows]
        self.block = np.unique(s.block[own], return_inverse=True)[1]
        self.kind, self.reward, self.allocated = s.kind[own], s.reward[own], s.allocated[own]
        self.requested, self.charged, self.old, self.new = s.requested_cost[own], s.cost_units[own], s.bytes[own], s.sizes(SCHEME)[own]
        # Ask for 10% more compute than was used, and never for more than today.
        self.less = self.requested - s.compute_limit[own] + np.minimum(s.compute_limit[own], np.ceil(s.compute_used[own] * 1.1)).astype(int)

    def rank(self, pick, requested, sizes, sized, block_cost, entry_bytes=fees.ENTRY_BYTES):
        extra = self.allocated[pick] * block_cost // fees.ALLOCATED + sizes * block_cost // entry_bytes if sized else 0
        return self.reward[pick] * 10**6 // (requested + extra + 1)

    def trial(self, block, demand, draw, block_cost=fees.BLOCK_COST, steps=STEPS, fill=FILL, waiting=False, sample=None, entry_bytes=fees.ENTRY_BYTES):
        """Counts per share, world and kind: switched transactions, how many landed before, and after."""
        rng = np.random.default_rng([SEED, block, draw])
        sample = np.arange(self.block.max() + 1) if sample is None else np.array(sample)
        rest = [np.flatnonzero(self.block == b) for i, b in enumerate(sample) if i != block]
        pick = np.r_[np.flatnonzero(self.block == sample[block]), rng.permutation(np.concatenate(rest))]
        pick = pick[:np.searchsorted(np.cumsum(self.charged[pick]), demand * block_cost) + 1]
        arrive = np.zeros(len(pick)) if waiting else rng.random(len(pick))
        chance = 100 * rng.random(self.payer.max() + 1)[self.payer[pick]]
        requested, old, kind = self.requested[pick], self.old[pick], self.kind[pick]
        accounts = [self.accounts[i] for i in pick]
        run = lambda asked, sizes, sized: fill_block(self.rank(pick, asked, sizes, sized, block_cost, entry_bytes).tolist(), arrive, asked.tolist(), self.charged[pick].tolist(), sizes.tolist(), self.allocated[pick].tolist(), accounts, block_cost, steps, fill, entry_bytes)
        before = {sized: run(requested, old, sized)[0] for sized in (False, True)}
        out = np.zeros((len(SHARES), len(WORLDS), len(fees.KINDS), 3), int)
        for a, share in enumerate(SHARES):
            switched = chance < share
            for b, world in enumerate(WORLDS):
                sizes = old if world == "less_compute_today" else np.where(switched, self.new[pick], old)
                asked = np.where(switched, self.less[pick], requested) if world.startswith("less") else requested
                sized = world != "old_rule"
                landed = run(asked, sizes, sized)[0]
                for k in range(len(fees.KINDS)):
                    m = switched & (kind == k)
                    out[a, b, k] = m.sum(), before[sized][m].sum(), landed[m].sum()
        return out


def job(args):
    global POOL
    if "POOL" not in globals(): POOL = Pool()
    block, demand, draw, options = args
    return POOL.trial(block, demand, draw, **options)


def table(pool, blocks, demand, variant=None):
    """Percent of switched transactions that land before and after, by share switched, rule and kind."""
    jobs = [(b, demand, r, VARIANTS.get(variant, {})) for b in range(blocks) for r in range(DRAWS)]
    found = np.array(list(pool.map(job, jobs, chunksize=4))).reshape(blocks, DRAWS, len(SHARES), len(WORLDS), len(fees.KINDS), 3).sum(1)
    out = {}
    pct = lambda x: [round(100 * float(x[i]) / float(x[0]), 1) for i in (1, 2)]
    for a, share in enumerate(SHARES):
        out[str(share)] = {}
        for w, world in enumerate(WORLDS):
            c = found[:, a, w]
            out[str(share)][world] = {"all": pct(c.sum((0, 1))), **{k: pct(c[:, i].sum(0)) for i, k in enumerate(fees.KINDS)}}
    return out


def ranges(pool, blocks, demand=2):
    """95% range of each change in points, from redrawing the whole set of blocks."""
    sets = np.random.default_rng(SEED).integers(0, blocks, (RESAMPLES, blocks)).tolist()
    jobs = [(b, demand, r, {"sample": x}) for r, x in enumerate(sets) for b in range(blocks)]
    found = np.array(list(pool.map(job, jobs, chunksize=30))).reshape(RESAMPLES, blocks, len(SHARES), len(WORLDS), len(fees.KINDS), 3).sum((1, 4))
    pct = 100 * found[..., 1:] / found[..., :1]
    edge = lambda x: [round(float(v), 1) for v in np.percentile(x, [2.5, 97.5])]
    return {str(share): {**{w: edge(pct[:, a, b, 1] - pct[:, a, b, 0]) for b, w in enumerate(WORLDS)},
                         "switch_with_less_compute": edge(pct[:, a, 2, 1] - pct[:, a, 3, 1])} for a, share in enumerate(SHARES)}


def summarize(workers=8):
    blocks, s = int(Pool().block.max()) + 1, fees.load()
    pay = s.reward * 10**6 / (s.cost(s.bytes) + 1)
    with ProcessPoolExecutor(workers) as pool:
        results = {str(d): table(pool, blocks, d) for d in DEMANDS}
        spread = ranges(pool, blocks)
        variants = {v: {share: {w: x[w]["all"] for w in WORLDS} for share, x in table(pool, blocks, 2, v).items()} for v in VARIANTS}
    return {"scheme": SCHEME, "blocks": blocks, "transactions": int(s.full.sum()), "demands": list(DEMANDS), "shares": list(SHARES),
            "small_pay_times_median": round(float(np.median(pay[s.full & (s.kind == fees.KINDS.index("small"))]) / np.median(pay[s.full])), 1),
            "results": results, "ranges_at_2x": spread, "variants": variants}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--collect", action="store_true", help="fetch the accounts of the nearly full blocks again")
    p.add_argument("--check", action="store_true", help="repeat every trial and compare with the saved results")
    a = p.parse_args()
    if a.collect: save(collect())
    result = json.loads(json.dumps(summarize()))
    if a.check:
        if result != json.loads(RESULT.read_text()): raise SystemExit("the saved results do not match the model")
        print(f"verified {result['transactions']:,} transactions from {result['blocks']} blocks"); return
    RESULT.write_text(json.dumps(result, indent=1) + "\n")
    print(f"saved results from {result['blocks']} blocks")


if __name__ == "__main__": main()
