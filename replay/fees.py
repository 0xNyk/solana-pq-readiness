#!/usr/bin/env python3
"""Model what post-quantum transactions must pay to keep their rank when block space is priced by size.

Agave 5.0 ranks a transaction by what the leader earns divided by its cost, and counts wire bytes and new account data
as a share of the block (core/src/transaction_priority.rs at v5.0.0-beta.0). Older releases and the other clients
leave bytes out. Fees, requested compute and sizes are measured. The post-quantum sizes and ranks are modeled.
"""
import argparse, base64, csv, gzip, io, json, struct, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import blocks as replay
from capacity import DRAW_SEED, FULL, OPTS, SIGNER_BYTES

DATA, RESULT = HERE / "fees.csv.gz", HERE / "fees.json"
FIELDS = ["slot", "index", "random", "kind", "bytes", "message_bytes", "signers", "signatures", "priority_fee", "tip",
          "compute_limit", "compute_used", "requested_cost", "cost_units", "allocated"]
BLOCK_COST, ENTRY_BYTES, ALLOCATED = 50_000_000, 5 * 2**20, 50_000_000  # Agave 4.5.1 and later at 200 ms slots
LIMITS, POINTS = (50, 100), (50, 75, 90)
SIGNATURE_FEE, LEADER_SHARE = 5000, 2500  # half of the base fee is burned
SMALL_LIMIT, MAX_LOADED = 5000, 64 * 2**20
KINDS = ["sol", "small", "token", "swap", "other"]

b58 = replay.b58decode
SYSTEM, MEMO = bytes(32), b58("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr")
TOKEN = {b58("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"), b58("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"), b58("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL")}
TIPS = {b58(a) for a in replay.PROGRAMS["Jito tips"]}
TRADES = {"Jupiter v6", "Raydium", "Orca Whirlpools", "Meteora DLMM", "Pump.fun"}
# Agave gives these 3,000 units when no limit is set, and 200,000 to everything else.
PRECOMPILES = {b58(a) for a in ("Ed25519SigVerify111111111111111111111111111", "KeccakSecp256k11111111111111111111111111111")}
BUILTINS = PRECOMPILES | {SYSTEM, replay.CB, replay.VOTE, *map(b58, ("BPFLoaderUpgradeab1e11111111111111111111111", "BPFLoader2111111111111111111111111111111111", "BPFLoader1111111111111111111111111111111111", "LoaderV411111111111111111111111111111111111"))}
VERIFY_UNITS = {b58("Ed25519SigVerify111111111111111111111111111"): 2400, b58("KeccakSecp256k11111111111111111111111111111"): 6690, b58("Secp256r1SigVerify1111111111111111111111111"): 4800}


