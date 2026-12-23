#!/usr/bin/env python3
"""
Mainnet DeFi Replay Under Solana Edgenet 5.0.0-alpha.2 TxV2 + ML-DSA-44.

Samples 1,000 real, distinct, confirmed Solana mainnet transactions (200 each)
across 5 top DeFi/multisig protocols:
  1. Jupiter v6
  2. Kamino Lending
  3. Drift v2
  4. Raydium AMM / CLMM
  5. Squads v4

Decodes raw legacy, v0 and v1 transactions and models their wire sizes under
the Edgenet 5.0.0-alpha.2 TxV2 assumptions. No transactions are submitted.
"""

import argparse
import base64
import csv
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import struct
import time
from threading import Lock
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import requests

# ---------------------------------------------------------------------------
# Protocol targets (200 distinct confirmed mainnet txs per protocol = 1,000)
# ---------------------------------------------------------------------------
PROTOCOLS = [
    {
        "key": "jupiter_v6",
        "name": "Jupiter v6",
        "addresses": ["JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4"],
        "target": 200,
    },
    {
        "key": "kamino_lending",
        "name": "Kamino Lending",
        "addresses": ["KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD"],
        "target": 200,
    },
    {
        "key": "drift_v2",
        "name": "Drift v2",
        "addresses": ["dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH"],
        "target": 200,
    },
    {
        "key": "raydium",
        "name": "Raydium AMM/CLMM",
        "addresses": [
            "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8",
            "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK",
        ],
        "target": 200,
    },
    {
        "key": "squads_v4",
        "name": "Squads v4",
        "addresses": ["SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf"],
        "target": 200,
    },
]

RPC_URLS = [
    "https://solana-rpc.publicnode.com",
    "https://api.mainnet-beta.solana.com",
]

# ---------------------------------------------------------------------------
# Exact Edgenet 5.0.0-alpha.2 TxV2 wire constants (verified against live txs)
# ---------------------------------------------------------------------------
TXV2_FIXED_HEADER_BYTES = 42  # 1B version + 3B header + 4B configMask + 32B blockhash + 1B numIx + 1B numStaticAccounts
TXV2_IX_HEADER_BYTES = 4      # 1B programIdx + 1B numAccounts + 2B u16 dataLen
ED25519_TYPED_SIG_BYTES = 65  # [0x00 || 64B sig]
MLDSA44_TYPED_SIG_BYTES = 3734  # [0x01 || 1B bump || 1,312B pk || 2,420B sig]
TXV2_MAX_STATIC_ACCOUNTS = 64
TXV2_MAX_INSTRUCTIONS = 64

CAPS = [1232, 4096, 8192, 12288, 16384]

# Base58 codec (pure Python)
B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
B58_MAP = {c: i for i, c in enumerate(B58_ALPHABET)}


