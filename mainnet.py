#!/usr/bin/env python3
"""Reads the site's mainnet tables from a public Solana RPC node. Read-only.

  public/mainnet-exposure.json      who can upgrade each program listed there, and what its deployed bytecode contains
  public/mainnet-cryptography.json  confidential transfers, pairing proofs and validator vote keys

To add a program, append {"name", "category", "program_id"} to the first file and run this again.
"""
import base64
import hashlib
import json
import struct
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

PUBLIC = Path(__file__).resolve().parent / "public"
RPC = "https://api.mainnet-beta.solana.com"
LOADERS = {
    "BPFLoaderUpgradeab1e11111111111111111111111": "LoaderV3 Upgradeable",
    "BPFLoader2111111111111111111111111111111111": "BPF Loader 2",
    "NativeLoader1111111111111111111111111111111": "Built into validators",
}
# Agave rejects older bytecode in every deploy and upgrade once this feature is active.
V3_ONLY = "B8JJXCy5amZyWG9r7EnUYLwzXSXTxG7GZ1qZ1qggo83g"
# System calls that do classical cryptography. sol_curve_validate_point is left out because programs also use it
# to reject keys.
SYSCALLS = {
    "sol_secp256k1_recover": "secp256k1", "sol_curve_group_op": "Curve25519", "sol_curve_multiscalar_mul": "Curve25519",
    "sol_curve_pairing_map": "BLS12-381", "sol_alt_bn128_group_op": "BN254",
}
# Verification programs whose address a program may carry.
VERIFIERS = {
    "Ed25519SigVerify111111111111111111111111111": "Ed25519",
    "KeccakSecp256k11111111111111111111111111111": "secp256k1",
    "Secp256r1SigVerify1111111111111111111111111": "P-256",
    "ZkE1Gama1Proof11111111111111111111111111111": "ElGamal proofs",
}
INSTRUCTIONS = "Sysvar1nstructions1111111111111111111111111"
# Feature accounts, as declared in Agave's feature-set crate.
FEATURES = {
    "confidential_proofs_enabled": "zkhiy5oLowR7HY4zogXjCjeMXyruLqBwSWH21qcFtnv",
    "confidential_proofs_disabled": "zkdoVwnSFnSLtGJG7irJPEYUpmb4i7sGMGcnN6T9rnC",
    "confidential_proofs_reenabled": "zkexuyPRdyTVbZqEAREueqL2xvvoBhRgth9xGSc1tMN",
    "bn254_syscalls": "A16q37opZdQMCbe5qJ6xpBB9usykfv8jZaMkxvZQi4GJ",
    "bls12_381_syscalls": "b1sgUiJ3qu7hYm3tNDyyqZNQd6gLGJmJppnLNa93PCQ",
    "alpenglow": "A1pengvuM6JEcyNuTnMqepBKhwHE3N6PmUrdATGawhJS",
}
MINTS = {
    "PYUSD": "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
    "USDG": "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH",
    "AUSD": "AUSD1jCcCyPLybk1YnvPWsHQSrZ46dxwoMniN4N2UEB9",
}
ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
P = 2**255 - 19
D = -121665 * pow(121666, -1, P) % P


def rpc(method, *params):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    for attempt in range(6):
        try:
            request = urllib.request.Request(RPC, body, {"Content-Type": "application/json"})
            answer = json.load(urllib.request.urlopen(request, timeout=30))
            if "result" in answer: return answer["result"]
            error = answer["error"]
        except OSError as problem:
            error = problem
        time.sleep(2 * attempt + 1)
    raise SystemExit(f"{method}: {error}")


def accounts(addresses, **config):
    """Account values in order, plus the lowest slot any of them was read at."""
    values, slots = [], []
    for i in range(0, len(addresses), 100):
        answer = rpc("getMultipleAccounts", addresses[i:i + 100], {"commitment": "finalized", **config})
        values += answer["value"]
        slots.append(answer["context"]["slot"])
    return values, min(slots)


def base58(data):
    number, text = int.from_bytes(data, "big"), ""
    while number:
        number, digit = divmod(number, 58)
        text = ALPHABET[digit] + text
    return "1" * (len(data) - len(data.lstrip(b"\0"))) + text


def unbase58(text):
    number = 0
    for character in text: number = number * 58 + ALPHABET.index(character)
    return number.to_bytes(32, "big")


def murmur3(data):
    """32-bit hash that sBPF v3 uses to name a system call inside an instruction."""
    mask, value, whole = 0xFFFFFFFF, 0, len(data) // 4 * 4
    def mix(k):
        k = k * 0xCC9E2D51 & mask
        return (k << 15 | k >> 17) * 0x1B873593 & mask
    for i in range(0, whole, 4):
        value ^= mix(int.from_bytes(data[i:i + 4], "little"))
        value = ((value << 13 | value >> 19) & mask) * 5 + 0xE6546B64 & mask
    if data[whole:]: value ^= mix(int.from_bytes(data[whole:], "little"))
    value ^= len(data)
    value = (value ^ value >> 16) * 0x85EBCA6B & mask
    value = (value ^ value >> 13) * 0xC2B2AE35 & mask
    return value ^ value >> 16


