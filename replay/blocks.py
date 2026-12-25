#!/usr/bin/env python3
"""Measure which mainnet transactions fit SIMD-0759 V2 with post-quantum signers.

The sample is whole finalized blocks. The window is split into equal strata and
one slot is drawn from each with a fixed seed, so no protocol or time of day is
picked by hand. Every non-vote transaction in a sampled block is counted.

Each transaction is rebuilt as V2 message bytes: lookup table addresses move
into the message and compute budget instructions move into the config header.
Signatures are not recomputed, so slots are sized from the specification.
"""
import argparse, base64, collections, csv, gzip, hashlib, io, json, math, random, struct, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import requests

sys.path.insert(0, str(Path(__file__).parent))
from replay import COMPUTE_BUDGET_PUBKEY_BYTES as CB, b58decode, compute_txv2_metrics, decode_wire_transaction

RPC = "https://api.mainnet-beta.solana.com"
HERE = Path(__file__).parent
SEED = 20261223
VOTE = b58decode("Vote111111111111111111111111111111111111111")
CAPS = (4096, 8192, 12288, 16384)
MAX_ACCOUNTS, MAX_INSTRUCTIONS, MAX_SIGNATURES = 64, 64, 12
ED25519_SLOT = 65
SLOTS = {"ml_dsa_44": 1 + 1 + 1312 + 2420, "fn_dsa_512": 1 + 1 + 897 + 666}
SCENARIOS = {
    "payer": "Only the fee payer is post-quantum",
    "sponsored": "The fee payer keeps Ed25519 when other wallets sign, and those wallets are post-quantum",
    "funded": "Every signer that holds SOL",
    "wallets": "Every signer except keys for accounts created in the transaction",
    "all": "Every signer",
}
PROGRAMS = {
    "Jupiter v6": ["JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4"],
    "Kamino Lending": ["KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD"],
    "Raydium": ["675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8", "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK", "CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C"],
    "Squads v4": ["SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf"],
    "Orca Whirlpools": ["whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc"],
    "Meteora DLMM": ["LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo"],
    "Pump.fun": ["6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P", "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA"],
    "marginfi v2": ["MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA"],
    "Drift (Velocity)": ["vELoC1audYbSYVRXn1vPaV8Axoa9oU6BYmNGZZBDZ1P", "dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH"],
    "Token-2022": ["TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"],
    # The tip accounts getTipAccounts returns. A listed account does not prove the transaction landed in a bundle.
    "Jito tips": ["3AVi9Tg9Uo68tJfuvoKvqKNWKkC5wPdSSdeBnizKZ6jT", "ADuUkR4vqLUMWXxW9gh6D6L8pMSawimctcNZ5pGwDcEt", "ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49", "96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5", "DfXygSm4jCyNCybVYYK6DwvWqjKee8pbDmJGcLWNDXjh", "HFqU5x63VTqvQss8hp11i4wVV8bD44PvwucfZ2bU7gRe", "Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY", "DttWaMuVvTiduZRnguLF7jNxTgiMBZ1hyAumKUiL2KRL"],
}
IDS = {b58decode(a): name for name, addrs in PROGRAMS.items() for a in addrs}
FIELDS = ["block", "version", "bytes", "signers", "one_off_signers", "accounts", "instructions", "message_bytes", "succeeded", "payer", "programs", "index", "signature", "unfunded_signers", "invoked"]
OPTS = {"encoding": "base64", "maxSupportedTransactionVersion": 1, "transactionDetails": "full", "rewards": False, "commitment": "finalized"}


def write_rows(path, fields, rows):
    buffer = io.StringIO()
    w = csv.writer(buffer, lineterminator="\n")
    w.writerow(fields)
    w.writerows(rows)
    path.write_bytes(gzip.compress(buffer.getvalue().encode(), 9, mtime=0))


def finish(path, payload, *, check, collected, verified, saved=None):
    old = json.loads(path.read_text()) if path.exists() else {}
    result = {"collected_at": old.get("collected_at"), **payload}
    if collected or not result["collected_at"]:
        result["collected_at"] = datetime.now(timezone.utc).date().isoformat()
    if check:
        if result != old:
            raise SystemExit("the saved summary does not match the rows")
        print(verified)
        return
    path.write_text(json.dumps(result, indent=1) + "\n")
    print(saved or verified)