def budget(d, raw):
    """Requested compute units, loaded account bytes and the priority fee in lamports."""
    limit = loaded = None
    price = fee = 0
    if d["version"] == 1:
        at, mask = 42 + 32 * d["num_static_keys"], d["v1_config_mask"]
        if mask & 3 == 3: fee = struct.unpack_from("<Q", raw, at)[0]; at += 8
        if mask & 4: limit = struct.unpack_from("<I", raw, at)[0]; at += 4
        if mask & 8: loaded = struct.unpack_from("<I", raw, at)[0]
        limit, loaded = limit or 0, loaded or 0  # V1 has no defaults
    else:
        default = 0
        for ix in d["instructions"]:
            program, data = d["static_keys"][ix["program_id_index"]], ix["data"]
            default += 3000 if program in BUILTINS else 200_000
            if program != replay.CB or len(data) < 5: continue
            if data[0] == 2: limit = struct.unpack_from("<I", data, 1)[0]
            if data[0] == 3 and len(data) >= 9: price = struct.unpack_from("<Q", data, 1)[0]
            if data[0] == 4: loaded = struct.unpack_from("<I", data, 1)[0]
        limit, loaded = default if limit is None else limit, loaded or MAX_LOADED
        fee = -(-price * min(limit, 1_400_000) // 10**6)
    return min(limit, 1_400_000), min(loaded, MAX_LOADED), fee


def allocated(d):
    """Account bytes that top-level system instructions create, which Agave prices next to wire bytes."""
    total = 0
    for ix in d["instructions"]:
        data = ix["data"]
        if d["static_keys"][ix["program_id_index"]] != SYSTEM: continue
        # One instruction that Agave cannot read, or that asks for over 10 MiB, sets the whole count to zero.
        tag = struct.unpack_from("<I", data)[0] if len(data) >= 4 else 99
        if tag > 12: return 0
        if tag not in (0, 3, 8, 9): continue
        at = {0: 12, 8: 4}.get(tag)
        if at is None:
            if len(data) < 44: return 0
            at = 44 + struct.unpack_from("<Q", data, 36)[0] + (8 if tag == 3 else 0)
        if len(data) < at + (8 if tag == 8 else 40): return 0  # the space, then an owner for all but Allocate
        space = struct.unpack_from("<Q", data, at)[0]
        if space > 10 * 2**20: return 0
        total += space
    return min(total, 20 * 2**20)


def classify(d, names, limit):
    called = [(d["static_keys"][ix["program_id_index"]], ix["data"]) for ix in d["instructions"]]
    programs = {p for p, _ in called} - {replay.CB, MEMO}
    if programs == {SYSTEM} and all(data[:4] == b"\2\0\0\0" for p, data in called if p == SYSTEM): return "sol"
    if programs and programs <= TOKEN | {SYSTEM} and programs & TOKEN: return "token"
    if TRADES & set(names.split("|")): return "swap"
    return "small" if limit <= SMALL_LIMIT else "other"


def requested(d, raw):
    """Agave's cost for the compute and account data a transaction asks for, and the part that does not depend on them."""
    limit, loaded, fee = budget(d, raw)
    checks = [(VERIFY_UNITS[p], ix["data"][0]) for ix in d["instructions"] if (p := d["static_keys"][ix["program_id_index"]]) in VERIFY_UNITS and ix["data"]]
    signers = d["num_signatures"]
    locks = d["num_static_keys"] - d["num_readonly_signed"] - d["num_readonly_unsigned"] + d["alt_writable_count"]
    fixed = 720 * signers + sum(units * n for units, n in checks) + 300 * locks + d["total_ix_data_bytes"] // 4
    return {"cost": fixed + limit + 8 * -(-loaded // 2**15), "fixed": fixed, "limit": limit, "fee": fee, "signatures": signers + sum(n for _, n in checks)}


def measure(slot, index, tx, random_block):
    base = replay.measure(0, index, tx)
    if base is None: return None
    raw, meta = base64.b64decode(tx["transaction"][0]), tx["meta"]
    d = replay.decode_wire_transaction(raw, tx.get("version"))
    r, used = requested(d, raw), meta["computeUnitsConsumed"]
    if meta["fee"] != SIGNATURE_FEE * r["signatures"] + r["fee"]: raise ValueError(f"{slot}/{index}: the fee does not add up")
    # What remains of the cost the chain charged must be whole 32 KiB pages of loaded accounts at 8 units each.
    pages = meta["costUnits"] - used - r["fixed"]
    if pages < 0 or pages % 8: raise ValueError(f"{slot}/{index}: the cost does not add up")
    tables = meta.get("loadedAddresses") or {}
    keys = d["static_keys"] + [b58(a) for k in ("writable", "readonly") for a in tables.get(k) or []]
    tip = sum(max(0, after - before) for k, before, after in zip(keys, meta["preBalances"], meta["postBalances"]) if k in TIPS)
    return [slot, index, int(random_block), KINDS.index(classify(d, base[10], r["limit"])), base[2], base[7], d["num_signatures"], r["signatures"], r["fee"], tip,
            r["limit"], used, r["cost"], meta["costUnits"], allocated(d)]


def collect():
    """Fetch the saved blocks again. The first run takes the 240 blocks in blocks.json and every other nearly full block."""
    if DATA.exists():
        table = load().table
        slots = dict(zip(table[:, 0].tolist(), table[:, 2].tolist()))
    else:
        import capacity
        sample = capacity.load()
        slots = {int(s): 0 for s in sample.slots[sample.full]}
        slots.update((b["slot"], 1) for b in json.loads((HERE / "blocks.json").read_text())["blocks"])

    def one(slot):
        began = time.monotonic()
        for attempt in range(4):
            block = replay.rpc("getBlock", [slot, OPTS]).get("result")
            if block: break
            time.sleep(3 * (attempt + 1))
        else: raise RuntimeError(f"block {slot} is unavailable")
        rows = [measure(slot, i, tx, slots[slot]) for i, tx in enumerate(block["transactions"])]
        time.sleep(max(0, 2.4 - (time.monotonic() - began)))  # stay under the public data limit
        return [r for r in rows if r]

    with ThreadPoolExecutor(3) as pool:
        return [r for rows in pool.map(one, sorted(slots)) for r in rows]


def save(rows):
    buffer = io.StringIO()
    w = csv.writer(buffer, lineterminator="\n"); w.writerow(FIELDS); w.writerows(rows)
    DATA.write_bytes(gzip.compress(buffer.getvalue().encode(), 9, mtime=0))


class Sample:
    def __init__(self, table):
        self.table = table
        for name, column in zip(FIELDS, table.T): setattr(self, name, column)
        self.slots, self.block = np.unique(self.slot, return_inverse=True)
        self.full = (np.bincount(self.block, self.cost_units) >= FULL * BLOCK_COST)[self.block]
        self.random = self.random == 1
        self.reward = self.priority_fee + LEADER_SHARE * self.signatures

    def sizes(self, scheme): return self.message_bytes + self.signers * SIGNER_BYTES[scheme]

    def cost(self, sizes, block_cost=BLOCK_COST, entry_bytes=ENTRY_BYTES):
        """The divisor of Agave 5.0's priority."""
        return self.requested_cost + self.allocated * block_cost // ALLOCATED + sizes * block_cost // entry_bytes

    def drop(self, sizes):
        """Points of rank one transaction loses in its own block if it alone switches and pays the same."""
        now, new = self.reward / (self.cost(self.bytes) + 1), self.reward / (self.cost(sizes) + 1)
        out = np.zeros(len(now))
        for block in np.unique(self.block[self.full]):
            own = np.flatnonzero(self.block == block); order = np.sort(now[own])
            out[own] = 100 * (np.searchsorted(order, now[own]) - np.searchsorted(order, new[own])) / len(own)
        return out


def load():
    with gzip.open(DATA, "rt") as f:
        if f.readline().strip().split(",") != FIELDS: raise ValueError("unexpected columns")
        return Sample(np.loadtxt(f, delimiter=",", dtype=np.int64))


def summarize(s):
    at = lambda values, digits=2: [round(float(v), digits) for v in np.percentile(values, POINTS)]
    pct = lambda mask: round(100 * float(np.mean(mask)), 1)
    groups = {"all": np.ones(len(s.slot), bool), **{k: s.kind == i for i, k in enumerate(KINDS)}}
    out = {"blocks": len(np.unique(s.slot[s.random])), "transactions": int(s.random.sum()),
           "full_blocks": len(np.unique(s.slot[s.full])), "full_transactions": int(s.full.sum()),
           "limits": list(LIMITS), "points": list(POINTS), "entry_bytes": ENTRY_BYTES, "small_limit": SMALL_LIMIT,
           "no_priority_fee_pct": pct(s.priority_fee[s.random] == 0),
           "compute_used_pct": round(100 * float(np.median(s.compute_used[s.random] / np.maximum(s.compute_limit[s.random], 1))), 1),
           "kinds": {k: {"share_pct": pct(m[s.random]), "compute_limit_p50": int(np.median(s.compute_limit[m & s.random]))} for k, m in groups.items()},
           "schemes": {}}
    # How well today's order inside nearly full blocks follows fee per cost, without tipped transactions.
    order = lambda v: np.argsort(np.argsort(v, kind="stable"), kind="stable")
    old, follow = s.reward / (s.requested_cost + 1), []
    for block in np.unique(s.block[s.full]):
        own = np.flatnonzero((s.block == block) & (s.tip == 0))
        follow.append(np.corrcoef(order(-old[own]), order(s.index[own]))[0, 1])
    out["order_correlation_p50"] = round(float(np.median(follow)), 2)
    for scheme in SIGNER_BYTES:
        sizes, entry = s.sizes(scheme), {}
        drop = s.drop(sizes)
        for limit in LIMITS:
            now, new = (s.cost(v, limit * 10**6) + 1 for v in (s.bytes, sizes))
            times = new / now
            extra = s.reward * (times - 1)
            entry[str(limit)] = {k: {"times": at(times[m & s.random]), "extra": at(extra[m & s.random], 0)} for k, m in groups.items()}
            for k in groups: entry[str(limit)][k]["extra"] = [int(v) for v in entry[str(limit)][k]["extra"]]
            entry[str(limit)]["all"]["times_full_blocks"] = at(times[s.full])
            paid = SIGNATURE_FEE * s.signatures + s.priority_fee
            entry[str(limit)]["all"]["user_fee_times"] = at(((paid + extra) / paid)[s.random])
        entry["rank_drop"] = {k: at(drop[m & s.full], 1) for k, m in groups.items()}
        # The same switch with compute requests cut to 10% above use.
        tight = np.minimum(s.compute_limit, np.ceil(s.compute_used * 1.1))
        entry["no_worse_with_tight_compute_pct"] = pct((s.cost(sizes) - s.compute_limit + tight <= s.cost(s.bytes))[s.random])
        entry["times_10_mib"] = at(((s.cost(sizes, entry_bytes=2 * ENTRY_BYTES) + 1) / (s.cost(s.bytes, entry_bytes=2 * ENTRY_BYTES) + 1))[s.random])
        out["schemes"][scheme] = entry
    # Resampled whole blocks, since transactions in one block are alike.
    rng, times = np.random.default_rng(DRAW_SEED), (s.cost(s.sizes("ML-DSA-44")) + 1) / (s.cost(s.bytes) + 1)
    blocks = [times[s.slot == slot] for slot in np.unique(s.slot[s.random])]
    draws = [np.median(np.concatenate([blocks[i] for i in rng.integers(0, len(blocks), len(blocks))])) for _ in range(400)]
    out["times_p50_range"] = [round(float(v), 2) for v in np.percentile(draws, [2.5, 97.5])]
    return out


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--collect", action="store_true", help="fetch every block again")
    p.add_argument("--check", action="store_true", help="recompute the saved summary from the saved rows")
    a = p.parse_args()
    if a.collect: save(collect())
    old = json.loads(RESULT.read_text()) if RESULT.exists() else {}
    sample = load()
    result = {"collected_at": old.get("collected_at"), **summarize(sample)}
    if a.collect or not result["collected_at"]: result["collected_at"] = datetime.now(timezone.utc).date().isoformat()
    if a.check:
        if result != old: raise SystemExit("the saved summary does not match the rows")
        print(f"verified {len(sample.slot):,} transactions in {len(sample.slots):,} blocks"); return
    RESULT.write_text(json.dumps(result, indent=1) + "\n")
    print(f"saved {len(sample.slot):,} transactions in {len(sample.slots):,} blocks")


if __name__ == "__main__": main()