def carries(elf, address):
    """True if the bytes hold this address, whole or split over the four 64-bit loads compilers emit."""
    raw = unbase58(address)
    words = [raw[i:i + 8] for i in range(0, 32, 8) if any(raw[i:i + 8])]
    return raw in elf or all(
        any(bytes([0x18, register, 0, 0]) + w[:4] + bytes(4) + w[4:] in elf for register in range(10)) for w in words)


def read_bytecode(elf):
    if elf[:4] != b"\x7fELF": raise SystemExit("Not a program file")
    version = struct.unpack_from("<I", elf, 48)[0]
    # memcpy, logging and abort show that the reader finds system calls at all.
    names = [*SYSCALLS, "sol_memcpy_", "sol_log_", "abort", "sol_invoke_signed_rust", "sol_memcmp_", "sol_get_rent_sysvar"]
    if version < 3:
        found = {n for n in names if b"\0" + n.encode() + b"\0" in elf}
    else:
        hashes, found = {murmur3(n.encode()): n for n in names}, set()
        table, count = struct.unpack_from("<Q", elf, 32)[0], struct.unpack_from("<H", elf, 56)[0]
        for i in range(count):
            kind, flags, offset, _, _, size = struct.unpack_from("<IIQQQQ", elf, table + 56 * i)
            if kind != 1 or not flags & 1: continue
            for at in range(offset, offset + size - 7, 8):
                if elf[at] == 0x95 or (elf[at] == 0x85 and elf[at + 1] >> 4 == 0):
                    name = hashes.get(int.from_bytes(elf[at + 4:at + 8], "little"))
                    if name: found.add(name)
    if not found: raise SystemExit("No system calls found, so the bytecode reader needs a fix")
    code = elf.rstrip(b"\0")
    return {
        "sbpf_version": version, "elf_bytes": len(code), "elf_sha256": hashlib.sha256(code).hexdigest(),
        "classical_crypto": sorted({SYSCALLS[n] for n in found if n in SYSCALLS}
                                   | {label for a, label in VERIFIERS.items() if carries(elf, a)}),
        "reads_instructions": carries(elf, INSTRUCTIONS),
    }


