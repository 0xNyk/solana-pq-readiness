"""Recheck existing public receipts and deployment records. No signing or discovery."""
import argparse
import base64
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
MAINNET = "https://api.mainnet-beta.solana.com"
EDGENET = "https://edgenet.solana.com"
LOADER = "BPFLoaderUpgradeab1e11111111111111111111111"
ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"


def rpc(url, method, params):
    body = json.dumps({"id": 1, "jsonrpc": "2.0", "method": method, "params": params})
    req = Request(url, data=body.encode(), headers={"Content-Type": "application/json", "User-Agent": "solana-pq-readiness/1.0"})
    with urlopen(req, timeout=30) as reply:
        response = json.load(reply)
    if response.get("result") is None:
        raise ValueError(f"{method} returned no result")
    return response["result"]


def address_bytes(value):
    n = 0
    for char in value:
        n = n * 58 + ALPHABET.index(char)
    return n.to_bytes(32, "big")


def verify_programs(programs):
    # Compare one finalized snapshot to the records already in this repository.
    keys = [p[key] for p in programs for key in ("program_id", "programdata_address") if p[key]]
    accounts, slots = {}, []
    for i in range(0, len(keys), 100):
        batch = keys[i:i + 100]
        result = rpc(MAINNET, "getMultipleAccounts", [batch, {
            "commitment": "finalized", "encoding": "base64", "dataSlice": {"offset": 0, "length": 45}
        }])
        accounts.update(zip(batch, result["value"], strict=True))
        slots.append(result["context"]["slot"])
    for p in programs:
        program = accounts[p["program_id"]]
        if not program or not program["executable"]:
            raise ValueError("Program status changed")
        address = p["programdata_address"]
        if not address:
            loader = {"RUNTIME": "NativeLoader1111111111111111111111111111111"}.get(
                p["classification"], "BPFLoader2111111111111111111111111111111111")
            if program["owner"] != loader:
                raise ValueError("Loader changed")
            continue
        data = accounts[address]
        expected = b"\x02\0\0\0" + address_bytes(address)
        if not data or data["owner"] != LOADER or program["owner"] != LOADER or base64.b64decode(program["data"][0]) != expected:
            raise ValueError("ProgramData reference changed")
        record = base64.b64decode(data["data"][0])
        authority = p["upgrade_authority"]
        prefix = b"\x03\0\0\0" + p["last_deployed_slot"].to_bytes(8, "little")
        prefix += b"\x01" + address_bytes(authority) if authority else b"\x00"
        if not record.startswith(prefix):
            raise ValueError("Deployment metadata changed. Review before updating the snapshot.")
    return min(slots)


def verify_receipts():
    src = (ROOT / "app/reports/Benchmarks.tsx").read_text()
    receipts = set(re.findall(r"explorer.solana.com/tx/(\w+)\?", src))
    if not receipts:
        raise ValueError("No receipts found")
    version = rpc(EDGENET, "getVersion", [])
    for signature in sorted(receipts):
        tx = rpc(EDGENET, "getTransaction", [signature, {
            "maxSupportedTransactionVersion": 2, "encoding": "base64"
        }])
        if tx["meta"]["err"] is not None:
            raise ValueError("An archived transaction did not succeed")
    print(f"Verified {len(receipts)} archived transactions on Edgenet {version['solana-core']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true", help="Record verification time and finalized slot if unchanged")
    args = parser.parse_args()
    path = ROOT / "public/mainnet-exposure.json"
    snapshot = json.loads(path.read_text())
    slot = verify_programs(snapshot["programs"])
    if slot < snapshot["mainnet_slot"]:
        raise ValueError("RPC snapshot is stale")
    checked = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    print(f"Verified {len(snapshot['programs'])} program records at finalized slot {slot:,}")
    verify_receipts()
    if args.record:
        snapshot["programs_verified_at_utc"] = checked
        snapshot["programs_verified_slot"] = slot
        path.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
