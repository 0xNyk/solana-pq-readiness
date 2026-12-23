#!/usr/bin/env python3
"""Sample one program's mainnet transactions at random across a week.

Random blocks hold too few transactions of rarely used programs. This lists every
signature that mentions the program in the window, draws a seeded random sample
and measures it exactly like blocks.py. Results are not comparable with network shares.
"""
import argparse, csv, gzip, io, json, random, time
from datetime import datetime, timezone
from pathlib import Path

import blocks


def listing(address, since):
    found, before = [], None
    while True:
        options = {"limit": 1000, "commitment": "finalized", **({"before": before} if before else {})}
        page = blocks.rpc("getSignaturesForAddress", [address, options])["result"]
        found += [x["signature"] for x in page if x["blockTime"] >= since]
        if len(page) < 1000 or page[-1]["blockTime"] < since: return found
        before = page[-1]["signature"]
        print(f"{len(found):,} signatures listed", flush=True)
        time.sleep(0.5)


def summary(rows):
    """Rows are independent draws here, so each one is its own resampling unit."""
    out = blocks.summarize(rows, len(rows), len(rows))
    for scenarios in out["schemes"].values():
        for scenario in scenarios.values(): del scenario["over_8192_by_day"]
    out["examples"] = blocks.examples(rows)
    return out


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("name", choices=blocks.PROGRAMS); p.add_argument("--count", type=int, default=400)
    p.add_argument("--days", type=float, default=7); p.add_argument("--check", action="store_true")
    a = p.parse_args()
    stem = blocks.HERE / a.name.lower().replace(" ", "-")
    data, result = stem.with_suffix(".csv.gz"), stem.with_suffix(".json")
    if a.check:
        saved = json.loads(result.read_text())
        with gzip.open(data, "rt", newline="") as f: rows = list(csv.reader(f))[1:]
        if json.loads(json.dumps(summary(rows))) != saved["summary"]: raise SystemExit("saved summary does not match the rows")
        print(f"verified {len(rows):,} rows"); return
    now = time.time()
    found = sorted(set(sum((listing(x, now - a.days * 86400) for x in blocks.PROGRAMS[a.name]), [])))
    chosen, rows = random.Random(blocks.SEED).sample(found, min(a.count, len(found))), []
    options = {"encoding": "base64", "maxSupportedTransactionVersion": 1, "commitment": "finalized"}
    for i, signature in enumerate(chosen):
        tx = blocks.rpc("getTransaction", [signature, options])["result"]
        row = blocks.measure(i, tx["slot"], tx)
        row[12] = signature
        rows.append([str(v) for v in row])
        if i % 50 == 49: print(f"{i + 1}/{len(chosen)}", flush=True)
        time.sleep(0.4)
    buffer = io.StringIO(); w = csv.writer(buffer, lineterminator="\n")
    w.writerow(["row", *blocks.FIELDS[1:11], "slot", *blocks.FIELDS[12:]]); w.writerows(rows)
    data.write_bytes(gzip.compress(buffer.getvalue().encode(), 9, mtime=0))
    out = {"collected_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "program": a.name, "days": a.days, "seed": blocks.SEED, "listed": len(found), "summary": summary(rows)}
    result.write_text(json.dumps(out, indent=1) + "\n")
    print(f"saved {len(rows)} of {len(found):,}")


if __name__ == "__main__": main()
