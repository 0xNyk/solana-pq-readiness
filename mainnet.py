#!/usr/bin/env python3
"""Reads the site's mainnet tables from a public Solana RPC node. Read-only.

  public/mainnet-exposure.json      who can upgrade each program listed there
  public/mainnet-cryptography.json  confidential transfers, pairing proofs and validator vote keys

To add a program, append {"name", "category", "program_id"} to the first file and run this again.
"""
import base64
import json
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

PUBLIC = Path(__file__).resolve().parent / "public"
RPC = "https://api.mainnet-beta.solana.com"
LOADERS = {
    "BPFLoaderUpgradeab1e11111111111111111111111": "LoaderV3 Upgradeable",
    "BPFLoader2111111111111111111111111111111111": "BPF Loader 2",
}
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
    rows = []
    for program in programs:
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
            "classification": "IMMUTABLE" if key is None else "EOA_ON_CURVE" if curve else "PDA_OR_MULTISIG",
        })
    return rows, slot


def summary_of(rows):
    total = len(rows)
    counts = {k: sum(r["classification"] == k for r in rows) for k in ("IMMUTABLE", "PDA_OR_MULTISIG", "EOA_ON_CURVE")}
    out = {"total_programs_audited": total}
    for name, count in (("immutable", counts["IMMUTABLE"]), ("pda_or_multisig", counts["PDA_OR_MULTISIG"]),
                        ("eoa_on_curve", counts["EOA_ON_CURVE"]), ("mutable_total", total - counts["IMMUTABLE"])):
        out[f"{name}_count"], out[f"{name}_pct"] = count, round(100 * count / total, 1)
    return out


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