def b58decode(s: str) -> bytes:
    n = 0
    for c in s:
        n = n * 58 + B58_MAP[c]
    raw = n.to_bytes((n.bit_length() + 7) // 8, "big") if n > 0 else b""
    pad = len(s) - len(s.lstrip("1"))
    return (b"\x00" * pad) + raw


COMPUTE_BUDGET_PUBKEY_BYTES = b58decode("ComputeBudget111111111111111111111111111111")
assert len(COMPUTE_BUDGET_PUBKEY_BYTES) == 32


# ---------------------------------------------------------------------------
# Exact Solana Legacy / v0 / v1 wire decoder
# ---------------------------------------------------------------------------
def read_compact_u16(buf: bytes, offset: int) -> Tuple[int, int]:
    val = 0
    shift = 0
    while True:
        b = buf[offset]
        offset += 1
        val |= (b & 0x7F) << shift
        if (b & 0x80) == 0:
            return val, offset
        shift += 7
        if shift > 21:
            raise ValueError("Invalid compact-u16")


def decode_wire_transaction(raw: bytes, rpc_version: Any = None) -> Dict[str, Any]:
    """Decode raw Solana legacy, v0, or v1 wire transaction bytes to the exact byte."""
    n = len(raw)

    # Check if v1 message-first envelope (first byte 0x81 or rpc_version == 1)
    if rpc_version == 1 or (n >= 42 and raw[0] == 0x81):
        off = 0
        ver_byte = raw[off]
        assert ver_byte == 0x81, f"Expected 0x81 for v1, got {ver_byte:#x}"
        off += 1
        num_req_sigs = raw[off]
        num_ro_signed = raw[off + 1]
        num_ro_unsigned = raw[off + 2]
        off += 3
        config_mask = struct.unpack_from("<I", raw, off)[0]
        off += 4
        # 32B lifetimeToken (recentBlockhash)
        off += 32
        num_ixs = raw[off]
        num_static_keys = raw[off + 1]
        off += 2

        static_keys = [raw[off + i * 32 : off + (i + 1) * 32] for i in range(num_static_keys)]
        off += num_static_keys * 32

        # Config values
        cfg_start = off
        if (config_mask & 3) == 3:
            off += 8  # priorityFeeLamports u64
        if (config_mask & 4) != 0:
            off += 4  # computeUnitLimit u32
        if (config_mask & 8) != 0:
            off += 4  # loadedAccountsDataSizeLimit u32
        if (config_mask & 16) != 0:
            off += 4  # heapSize u32
        existing_config_bytes = off - cfg_start

        # Instruction headers (4B each: prog_idx u8, num_accts u8, data_len u16 LE)
        ix_headers = []
        for _ in range(num_ixs):
            prog_idx = raw[off]
            num_accts = raw[off + 1]
            data_len = struct.unpack_from("<H", raw, off + 2)[0]
            off += 4
            ix_headers.append((prog_idx, num_accts, data_len))

        # Instruction payloads
        instructions = []
        total_ix_data_bytes = 0
        for prog_idx, num_accts, data_len in ix_headers:
            acct_idxs = list(raw[off : off + num_accts])
            off += num_accts
            data = raw[off : off + data_len]
            off += data_len
            total_ix_data_bytes += data_len
            instructions.append(
                {
                    "program_id_index": prog_idx,
                    "account_indexes": acct_idxs,
                    "data": data,
                }
            )

        # Appended signatures (num_req_sigs * 64B Ed25519)
        off += num_req_sigs * 64
        if off != n:
            raise ValueError(f"v1 wire decode length mismatch: parsed {off} != total {n}")

        return {
            "original_wire_bytes": n,
            "version": 1,
            "num_signatures": num_req_sigs,
            "num_required_signatures": num_req_sigs,
            "num_readonly_signed": num_ro_signed,
            "num_readonly_unsigned": num_ro_unsigned,
            "static_keys": static_keys,
            "num_static_keys": num_static_keys,
            "instructions": instructions,
            "num_instructions": num_ixs,
            "total_ix_data_bytes": total_ix_data_bytes,
            "alt_count": 0,
            "alt_writable_count": 0,
            "alt_readonly_count": 0,
            "alt_resolved_accounts": 0,
            "alt_section_bytes": 0,
            "v1_config_bytes": existing_config_bytes,
            "v1_config_mask": config_mask,
        }

    # Legacy or v0 (signatures-first)
    off = 0
    num_sigs, off = read_compact_u16(raw, off)
    off += num_sigs * 64

    first_byte = raw[off]
    if first_byte & 0x80:
        tx_version = first_byte & 0x7F
        off += 1
    else:
        tx_version = "legacy"

    num_req_sigs = raw[off]
    num_ro_signed = raw[off + 1]
    num_ro_unsigned = raw[off + 2]
    off += 3

    num_static_keys, off = read_compact_u16(raw, off)
    static_keys = []
    for _ in range(num_static_keys):
        static_keys.append(raw[off : off + 32])
        off += 32

    # Recent blockhash (32 bytes)
    off += 32

    # Compiled instructions
    num_ixs, off = read_compact_u16(raw, off)
    instructions = []
    total_ix_data_bytes = 0
    for _ in range(num_ixs):
        prog_idx = raw[off]
        off += 1
        num_accts, off = read_compact_u16(raw, off)
        acct_idxs = list(raw[off : off + num_accts])
        off += num_accts
        data_len, off = read_compact_u16(raw, off)
        data = raw[off : off + data_len]
        off += data_len
        total_ix_data_bytes += data_len
        instructions.append(
            {
                "program_id_index": prog_idx,
                "account_indexes": acct_idxs,
                "data": data,
            }
        )

    # Address Table Lookups (v0 only)
    alt_count = 0
    alt_writable_count = 0
    alt_readonly_count = 0
    alt_section_bytes = 0
    if tx_version == 0:
        alt_start = off
        alt_count, off = read_compact_u16(raw, off)
        for _ in range(alt_count):
            off += 32  # table pubkey
            nw, off = read_compact_u16(raw, off)
            off += nw
            nr, off = read_compact_u16(raw, off)
            off += nr
            alt_writable_count += nw
            alt_readonly_count += nr
        alt_section_bytes = off - alt_start

    if off != n:
        raise ValueError(f"legacy/v0 wire decode length mismatch: parsed {off} != total {n}")

    return {
        "original_wire_bytes": n,
        "version": tx_version,
        "num_signatures": num_sigs,
        "num_required_signatures": num_req_sigs,
        "num_readonly_signed": num_ro_signed,
        "num_readonly_unsigned": num_ro_unsigned,
        "static_keys": static_keys,
        "num_static_keys": num_static_keys,
        "instructions": instructions,
        "num_instructions": num_ixs,
        "total_ix_data_bytes": total_ix_data_bytes,
        "alt_count": alt_count,
        "alt_writable_count": alt_writable_count,
        "alt_readonly_count": alt_readonly_count,
        "alt_resolved_accounts": alt_writable_count + alt_readonly_count,
        "alt_section_bytes": alt_section_bytes,
        "v1_config_bytes": None,
        "v1_config_mask": None,
    }


def compute_txv2_metrics(decoded: Dict[str, Any]) -> Dict[str, Any]:
    """
    Compute exact Edgenet 5.0.0-alpha.2 TxV2 + ML-DSA-44 wire bytes for:
      - Scenario A: 1 ML-DSA-44 fee payer + ALTs stripped (native TxV2 CB config)
      - Scenario A (no CB strip): same, keeping legacy ComputeBudget instructions
      - Scenario B: All required signers ML-DSA-44 + ALTs stripped
      - Scenario C: 1 ML-DSA-44 fee payer + Hypothetical TxV2 ALTs kept
    """
    static_keys: List[bytes] = decoded["static_keys"]
    ixs = decoded["instructions"]
    num_signers = decoded["num_required_signatures"]
    alt_resolved = decoded["alt_resolved_accounts"]
    alt_section_bytes = decoded["alt_section_bytes"]

    # Identify ComputeBudget program index (if present in static keys)
    cb_idx: Optional[int] = None
    for idx, k in enumerate(static_keys):
        if k == COMPUTE_BUDGET_PUBKEY_BYTES:
            cb_idx = idx
            break

    has_priority_fee = False
    has_heap_frame = False
    cb_ix_indices = set()

    if cb_idx is not None:
        for i, ix in enumerate(ixs):
            if ix["program_id_index"] == cb_idx and len(ix["data"]) >= 1:
                disc = ix["data"][0]
                if disc in (1, 2, 3, 4):
                    cb_ix_indices.add(i)
                    if disc == 3:
                        has_priority_fee = True
                    elif disc == 1:
                        has_heap_frame = True

    if decoded["version"] == 1 and decoded["v1_config_bytes"] is not None:
        # TxV1 already carries its exact config_values in the header
        config_bytes = decoded["v1_config_bytes"]
        # Ensure at least mandatory 8B (computeUnitLimit + loadedAccountsDataSizeLimit)
        mask = decoded["v1_config_mask"] or 0
        if (mask & 4) == 0:
            config_bytes += 4
        if (mask & 8) == 0:
            config_bytes += 4
    else:
        # Mandatory TxV2 config: computeUnitLimit (4B) + loadedAccountsDataSizeLimit (4B) = 8B
        config_bytes = 8 + (8 if has_priority_fee else 0) + (4 if has_heap_frame else 0)

    # Native TxV2 (ComputeBudget instructions replaced by TxV2 header config)
    kept_ixs = [ix for i, ix in enumerate(ixs) if i not in cb_ix_indices]
    drop_cb_key = False
    if cb_idx is not None and len(cb_ix_indices) > 0 and cb_idx >= num_signers:
        still_used = any(
            ix["program_id_index"] == cb_idx or cb_idx in ix["account_indexes"]
            for ix in kept_ixs
        )
        if not still_used:
            drop_cb_key = True

    static_accounts_native = decoded["num_static_keys"] - (1 if drop_cb_key else 0)
    total_accounts_stripped_native = static_accounts_native + alt_resolved
    ix_bytes_native = sum(
        TXV2_IX_HEADER_BYTES + len(ix["account_indexes"]) + len(ix["data"])
        for ix in kept_ixs
    )

    # Naive port (no ComputeBudget stripping; still sets mandatory 8B TxV2 config)
    static_accounts_nocb = decoded["num_static_keys"]
    total_accounts_stripped_nocb = static_accounts_nocb + alt_resolved
    ix_bytes_nocb = sum(
        TXV2_IX_HEADER_BYTES + len(ix["account_indexes"]) + len(ix["data"])
        for ix in ixs
    )
    config_bytes_nocb = decoded["v1_config_bytes"] if (decoded["version"] == 1 and decoded["v1_config_bytes"] is not None) else 8

    # Signature byte totals
    sigs_1_mldsa = MLDSA44_TYPED_SIG_BYTES + max(0, num_signers - 1) * ED25519_TYPED_SIG_BYTES
    sigs_all_mldsa = num_signers * MLDSA44_TYPED_SIG_BYTES

    # Scenario A: Edgenet TxV2 Today (1 ML-DSA-44 fee payer + ALTs stripped)
    wire_a = (
        TXV2_FIXED_HEADER_BYTES
        + 32 * total_accounts_stripped_native
        + config_bytes
        + ix_bytes_native
        + sigs_1_mldsa
    )
    wire_a_no_cb_strip = (
        TXV2_FIXED_HEADER_BYTES
        + 32 * total_accounts_stripped_nocb
        + config_bytes_nocb
        + ix_bytes_nocb
        + sigs_1_mldsa
    )

    # Scenario B: All-Signers ML-DSA-44 + ALTs stripped
    wire_b = (
        TXV2_FIXED_HEADER_BYTES
        + 32 * total_accounts_stripped_native
        + config_bytes
        + ix_bytes_native
        + sigs_all_mldsa
    )
    wire_b_no_cb_strip = (
        TXV2_FIXED_HEADER_BYTES
        + 32 * total_accounts_stripped_nocb
        + config_bytes_nocb
        + ix_bytes_nocb
        + sigs_all_mldsa
    )

    # Scenario C: 1 ML-DSA-44 fee payer + Hypothetical TxV2 ALTs kept
    wire_c = (
        TXV2_FIXED_HEADER_BYTES
        + 32 * static_accounts_native
        + config_bytes
        + ix_bytes_native
        + alt_section_bytes
        + sigs_1_mldsa
    )
    wire_c_no_cb_strip = (
        TXV2_FIXED_HEADER_BYTES
        + 32 * static_accounts_nocb
        + config_bytes_nocb
        + ix_bytes_nocb
        + alt_section_bytes
        + sigs_1_mldsa
    )

    alt_expansion_bytes = (32 * alt_resolved) - alt_section_bytes

    return {
        "cb_ixs_stripped": len(cb_ix_indices),
        "cb_key_stripped": drop_cb_key,
        "config_bytes": config_bytes,
        "total_accounts_stripped": total_accounts_stripped_native,
        "total_accounts_nocb": total_accounts_stripped_nocb,
        "kept_instructions": len(kept_ixs),
        "exceeds_64_accounts": total_accounts_stripped_native > TXV2_MAX_STATIC_ACCOUNTS,
        "exceeds_64_instructions": len(kept_ixs) > TXV2_MAX_INSTRUCTIONS,
        "alt_expansion_bytes": alt_expansion_bytes,
        "wire_a": wire_a,
        "wire_a_no_cb_strip": wire_a_no_cb_strip,
        "wire_b": wire_b,
        "wire_b_no_cb_strip": wire_b_no_cb_strip,
        "wire_c": wire_c,
        "wire_c_no_cb_strip": wire_c_no_cb_strip,
    }


def self_test_txv2_formula() -> None:
    base_msg = TXV2_FIXED_HEADER_BYTES + 32 * 3 + 8 + (TXV2_IX_HEADER_BYTES + 2 + 12)
    assert base_msg + ED25519_TYPED_SIG_BYTES == 229
    assert base_msg + MLDSA44_TYPED_SIG_BYTES == 3898
    dual_msg = TXV2_FIXED_HEADER_BYTES + 32 * 4 + 8 + 2 * (TXV2_IX_HEADER_BYTES + 2 + 12)
    assert dual_msg + 2 * MLDSA44_TYPED_SIG_BYTES == 7682
    print("[self-test] TxV2 size model matches the three reference sizes (229B, 3898B, 7682B).", flush=True)


# ---------------------------------------------------------------------------
# RPC Client with retry, backoff, and failover
# ---------------------------------------------------------------------------
SESSION = requests.Session()
SESSION.headers.update({"Content-Type": "application/json"})


_archive_lock = Lock()
_next_archive_request = 0.0


def rpc_request(url: str, payload: dict) -> requests.Response:
    """Pace the shared fallback across workers, including RPC retry windows."""
    global _next_archive_request
    if url != RPC_URLS[1]:
        return SESSION.post(url, json=payload, timeout=15)
    with _archive_lock:
        time.sleep(max(0, _next_archive_request - time.monotonic()))
        response = SESSION.post(url, json=payload, timeout=15)
        delay = 0.5
        if response.status_code == 429:
            delay = max(delay, float(response.headers.get("Retry-After", "10")))
        _next_archive_request = time.monotonic() + delay
        return response


def rpc_call(method: str, params: list, *, archive: bool = False) -> Any:
    payload = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}
    last_err = None
    for attempt in range(5):
        url = RPC_URLS[1] if archive or attempt >= 3 else RPC_URLS[0]
        try:
            response = rpc_request(url, payload)
            response.raise_for_status()
            body = response.json()
            if "result" in body:
                return body["result"]
            last_err = body.get("error", {}).get("code", "missing result")
        except (requests.RequestException, ValueError) as exc:
            last_err = type(exc).__name__
        time.sleep(0.5 * (1.6 ** attempt))
    raise RuntimeError(f"RPC {method} failed after retries: {last_err}")


