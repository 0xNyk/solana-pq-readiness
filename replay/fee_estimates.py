#!/usr/bin/env python3
"""Ask Helius to price two transactions that differ only in size. Nothing is signed or sent.

Reads the key from HELIUS_API_KEY and saves the answers to fee-estimates.json without it.
"""
import base64, json, os, struct, sys, time
from datetime import datetime, timezone
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from replay import COMPUTE_BUDGET_PUBKEY_BYTES, b58decode

PAYER = "5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1"  # a public address, only used to fill the payer slot
BUSY = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA"
MEMO = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
OPTIONS = {"transactionEncoding": "base64", "includeAllPriorityFeeLevels": True}


def ask(key, method, params):
    try:
        body = requests.post("https://mainnet.helius-rpc.com/", params={"api-key": key}, timeout=30,
                             json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).json()
    except (requests.RequestException, ValueError) as error:
        raise SystemExit(f"{method} failed: {type(error).__name__}") from None  # the address holds the key
    if "result" not in body: raise SystemExit(f"{method} failed: {body.get('error', {}).get('message', 'no result')}")
    return body["result"]


def transaction(memo, blockhash):
    """An unsigned legacy transaction with a 200,000 unit limit and a memo of the given length."""
    compact = lambda n: bytes([n]) if n < 128 else bytes([n & 127 | 128, n >> 7])
    keys = [b58decode(PAYER), b58decode(BUSY), COMPUTE_BUDGET_PUBKEY_BYTES, b58decode(MEMO)]
    calls = [(2, b"", b"\2" + struct.pack("<I", 200_000)), (3, b"\0\1", b"a" * memo)]
    message = bytes([1, 0, 2, 4]) + b"".join(keys) + b58decode(blockhash) + bytes([len(calls)])
    message += b"".join(bytes([p]) + compact(len(a)) + a + compact(len(d)) + d for p, a, d in calls)
    return b"\1" + bytes(64) + message


def main():
    key = os.environ["HELIUS_API_KEY"].strip()
    blockhash = ask(key, "getLatestBlockhash", [{"commitment": "finalized"}])["value"]["blockhash"]
    wires = [transaction(memo, blockhash) for memo in (4, 900)]
    pairs = []
    for _ in range(5):
        pairs.append([ask(key, "getPriorityFeeEstimate", [{"transaction": base64.b64encode(w).decode(), "options": OPTIONS}])["priorityFeeLevels"] for w in wires])
        time.sleep(1)
    out = {"checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "method": "getPriorityFeeEstimate", "options": OPTIONS,
           "bytes": [len(w) for w in wires], "transactions": [base64.b64encode(w).decode() for w in wires],
           "equal_pairs": sum(small == large for small, large in pairs), "pairs": pairs}
    (HERE / "fee-estimates.json").write_text(json.dumps(out, indent=1) + "\n")
    print(f"{out['equal_pairs']} of {len(pairs)} pairs got the same estimate at {out['bytes']} bytes")


if __name__ == "__main__": main()