def on_curve(key):
    y = int.from_bytes(key, "little")
    sign, y = y >> 255, y & (1 << 255) - 1
    if y >= P: return False
    x2 = (y * y - 1) * pow(D * y * y + 1, -1, P) % P
    return not sign if x2 == 0 else pow(x2, (P - 1) // 2, P) == 1


def read_programs(programs):
    found, _ = accounts([p["program_id"] for p in programs], encoding="base64")
    data_at = {}
    for program, account in zip(programs, found):
        if not account or not account["executable"]: raise SystemExit(f"{program['name']} is not a program")
        program["loader"] = LOADERS[account["owner"]]
        raw = base64.b64decode(account["data"][0])
        if "V3" in program["loader"]: data_at[program["program_id"]] = base58(raw[4:36])
    # ProgramData: type (u32), slot (u64), option flag, upgrade authority.
    heads, slot = accounts(list(data_at.values()), encoding="base64", dataSlice={"offset": 0, "length": 45})
    heads = dict(zip(data_at, heads))

    def bytecode(program):
        if program["loader"] == "Built into validators":
            own = VERIFIERS.get(program["program_id"])
            return {"sbpf_version": None, "elf_bytes": None, "elf_sha256": None,
                    "classical_crypto": [own] if own else [], "reads_instructions": False}
        address = data_at.get(program["program_id"])
        answer = rpc("getAccountInfo", address or program["program_id"], {"encoding": "base64", "commitment": "finalized"})
        raw = base64.b64decode(answer["value"]["data"][0])
        if address and raw[:45] != base64.b64decode(heads[program["program_id"]]["data"][0]):
            raise SystemExit(f"{program['name']} was redeployed during the read. Run this again")
        return read_bytecode(raw[45:] if address else raw)

    with ThreadPoolExecutor(4) as pool: contents = list(pool.map(bytecode, programs))
    rows = []
    for program, content in zip(programs, contents):
        head = heads.get(program["program_id"])
        raw = base64.b64decode(head["data"][0]) if head else None
        key = raw[13:45] if raw and raw[12] else None
        curve = on_curve(key) if key else None
        rows.append({
            "name": program["name"], "category": program["category"], "program_id": program["program_id"],
            "loader": program["loader"],
            "programdata_address": data_at.get(program["program_id"]),
            "last_deployed_slot": int.from_bytes(raw[4:12], "little") if raw else None,
            "upgrade_authority": base58(key) if key else None,
            "authority_on_curve": curve,
            "classification": "RUNTIME" if program["loader"] == "Built into validators"
            else "IMMUTABLE" if key is None else "EOA_ON_CURVE" if curve else "PDA_OR_MULTISIG",
            **content,
        })
    return rows, slot


def summary_of(rows):
    total = len(rows)
    counts = {k: sum(r["classification"] == k for r in rows) for k in ("IMMUTABLE", "PDA_OR_MULTISIG", "EOA_ON_CURVE", "RUNTIME")}
    out = {"total_programs_audited": total}
    for name, count in (("immutable", counts["IMMUTABLE"]), ("pda_or_multisig", counts["PDA_OR_MULTISIG"]),
                        ("eoa_on_curve", counts["EOA_ON_CURVE"]), ("runtime", counts["RUNTIME"]),
                        ("mutable_total", counts["PDA_OR_MULTISIG"] + counts["EOA_ON_CURVE"])):
        out[f"{name}_count"], out[f"{name}_pct"] = count, round(100 * count / total, 1)
    deployed = [r for r in rows if r["sbpf_version"] is not None]
    out.update(
        deployed_count=len(deployed), sbpf_v3_count=sum(r["sbpf_version"] >= 3 for r in deployed),
        needs_v3_rebuild_count=sum(r["sbpf_version"] < 3 and r["classification"] != "IMMUTABLE" for r in deployed),
        classical_crypto_count=sum(bool(r["classical_crypto"]) for r in deployed),
        reads_instructions_count=sum(r["reads_instructions"] for r in deployed))
    return out


def read_deploy_rule():
    (account,), _ = accounts([V3_ONLY], encoding="base64")
    raw = base64.b64decode(account["data"][0]) if account else b""
    if len(raw) < 9 or not raw[0]: raise SystemExit("The v3-only deploy rule is not active")
    slot = int.from_bytes(raw[1:9], "little")
    # A slot can be skipped, and some nodes answer null for old blocks.
    when = next((t for n in range(12) if (t := rpc("getBlockTime", slot + n))), None)
    if when is None: raise SystemExit("No block time for the v3-only deploy rule")
    return {"feature": "disable_sbpf_v0_v1_v2_deployment", "account": V3_ONLY, "active_since_slot": slot,
            "active_since_utc": datetime.fromtimestamp(when, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}


def read_cryptography():
    features, _ = accounts(list(FEATURES.values()), encoding="base64")
    active = {}
    for name, account in zip(FEATURES, features):
        raw = base64.b64decode(account["data"][0]) if account else b""
        if len(raw) < 9 or not raw[0]: raise SystemExit(f"{name} is not active")
        active[name] = {"account": FEATURES[name], "active_since_slot": int.from_bytes(raw[1:9], "little")}
    mints, _ = accounts(list(MINTS.values()), encoding="jsonParsed")
    tokens = []
    for name, account in zip(MINTS, mints):
        extensions = {e["extension"]: e["state"] for e in account["data"]["parsed"]["info"]["extensions"]}
        tokens.append({"token": name, "mint": MINTS[name],
                       "new_accounts_need_approval": not extensions["confidentialTransferMint"]["autoApproveNewAccounts"]})
    votes = rpc("getVoteAccounts", {"commitment": "finalized"})
    stake = {v["votePubkey"]: v["activatedStake"] for v in votes["current"] + votes["delinquent"] if v["activatedStake"]}
    states, slot = accounts(list(stake), encoding="jsonParsed")
    keyed = [a for a, s in zip(stake, states) if s and s["data"]["parsed"]["info"].get("blsPubkeyCompressed")]
    return {
        "features": active, "confidential_tokens": tokens,
        "validators": {"with_stake": len(stake), "with_bls_key": len(keyed),
                       "stake_with_bls_key_pct": round(100 * sum(stake[a] for a in keyed) / sum(stake.values()), 4)},
    }, slot


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    path = PUBLIC / "mainnet-exposure.json"
    data = json.loads(path.read_text())
    data["sbpf_v3_only"] = read_deploy_rule()
    rows, slot = read_programs(data["programs"])
    data["programs"] = rows
    data["summary"] = {**{k: v for k, v in data["summary"].items() if k.startswith("oracles")}, **summary_of(rows)}
    data.update(programs_verified_at_utc=now, programs_verified_slot=slot)
    cryptography, votes_slot = read_cryptography()
    # Both files are written only after every read has succeeded.
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    (PUBLIC / "mainnet-cryptography.json").write_text(
        json.dumps({"read_at_utc": now, "slot": votes_slot, **cryptography}, indent=2) + "\n")
    print(json.dumps({**data["summary"], **cryptography["validators"], "slot": slot}, indent=1))


if __name__ == "__main__":
    main()