def rpc(method, params):
    for attempt in range(8):
        try:
            r = requests.post(RPC, json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params}, timeout=60)
            if r.status_code == 429:
                time.sleep(float(r.headers.get("Retry-After", 10)))
                continue
            r.raise_for_status()
            return r.json()
        except (requests.RequestException, ValueError):
            time.sleep(1.5 ** attempt)
    raise RuntimeError(f"{method} failed after retries")


def b58encode(value):
    n, out = int.from_bytes(value, "big"), ""
    while n: n, i = divmod(n, 58); out = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"[i] + out
    return "1" * (len(value) - len(value.lstrip(b"\0"))) + out


def rebuild_message(d, loaded):
    """Return V2 message bytes for a decoded legacy, v0 or v1 transaction."""
    keys, ixs, signers = list(d["static_keys"]), d["instructions"], d["num_required_signatures"]
    price = heap = None
    kept = []
    for ix in ixs:
        data = ix["data"]
        if keys[ix["program_id_index"]] == CB and data and data[0] in (1, 2, 3, 4):
            # SIMD-0385 ignores these instructions in V1, so they set nothing there.
            if d["version"] != 1 and data[0] == 1: heap = 32768
            if d["version"] != 1 and data[0] == 3: price = 0
        else:
            kept.append(ix)
    config = b""
    mask = 0b1100
    if d["version"] == 1:
        old = d["v1_config_mask"]
        mask |= old
        # Sizes only depend on which values are present.
        price, heap = (0 if old & 3 else None), (32768 if old & 16 else None)
    if price is not None: mask |= 0b11; config += struct.pack("<Q", price)
    config += struct.pack("<II", 0, 0)
    if heap is not None: mask |= 0b10000; config += struct.pack("<I", heap)
    ro_unsigned = d["num_readonly_unsigned"]
    drop = None
    if len(kept) < len(ixs) and CB in keys:
        i = keys.index(CB)
        if i >= signers and not any(ix["program_id_index"] == i or i in ix["account_indexes"] for ix in kept):
            drop = i
    writable, readonly = loaded
    total = len(keys)
    order = list(range(total - ro_unsigned)) + [total + i for i in range(len(writable))]
    order += list(range(total - ro_unsigned, total)) + [total + len(writable) + i for i in range(len(readonly))]
    order = [i for i in order if i != drop]
    every = keys + writable + readonly
    if len(order) > 255 or len(kept) > 255 or any(len(ix["account_indexes"]) > 255 for ix in kept):
        return None, len(order), len(kept)
    new = {old: i for i, old in enumerate(order)}
    out = bytes([130, signers, d["num_readonly_signed"], ro_unsigned - (drop is not None) + len(readonly)])
    out += struct.pack("<I", mask) + bytes(32) + bytes([len(kept), len(order)]) + b"".join(every[i] for i in order) + config
    out += b"".join(struct.pack("<BBH", new[ix["program_id_index"]], len(ix["account_indexes"]), len(ix["data"])) for ix in kept)
    out += b"".join(bytes(new[i] for i in ix["account_indexes"]) + ix["data"] for ix in kept)
    return out, len(order), len(kept)


def measure(block_index, tx_index, tx):
    raw, meta = base64.b64decode(tx["transaction"][0]), tx["meta"]
    d = decode_wire_transaction(raw, tx.get("version"))
    if any(d["static_keys"][ix["program_id_index"]] == VOTE for ix in d["instructions"]):
        return None
    la = meta.get("loadedAddresses") or {}
    loaded = [[b58decode(a) for a in la.get(k) or []] for k in ("writable", "readonly")]
    if sum(map(len, loaded)) != d["alt_resolved_accounts"]:
        raise ValueError("lookup table addresses do not match the message")
    message, accounts, count = rebuild_message(d, loaded)
    n = d["num_required_signatures"]
    model = compute_txv2_metrics(d)
    size = model["wire_a"] - SLOTS["ml_dsa_44"] - (n - 1) * ED25519_SLOT
    if message is not None and (len(message) != size or accounts != model["total_accounts_stripped"] or count != model["kept_instructions"]):
        raise ValueError(f"rebuilt message is {len(message)} B, size model says {size} B")
    # A signer that starts empty and ends funded is a new account signing for its own creation.
    one_off = sum(1 for i in range(1, n) if meta["preBalances"][i] == 0 and meta["postBalances"][i] > 0)
    # A signer with no lamports before or after may be a co-signing service or a throwaway key.
    unfunded = sum(1 for i in range(1, n) if meta["preBalances"][i] == 0 and meta["postBalances"][i] == 0)
    every = d["static_keys"] + loaded[0] + loaded[1]
    keys = set(d["static_keys"]) | set(loaded[0]) | set(loaded[1])
    names = sorted({IDS[k] for k in keys if k in IDS})
    payer = hashlib.sha256(d["static_keys"][0]).hexdigest()[:12]
    # Every transaction that breaks in any scenario carries its signature, so it can be looked up.
    breaks = size + n * SLOTS["ml_dsa_44"] > 8192
    signature = b58encode(raw[-64 * n :][:64] if d["version"] == 1 else raw[1:65]) if breaks else ""
    invoked = sorted({every[ix["program_id_index"]] for ix in d["instructions"]} - {CB}) if breaks else []
    return [block_index, d["version"], len(raw), n, one_off, accounts, count, size, int(meta["err"] is None), payer, "|".join(names), tx_index, signature, unfunded, "|".join(map(b58encode, invoked))]