def fetch_signatures(address: str, limit: int = 350, before: Optional[str] = None, prefer_archive: bool = False) -> List[Dict[str, Any]]:
    params_obj: Dict[str, Any] = {"limit": limit, "commitment": "confirmed"}
    if before:
        params_obj["before"] = before
    return rpc_call("getSignaturesForAddress", [address, params_obj], archive=prefer_archive) or []


def fetch_transaction(sig: str, try_archive_fallback: bool = False) -> Optional[Dict[str, Any]]:
    params = [sig, {"encoding": "base64", "maxSupportedTransactionVersion": 1, "commitment": "confirmed"}]
    res = rpc_call("getTransaction", params)
    if res is None and try_archive_fallback:
        return rpc_call("getTransaction", params, archive=True)
    return res


def collect_protocol_txs(proto: Dict[str, Any], seen_sigs: set) -> List[Dict[str, Any]]:
    target = proto["target"]
    addresses = proto["addresses"]
    per_addr_limit = 220 if len(addresses) == 2 else 360
    candidate_sigs: List[Tuple[str, str]] = []
    local_seen = set()

    need_archive_fallback = False
    for addr in addresses:
        rows = fetch_signatures(addr, limit=per_addr_limit)
        ok_rows = [r for r in rows if r.get("err") is None]
        if len(ok_rows) < (target // len(addresses)):
            # Protocol has fewer succeeded txs in recent window; fetch deeper history from mainnet-beta
            rows = fetch_signatures(addr, limit=350, prefer_archive=True)
            ok_rows = [r for r in rows if r.get("err") is None]
            if len(ok_rows) < (target // len(addresses)):
                # Include confirmed txs regardless of err (e.g. paused/rejected on-chain)
                ok_rows = rows
                need_archive_fallback = True
        for r in ok_rows:
            s = r["signature"]
            if s not in seen_sigs and s not in local_seen:
                local_seen.add(s)
                candidate_sigs.append((s, addr))

    if len(addresses) == 2:
        a0 = [x for x in candidate_sigs if x[1] == addresses[0]]
        a1 = [x for x in candidate_sigs if x[1] == addresses[1]]
        interleaved = []
        for i in range(max(len(a0), len(a1))):
            if i < len(a0):
                interleaved.append(a0[i])
            if i < len(a1):
                interleaved.append(a1[i])
        candidate_sigs = interleaved

    print(f"[{proto['name']}] Fetched {len(candidate_sigs)} unique candidate signatures; downloading...", flush=True)

    collected: List[Dict[str, Any]] = []
    batch_size = 20
    idx = 0

    while len(collected) < target and idx < len(candidate_sigs):
        need = target - len(collected)
        chunk = candidate_sigs[idx : idx + min(batch_size, need + 6)]
        idx += len(chunk)

        with ThreadPoolExecutor(max_workers=3 if need_archive_fallback else 4) as pool:
            futs = {pool.submit(fetch_transaction, s, need_archive_fallback): (s, addr) for s, addr in chunk}
            for fut in as_completed(futs):
                sig, addr = futs[fut]
                if len(collected) >= target:
                    continue
                try:
                    tx_res = fut.result()
                except Exception:
                    continue
                if not tx_res or not tx_res.get("transaction"):
                    continue
                b64_str = tx_res["transaction"][0]
                raw = base64.b64decode(b64_str)
                try:
                    dec = decode_wire_transaction(raw, rpc_version=tx_res.get("version"))
                except Exception as e:
                    print(f"  [warn] decode failed for {sig[:12]} (ver={tx_res.get('version')}): {e}", flush=True)
                    continue

                meta = tx_res.get("meta") or {}
                m = compute_txv2_metrics(dec)
                seen_sigs.add(sig)
                collected.append(
                    {
                        "protocol_key": proto["key"],
                        "protocol": proto["name"],
                        "program_address": addr,
                        "signature": sig,
                        "slot": tx_res.get("slot"),
                        "block_time": tx_res.get("blockTime"),
                        "tx_version": str(dec["version"]),
                        "original_wire_bytes": dec["original_wire_bytes"],
                        "num_signers": dec["num_required_signatures"],
                        "num_static_keys": dec["num_static_keys"],
                        "alt_count": dec["alt_count"],
                        "alt_writable_count": dec["alt_writable_count"],
                        "alt_readonly_count": dec["alt_readonly_count"],
                        "alt_resolved_accounts": dec["alt_resolved_accounts"],
                        "alt_section_bytes": dec["alt_section_bytes"],
                        "num_instructions": dec["num_instructions"],
                        "total_ix_data_bytes": dec["total_ix_data_bytes"],
                        "compute_units_consumed": meta.get("computeUnitsConsumed"),
                        "fee_lamports": meta.get("fee"),
                        "succeeded": meta.get("err") is None,
                        **m,
                    }
                )
        if len(collected) % 50 < batch_size:
            print(f"  [{proto['name']}] {len(collected)}/{target}", flush=True)
        time.sleep(0.05)

    # Paginate if short
    while len(collected) < target:
        last_sig = candidate_sigs[-1][0] if candidate_sigs else None
        more = fetch_signatures(addresses[0], limit=250, before=last_sig)
        if not more:
            break
        new_sigs = [
            (r["signature"], addresses[0])
            for r in more
            if r.get("err") is None and r["signature"] not in seen_sigs and r["signature"] not in local_seen
        ]
        if not new_sigs:
            break
        for s, _ in new_sigs:
            local_seen.add(s)
        candidate_sigs.extend(new_sigs)
        with ThreadPoolExecutor(max_workers=3 if need_archive_fallback else 4) as pool:
            futs = {pool.submit(fetch_transaction, s): (s, addr) for s, addr in new_sigs[: (target - len(collected) + 10)]}
            for fut in as_completed(futs):
                sig, addr = futs[fut]
                if len(collected) >= target:
                    continue
                try:
                    tx_res = fut.result()
                    if not tx_res or not tx_res.get("transaction"):
                        continue
                    raw = base64.b64decode(tx_res["transaction"][0])
                    dec = decode_wire_transaction(raw, rpc_version=tx_res.get("version"))
                    meta = tx_res.get("meta") or {}
                    m = compute_txv2_metrics(dec)
                    seen_sigs.add(sig)
                    collected.append(
                        {
                            "protocol_key": proto["key"],
                            "protocol": proto["name"],
                            "program_address": addr,
                            "signature": sig,
                            "slot": tx_res.get("slot"),
                            "block_time": tx_res.get("blockTime"),
                            "tx_version": str(dec["version"]),
                            "original_wire_bytes": dec["original_wire_bytes"],
                            "num_signers": dec["num_required_signatures"],
                            "num_static_keys": dec["num_static_keys"],
                            "alt_count": dec["alt_count"],
                            "alt_writable_count": dec["alt_writable_count"],
                            "alt_readonly_count": dec["alt_readonly_count"],
                            "alt_resolved_accounts": dec["alt_resolved_accounts"],
                            "alt_section_bytes": dec["alt_section_bytes"],
                            "num_instructions": dec["num_instructions"],
                            "total_ix_data_bytes": dec["total_ix_data_bytes"],
                            "compute_units_consumed": meta.get("computeUnitsConsumed"),
                            "fee_lamports": meta.get("fee"),
                            "succeeded": meta.get("err") is None,
                            **m,
                        }
                    )
                except Exception:
                    continue

    print(f"[{proto['name']}] Done: {len(collected)}/{target} real mainnet txs.", flush=True)
    return collected[:target]


def pct_stats(vals: List[int]) -> Dict[str, Any]:
    arr = np.array(vals, dtype=np.float64)
    return {
        "min": int(np.min(arr)),
        "p50": int(round(float(np.percentile(arr, 50)))),
        "p90": int(round(float(np.percentile(arr, 90)))),
        "p95": int(round(float(np.percentile(arr, 95)))),
        "p99": int(round(float(np.percentile(arr, 99)))),
        "max": int(np.max(arr)),
        "mean": round(float(np.mean(arr)), 1),
    }


def summarize_group(name: str, rows: List[Dict[str, Any]]) -> Dict[str, Any]:
    n = len(rows)
    out: Dict[str, Any] = {
        "group": name,
        "count": n,
        "legacy_count": sum(1 for r in rows if r["tx_version"] == "legacy"),
        "v0_count": sum(1 for r in rows if r["tx_version"] == "0"),
        "v1_count": sum(1 for r in rows if r["tx_version"] == "1"),
        "v0_pct": round(100.0 * sum(1 for r in rows if r["tx_version"] == "0") / n, 1),
        "v1_pct": round(100.0 * sum(1 for r in rows if r["tx_version"] == "1") / n, 1),
        "uses_alt_count": sum(1 for r in rows if r["alt_count"] > 0),
        "uses_alt_pct": round(100.0 * sum(1 for r in rows if r["alt_count"] > 0) / n, 1),
        "multi_signer_count": sum(1 for r in rows if r["num_signers"] > 1),
        "multi_signer_pct": round(100.0 * sum(1 for r in rows if r["num_signers"] > 1) / n, 1),
        "max_signers": max(r["num_signers"] for r in rows),
        "mean_signers": round(float(np.mean([r["num_signers"] for r in rows])), 2),
        "exceeds_64_accts_count": sum(1 for r in rows if r["exceeds_64_accounts"]),
        "exceeds_64_accts_pct": round(100.0 * sum(1 for r in rows if r["exceeds_64_accounts"]) / n, 1),
        "exceeds_64_ixs_count": sum(1 for r in rows if r["exceeds_64_instructions"]),
        "orig_wire": pct_stats([r["original_wire_bytes"] for r in rows]),
        "alt_resolved": pct_stats([r["alt_resolved_accounts"] for r in rows]),
        "alt_expansion_bytes": pct_stats([r["alt_expansion_bytes"] for r in rows]),
        "total_accounts_stripped": pct_stats([r["total_accounts_stripped"] for r in rows]),
    }

    for key in ["wire_a", "wire_a_no_cb_strip", "wire_b", "wire_b_no_cb_strip", "wire_c", "wire_c_no_cb_strip"]:
        vals = [r[key] for r in rows]
        out[key] = pct_stats(vals)
        breaks = {}
        for cap in CAPS:
            c = sum(1 for v in vals if v > cap)
            breaks[str(cap)] = {"count": c, "pct": round(100.0 * c / n, 1)}
        out[f"{key}_breaks"] = breaks

    comb_a_8k = sum(1 for r in rows if r["wire_a"] > 8192 or r["exceeds_64_accounts"])
    comb_b_8k = sum(1 for r in rows if r["wire_b"] > 8192 or r["exceeds_64_accounts"])
    comb_a_12k = sum(1 for r in rows if r["wire_a"] > 12288 or r["exceeds_64_accounts"])
    comb_b_12k = sum(1 for r in rows if r["wire_b"] > 12288 or r["exceeds_64_accounts"])
    out["combined_edgenet_breaks"] = {
        "scenario_a_8192_or_64accts": {"count": comb_a_8k, "pct": round(100.0 * comb_a_8k / n, 1)},
        "scenario_b_8192_or_64accts": {"count": comb_b_8k, "pct": round(100.0 * comb_b_8k / n, 1)},
        "scenario_a_12288_or_64accts": {"count": comb_a_12k, "pct": round(100.0 * comb_a_12k / n, 1)},
        "scenario_b_12288_or_64accts": {"count": comb_b_12k, "pct": round(100.0 * comb_b_12k / n, 1)},
    }
    return out


def collect_sample() -> Dict[str, Any]:
    t0 = time.time()

    all_rows: List[Dict[str, Any]] = []
    seen_sigs = set()

    for proto in PROTOCOLS:
        rows = collect_protocol_txs(proto, seen_sigs)
        all_rows.extend(rows)

    return {
        "metadata": {
            "generated_at_utc": datetime.now(timezone.utc).isoformat(),
            "edgenet_version": "Agave 5.0.0-alpha.2 TxV2 + ML-DSA-44",
            "total_transactions": len(all_rows),
            "distinct_signatures": len(seen_sigs),
            "slot_range": [
                min(r["slot"] for r in all_rows if r["slot"] is not None),
                max(r["slot"] for r in all_rows if r["slot"] is not None),
            ],
            "rpc_primary": RPC_URLS[0],
            "wire_constants": {
                "txv2_fixed_header_bytes": TXV2_FIXED_HEADER_BYTES,
                "txv2_ix_header_bytes": TXV2_IX_HEADER_BYTES,
                "ed25519_typed_sig_bytes": ED25519_TYPED_SIG_BYTES,
                "mldsa44_typed_sig_bytes": MLDSA44_TYPED_SIG_BYTES,
                "txv2_max_static_accounts": TXV2_MAX_STATIC_ACCOUNTS,
                "txv2_max_instructions": TXV2_MAX_INSTRUCTIONS,
            },
            "elapsed_seconds": round(time.time() - t0, 1),
        },
        "transactions": all_rows,
    }



def summarize_sample(sample: Dict[str, Any]) -> List[Dict[str, Any]]:
    rows = sample["transactions"]
    metadata = sample["metadata"]
    target = sum(proto["target"] for proto in PROTOCOLS)
    if len(rows) != target or len({r["signature"] for r in rows}) != target:
        raise ValueError(f"Expected {target} distinct confirmed transactions")
    if metadata["total_transactions"] != target or metadata["distinct_signatures"] != target:
        raise ValueError("Inconsistent transaction counts")
    slots = [r["slot"] for r in rows]
    if metadata["slot_range"] != [min(slots), max(slots)]:
        raise ValueError("Inconsistent slot range")
    summaries = []
    for proto in PROTOCOLS:
        group = [r for r in rows if r["protocol_key"] == proto["key"]]
        if len(group) != proto["target"] or any(r["program_address"] not in proto["addresses"] for r in group):
            raise ValueError(f"Invalid sample for {proto['name']}")
        summaries.append(summarize_group(proto["name"], group))
    summaries.append(summarize_group(f"Overall ({target:,} txs)", rows))
    return summaries


def write_csv(path: Path, summaries: List[Dict[str, Any]]) -> None:
    csv_fields = [
        "protocol",
        "count",
        "legacy_count",
        "v0_count",
        "v1_count",
        "uses_alt_pct",
        "multi_signer_pct",
        "max_signers",
        "orig_p50_B",
        "orig_p95_B",
        "orig_max_B",
        "alt_expansion_p50_B",
        "alt_expansion_max_B",
        "exceeds_64_accts_pct",
        "scenA_p50_B",
        "scenA_p90_B",
        "scenA_p95_B",
        "scenA_p99_B",
        "scenA_max_B",
        "scenA_break_8KB_pct",
        "scenA_break_12KB_pct",
        "scenA_noCB_break_8KB_pct",
        "scenA_comb_8KB_or_64accts_pct",
        "scenB_p50_B",
        "scenB_p95_B",
        "scenB_max_B",
        "scenB_break_8KB_pct",
        "scenB_break_12KB_pct",
        "scenB_break_16KB_pct",
        "scenC_p50_B",
        "scenC_p95_B",
        "scenC_max_B",
        "scenC_break_8KB_pct",
        "scenC_break_12KB_pct",
    ]
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=csv_fields, lineterminator="\n")
        w.writeheader()
        for s in summaries:
            w.writerow(
                {
                    "protocol": s["group"],
                    "count": s["count"],
                    "legacy_count": s["legacy_count"],
                    "v0_count": s["v0_count"],
                    "v1_count": s["v1_count"],
                    "uses_alt_pct": s["uses_alt_pct"],
                    "multi_signer_pct": s["multi_signer_pct"],
                    "max_signers": s["max_signers"],
                    "orig_p50_B": s["orig_wire"]["p50"],
                    "orig_p95_B": s["orig_wire"]["p95"],
                    "orig_max_B": s["orig_wire"]["max"],
                    "alt_expansion_p50_B": s["alt_expansion_bytes"]["p50"],
                    "alt_expansion_max_B": s["alt_expansion_bytes"]["max"],
                    "exceeds_64_accts_pct": s["exceeds_64_accts_pct"],
                    "scenA_p50_B": s["wire_a"]["p50"],
                    "scenA_p90_B": s["wire_a"]["p90"],
                    "scenA_p95_B": s["wire_a"]["p95"],
                    "scenA_p99_B": s["wire_a"]["p99"],
                    "scenA_max_B": s["wire_a"]["max"],
                    "scenA_break_8KB_pct": s["wire_a_breaks"]["8192"]["pct"],
                    "scenA_break_12KB_pct": s["wire_a_breaks"]["12288"]["pct"],
                    "scenA_noCB_break_8KB_pct": s["wire_a_no_cb_strip_breaks"]["8192"]["pct"],
                    "scenA_comb_8KB_or_64accts_pct": s["combined_edgenet_breaks"]["scenario_a_8192_or_64accts"]["pct"],
                    "scenB_p50_B": s["wire_b"]["p50"],
                    "scenB_p95_B": s["wire_b"]["p95"],
                    "scenB_max_B": s["wire_b"]["max"],
                    "scenB_break_8KB_pct": s["wire_b_breaks"]["8192"]["pct"],
                    "scenB_break_12KB_pct": s["wire_b_breaks"]["12288"]["pct"],
                    "scenB_break_16KB_pct": s["wire_b_breaks"]["16384"]["pct"],
                    "scenC_p50_B": s["wire_c"]["p50"],
                    "scenC_p95_B": s["wire_c"]["p95"],
                    "scenC_max_B": s["wire_c"]["max"],
                    "scenC_break_8KB_pct": s["wire_c_breaks"]["8192"]["pct"],
                    "scenC_break_12KB_pct": s["wire_c_breaks"]["12288"]["pct"],
                }
            )

def render_report(sample: Dict[str, Any]) -> str:
    metadata = sample["metadata"]
    rows = sample["transactions"]
    summaries = sample["summary"]
    overall = summaries[-1]
    first, last = metadata["slot_range"]
    a8 = overall["wire_a_breaks"]["8192"]
    b8 = overall["wire_b_breaks"]["8192"]
    b12 = overall["wire_b_breaks"]["12288"]
    ok = sum(r["succeeded"] for r in rows)
    lines = [
        "# Solana mainnet replay under TxV2 and ML-DSA-44",
        "",
        '> Superseded by the random block sample in `blocks.json`. This sample took the most recent transactions of five programs, so some rows cover only seconds of traffic. Do not quote its percentages as network rates.',
        "",
        f"Collected {metadata['generated_at_utc'][:10]} UTC from slots {first:,} through {last:,}. "
        f"The sample contains {len(rows):,} distinct confirmed transactions, including {ok:,} successful "
        f"and {len(rows) - ok:,} failed transactions. The model uses {metadata['edgenet_version']}.",
        "",
        f"At 8,192 bytes, {a8['count']:,} transactions ({a8['pct']:.1f}%) exceed the limit when only "
        f"the fee payer uses ML-DSA-44. Converting every signer puts {b8['count']:,} "
        f"({b8['pct']:.1f}%) over that limit. At 12,288 bytes the latter count falls to "
        f"{b12['count']:,} ({b12['pct']:.1f}%).",
        "",
        "These estimates measure wire size. They do not predict execution success, validator acceptance "
        "or the share of all network traffic affected. The sample weights the five protocols equally.",
        "",
        *(f"All {s['count']:,} sampled {s['group']} transactions failed on-chain. "
          "Their bytes are included in the size estimates.\n"
          for s in summaries[:-1] if not any(r["succeeded"] for r in rows if r["protocol"] == s["group"])),
        "## Protocols",
        "",
        "| Protocol | Confirmed | Successful | Legacy / v0 / v1 | Uses ALTs | Multiple signers | A median / max (B) | B median / max (B) | B over 8 KiB | B over 12 KiB |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for s in summaries:
        successes = ok if s is overall else sum(r["succeeded"] for r in rows if r["protocol"] == s["group"])
        lines.append(
            f"| {s['group']} | {s['count']} | {successes} | {s['legacy_count']} / {s['v0_count']} / {s['v1_count']} | "
            f"{s['uses_alt_pct']:.1f}% | {s['multi_signer_pct']:.1f}% | "
            f"{s['wire_a']['p50']:,} / {s['wire_a']['max']:,} | {s['wire_b']['p50']:,} / {s['wire_b']['max']:,} | "
            f"{s['wire_b_breaks']['8192']['pct']:.1f}% | {s['wire_b_breaks']['12288']['pct']:.1f}% |"
        )
    lines.extend([
        "",
        "## Wire limits",
        "",
        "Scenario A uses ML-DSA-44 for the fee payer and Ed25519 for other signers. "
        "Scenario B uses ML-DSA-44 for every signer. Both inline addresses from address lookup tables (ALTs). "
        "Scenario C estimates the size of A if TxV2 retained the original ALT section.",
        "",
        "| Limit (B) | A over limit | B over limit | C over limit |",
        "|---:|---:|---:|---:|",
    ])
    for cap in CAPS:
        metrics = [overall[f"wire_{key}_breaks"][str(cap)] for key in "abc"]
        counts = " | ".join(f"{m['count']:,} ({m['pct']:.1f}%)" for m in metrics)
        lines.append(f"| {cap:,} | {counts} |")
    lines.extend([
        "",
        f"After inlining addresses and migrating compute budget instructions, {overall['exceeds_64_accts_count']} "
        f"transactions exceed 64 accounts and {overall['exceeds_64_ixs_count']} exceed 64 instructions. "
        "These are separate checks from the byte limits.",
        "",
        "## Five largest modeled transactions in scenario B",
        "",
        "| Protocol | Slot | Signers | Original bytes | A bytes | B bytes | Source |",
        "|---|---:|---:|---:|---:|---:|---|",
    ])
    for row in sorted(rows, key=lambda r: -r["wire_b"])[:5]:
        lines.append(
            f"| {row['protocol']} | {row['slot']:,} | {row['num_signers']} | {row['original_wire_bytes']:,} | "
            f"{row['wire_a']:,} | {row['wire_b']:,} | [Explorer](https://explorer.solana.com/tx/{row['signature']}) |"
        )
    lines.extend([
        "",
        "## Method and reproduction",
        "",
        "The collector reads mainnet transaction bytes from public Solana RPCs. It prefers successful signatures "
        "and uses confirmed transactions regardless of execution status when the available successful sample is too small. "
        "A transaction mentioning a program can include other programs. Each signature is counted only once.",
        "",
        "The model uses a 42-byte fixed header, 32 bytes per static key, a 4-byte header per instruction, "
        "one byte per instruction account index and the original instruction data. It moves recognized compute budget "
        "settings into the header config and drops the program key if unused. The config reserves 8 bytes for "
        "compute unit and loaded account data limits plus optional priority fee and heap fields. Typed signature "
        "slots cost 65 bytes for Ed25519 or 3,734 bytes for ML-DSA-44 including the inline key. "
        "The three reference size checks are 229, 3,898 and 7,682 bytes.",
        "",
        "Run from the repository root with [uv](https://docs.astral.sh/uv/). The first command verifies the "
        "saved summaries offline after dependency installation. The second downloads a fresh sample and replaces "
        "the report only after all five groups pass validation.",
        "",
        "```sh",
        "uv run --with numpy --with requests replay/replay.py --check",
        "uv run --with numpy --with requests replay/replay.py",
        "```",
        "",
        "[Transaction metrics](results.json) · [CSV summary](summary.csv) · [Replay script](replay.py)",
        "",
    ])
    return "\n".join(lines)


def write_sample(sample: Dict[str, Any], directory: Path, *, check: bool = False) -> None:
    summaries = summarize_sample(sample)
    if check and summaries != sample["summary"]:
        raise ValueError("Saved summary differs from transaction data")
    payload = {"metadata": sample["metadata"], "summary": summaries, "transactions": sample["transactions"]}
    with TemporaryDirectory(dir=directory) as tmp:
        staged = Path(tmp)
        (staged / "results.json").write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        write_csv(staged / "summary.csv", summaries)
        (staged / "report.md").write_text(render_report(payload), encoding="utf-8")
        for name in ("summary.csv", "report.md", "results.json"):
            if check:
                if (directory / name).read_bytes() != (staged / name).read_bytes():
                    raise ValueError(f"{name} is out of sync")
            else:
                (staged / name).replace(directory / name)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify saved metrics and reports without RPC calls")
    args = parser.parse_args()
    directory = Path(__file__).resolve().parent
    self_test_txv2_formula()
    sample = json.loads((directory / "results.json").read_text(encoding="utf-8")) if args.check else collect_sample()
    write_sample(sample, directory, check=args.check)
    print("Verified saved reports." if args.check else "Updated results.json, summary.csv and report.md.")


if __name__ == "__main__":
    main()