def day_count(days):
    if not math.isfinite(days) or days <= 0:
        raise ValueError("days must be positive")
    return math.ceil(days)


def collect(blocks, days, previous=None):
    day_count(days)
    if blocks <= 0:
        raise ValueError("blocks must be positive")
    tip = rpc("getSlot", [{"commitment": "finalized"}])["result"]
    rate = [s["numSlots"] / s["samplePeriodSecs"] for s in rpc("getRecentPerformanceSamples", [60])["result"]]
    window = int(days * 86400 * sum(rate) / len(rate))
    if not previous and window < blocks:
        raise ValueError(f"window of {window} slots is too small for {blocks} blocks")
    rng, start = random.Random(SEED), tip - window
    edges = [start + window * i // blocks for i in range(blocks + 1)]
    draws = [(i, rng.randrange(edges[i], edges[i + 1]), edges[i + 1]) for i in range(blocks)]
    if previous:
        start, tip = previous["window"]
        draws = [(i, b["slot"], b["slot"] + 1) for i, b in enumerate(previous["blocks"])]
    def one(job):
        index, slot, end = job
        began = time.monotonic()
        while slot < end:  # a skipped slot moves to the next produced block
            body = rpc("getBlock", [slot, OPTS])
            if body.get("result"):
                b, rows, votes = body["result"], [], 0
                for position, tx in enumerate(b["transactions"]):
                    row = measure(index, position, tx)
                    if row is None: votes += 1
                    else: rows.append(row)
                time.sleep(max(0, 2.4 - (time.monotonic() - began)))  # stay under the public data limit
                return {"slot": slot, "blockhash": b["blockhash"], "time": b["blockTime"], "votes": votes, "transactions": len(rows)}, rows
            code = body.get("error", {}).get("code")
            if code not in (-32007, -32009):
                raise RuntimeError(f"getBlock {slot}: {body.get('error')}")
            slot += 1
        raise RuntimeError(f"stratum {index} has no block")

    meta, rows = [], []
    with ThreadPoolExecutor(3) as pool:
        for done, (m, r) in enumerate(pool.map(one, draws), 1):
            meta.append(m); rows += r
            if done % 20 == 0: print(f"{done}/{blocks} blocks, {len(rows):,} transactions", flush=True)
    return {"collected_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "rpc": RPC, "seed": SEED, "days": days, "window": [start, tip], "blocks": meta}, rows


def summarize(rows, blocks, days=7):
    days = day_count(days)
    n = len(rows)
    # Batches of similar transactions span neighbouring blocks, so whole days are resampled.
    # Seven days are few, which makes the interval indicative.
    block = np.array([int(r[0]) for r in rows]) * days // blocks
    blocks_present, blocks = len({r[0] for r in rows}), days
    signers, one_off, accounts, ixs, msg, unfunded = (np.array([int(r[i]) for r in rows]) for i in (3, 4, 5, 6, 7, 13))
    structural = (accounts > MAX_ACCOUNTS) | (ixs > MAX_INSTRUCTIONS) | (signers > MAX_SIGNATURES)
    payers = np.array([r[9] for r in rows])
    totals = np.bincount(block, minlength=blocks)
    rng = np.random.default_rng(SEED)
    weights = rng.multinomial(blocks, [1 / blocks] * blocks, size=2000)

    def share(mask):
        hits = np.bincount(block[mask], minlength=blocks)
        denominator = weights @ totals
        draws = 100 * (weights @ hits)[denominator > 0] / denominator[denominator > 0]
        lo, hi = np.percentile(draws, [2.5, 97.5])
        return {"count": int(mask.sum()), "pct": round(100 * mask.sum() / n, 3), "ci95": [round(float(lo), 3), round(float(hi), 3)]}

    out = {"transactions": n, "blocks_present": blocks_present, "fee_payers": len(set(payers)), "succeeded": sum(int(r[8]) for r in rows),
           "versions": dict(collections.Counter(str(r[1]) for r in rows)), "multi_signer": share(signers > 1), "multi_wallet": share(signers - one_off > 1),
           "structural_limit": share(structural), "schemes": {}}
    for scheme, slot in SLOTS.items():
        out["schemes"][scheme] = {}
        for scenario in SCENARIOS:
            pq = {"payer": np.ones(n, int), "sponsored": np.maximum(signers - one_off - 1, 1), "funded": signers - one_off - unfunded, "wallets": signers - one_off, "all": signers}[scenario]
            size = msg + pq * slot + (signers - pq) * ED25519_SLOT
            over = {str(c): share(size > c) for c in CAPS}
            fixed = (size > 8192) & (size <= 12288) & ~structural
            out["schemes"][scheme][scenario] = {
                "p50": int(np.percentile(size, 50)), "p95": int(np.percentile(size, 95)), "p99": int(np.percentile(size, 99)), "max": int(size.max()),
                "over": over, "fixed_by_12288": share(fixed), "over_8192_by_day": [round(100 * float(h) / t, 3) if t else None for h, t in zip(np.bincount(block[size > 8192], minlength=days), totals.tolist())],
                "fee_payers_over_8192": len(set(payers[size > 8192])),
                "largest_payer_share_over_8192": round(100 * max(collections.Counter(payers[size > 8192]).values()) / int((size > 8192).sum()), 1) if (size > 8192).any() else 0,
                "over_8192_by_pq_signers": {str(k): v for k, v in sorted(collections.Counter(pq[size > 8192].tolist()).items())},
            }
    return out


def largest_batch(rows, days, blocks):
    """Measure how far one repeated transaction shape drives the every-wallet results."""
    days = day_count(days)
    slot, over = SLOTS["ml_dsa_44"], []
    for r in rows:
        signers, one_off = int(r[3]), int(r[4])
        size = int(r[7]) + (signers - one_off) * slot + one_off * ED25519_SLOT
        if size > 8192: over.append(((r[3], r[5], r[6], r[14]), size, r[0]))
    shape = collections.Counter(o[0] for o in over).most_common(1)[0][0]
    same = [o for o in over if o[0] == shape]
    rest = [o[1] for o in over if o[0] != shape]
    remaining = len(rows) - len(same)
    without = {str(c): {"count": sum(x > c for x in rest), "pct": round(100 * sum(x > c for x in rest) / remaining, 3)} for c in CAPS[1:]}
    return {"signers": int(shape[0]), "accounts": int(shape[1]), "instructions": int(shape[2]), "programs": shape[3].split("|"), "count": len(same),
            "over_12288": sum(o[1] > 12288 for o in same), "min": min(o[1] for o in same), "max": max(o[1] for o in same),
            "blocks": len({o[2] for o in same}), "days": len({int(o[2]) * days // blocks for o in same}), "without": without}


def signer_limits(rows):
    """Count wire overflows with every signer using ML-DSA-44, inclusive caps."""
    sizes = collections.defaultdict(list)
    for row in rows:
        n = int(row[3])
        sizes[n].append(int(row[7]) + n * SLOTS["ml_dsa_44"])
    return [
        {"signers": n, "total": len(values),
         "over": {str(limit): sum(size > limit for size in values)
                  for limit in (8192, 12000, 12288, 16384)}}
        for n, values in sorted(sizes.items())
    ]


def examples(rows):
    """Pick a typical transaction that a 12 KiB limit would rescue and one it would not, with every wallet on ML-DSA-44."""
    rescued, over = [], []
    for r in rows:
        signers, one_off, accounts, ixs = (int(r[i]) for i in (3, 4, 5, 6))
        size = int(r[7]) + (signers - one_off) * SLOTS["ml_dsa_44"] + one_off * ED25519_SLOT
        # Skip rows the inspector would show differently: it sizes every signer and reports count limits first.
        if size <= 8192 or one_off or accounts > MAX_ACCOUNTS or ixs > MAX_INSTRUCTIONS or signers > MAX_SIGNATURES: continue
        (over if size > 12288 else rescued).append((size, r[12]))
    typical = lambda found: dict(zip(("bytes", "signature"), sorted(found)[len(found) // 2])) if found else None
    return {"rescued": typical(rescued), "over": typical(over)}


def report(sample, rows):
    blocks = len(sample["blocks"])
    days = day_count(sample["days"])
    if sum(b["transactions"] for b in sample["blocks"]) != len(rows): raise ValueError("block counts do not match the rows")
    groups = {"All non-vote transactions": rows, "Successful transactions": [r for r in rows if r[8] == "1"], "Multi-signer transactions": [r for r in rows if int(r[3]) > 1]}
    for name in PROGRAMS: groups[name] = [r for r in rows if name in r[10].split("|")]
    return {**sample, "programs": PROGRAMS, "scenarios": SCENARIOS, "slot_bytes": SLOTS, "signer_limits": signer_limits(rows), "largest_batch": largest_batch(rows, days, blocks), "groups": {k: {**summarize(v, blocks, days), "examples": examples(v)} for k, v in groups.items() if v}}


def save_examples():
    """Keep the raw bytes of every example, so the site can open them after RPC nodes drop the history."""
    groups = [*json.loads((HERE / "blocks.json").read_text())["groups"].values(), json.loads((HERE / "squads-v4.json").read_text())["summary"]]
    wanted = sorted({e["signature"] for g in groups for e in g["examples"].values() if e})
    # A legacy transaction and one with a new-account signer keep the site's tests honest.
    with gzip.open(HERE / "blocks.csv.gz", "rt", newline="") as f: rows = [r for r in csv.DictReader(f) if r["signature"]]
    wanted += [next(r["signature"] for r in reversed(rows) if test(r)) for test in (lambda r: r["version"] == "legacy", lambda r: int(r["one_off_signers"]) > 0)]
    out = {}
    for signature in dict.fromkeys(wanted):
        tx = rpc("getTransaction", [signature, {"encoding": "base64", "maxSupportedTransactionVersion": 1, "commitment": "finalized"}])["result"]
        row = measure(0, 0, tx)
        n = row[3]
        out[signature] = {"slot": tx["slot"], "transaction": tx["transaction"][0], "err": tx["meta"]["err"] is not None,
                          "preBalances": tx["meta"]["preBalances"][:n], "postBalances": tx["meta"]["postBalances"][:n],
                          "expected": dict(zip(("signers", "one_off_signers", "accounts", "instructions", "message_bytes"), row[3:8]))}
        time.sleep(0.4)
    (HERE.parent / "public/replay-examples.json").write_text(json.dumps(out, indent=1) + "\n")
    print(f"saved {len(out)} example transactions")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--blocks", type=int, default=240); p.add_argument("--days", type=float, default=7)
    p.add_argument("--check", action="store_true", help="recompute the summary from the saved rows")
    p.add_argument("--same-blocks", action="store_true", help="measure the saved blocks again instead of drawing new ones")
    p.add_argument("--examples", action="store_true", help="save the raw bytes of the example transactions")
    p.add_argument("--out", type=Path, default=HERE)
    a = p.parse_args()
    if not math.isfinite(a.days) or a.days <= 0: p.error("--days must be positive")
    if a.examples: save_examples(); return
    data, result = a.out / "blocks.csv.gz", a.out / "blocks.json"
    if a.check:
        saved = json.loads(result.read_text())
        with gzip.open(data, "rt", newline="") as f: rows = list(csv.reader(f))[1:]
        sample = {k: saved[k] for k in ("collected_at", "rpc", "seed", "days", "window", "blocks")}
        if json.loads(json.dumps(report(sample, rows))) != saved: raise SystemExit("saved summary does not match the rows")
        print(f"verified {len(rows):,} rows"); return
    previous = json.loads(result.read_text()) if a.same_blocks else None
    sample, rows = collect(len(previous["blocks"]) if previous else a.blocks, previous["days"] if previous else a.days, previous)
    out = report(sample, [[str(v) for v in r] for r in rows])
    write_rows(data, FIELDS, rows)
    result.write_text(json.dumps(out, indent=1) + "\n")
    print(f"saved {len(rows):,} transactions from {len(sample['blocks'])} blocks")


if __name__ == "__main__": main()
