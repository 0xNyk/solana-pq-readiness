#!/usr/bin/env python3
"""Estimate the shortest time to move wallets to post-quantum keys within Solana's block limits.

The default run recomputes data/migration.json from its saved inputs. --record reads the inputs again
from mainnet and the pinned sources, stops if a pinned source no longer says what we quote, and rewrites the file.
"""
import argparse, base64, json, re, subprocess, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / "data/migration.json"
RPC = "https://api.mainnet-beta.solana.com"
AGAVE_VERSION = "4.5.1"
AGAVE = ("anza-xyz/agave", "71c3b6a03aa6cb829635b3a1b57c5be3a4352250")  # the release most stake runs
REGISTRY = ("solana-program/pq-key-registry", "c9fedb9979a0d928b78c2cc9db03fadb90734958")
FEATURES = {
    "reduce_slot_time_to_200ms": "iBRLjhJnkmDZgNoZRDMW11d8ZV7HvsL3vAyRjZB5npW",
    "raise_block_limits_to_100m": "P1BCUMpAC7V2GRBRiJCNUgpMyWZhoqt3LKo712ePqsz",
}
WALLETS = (1_000_000, 10_000_000, 100_000_000)
SHARES = (100, 50, 25, 10)
SLOT_SECONDS = 0.2
# Each lower bump is half as common, and the search costs 332 CU per step.
CREATE_CU = 2_025 + 332
TRANSFER_CU = 150
SIGNATURE_CU, WRITE_LOCK_CU, BYTES_PER_CU = 720, 300, 4
# Two instructions: a 12 B transfer for the deposit and a 33 B create. Two accounts are writable.
REGISTER_CU = CREATE_CU + TRANSFER_CU + SIGNATURE_CU + 2 * WRITE_LOCK_CU + (12 + 33) // BYTES_PER_CU
REGISTER_BYTES = 1 + 64 + 3 + 1 + 4 * 32 + 32 + 1 + (1 + 1 + 2 + 1 + 12) + (1 + 1 + 3 + 1 + 33)
VERIFY_CU = {"ML-DSA-44": 1_277_217, "FN-DSA-512": 221_085}
KEY_AND_SIGNATURE = {"ML-DSA-44": 1_312 + 2_420, "FN-DSA-512": 897 + 666}
# A V2 transfer without its signature slot: header, config, three accounts and one 12 B instruction.
TRANSFER_MESSAGE = 42 + 8 + 3 * 32 + 4 + 2 + 12


def rpc(method, params=()):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    request = urllib.request.Request(RPC, body, {"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)["result"]


def source(repo, path):
    slug, commit = repo
    return subprocess.run(["gh", "api", f"repos/{slug}/contents/{path}?ref={commit}", "-H", "Accept: application/vnd.github.raw"],
                          check=True, capture_output=True, text=True, timeout=60).stdout


def block_limits(params, active_100m):
    """Read the 200 ms limits. Agave 4.5 scales them by 100/60 once the 100M feature is active."""
    block = params.split("SLOT_PARAMS_200MS: SlotParams")[1].split("};")[0]
    account, compute = (int(x.replace("_", "")) for x in re.search(r"CostTrackerLimits::new\(([\d_]+), ([\d_]+),", block).groups())
    if active_100m:
        if ".saturating_mul(100)" not in params or ".saturating_div(60)" not in params:
            raise ValueError("The 100M feature no longer scales by 100/60")
        account, compute = account * 100 // 60, compute * 100 // 60
    return {"compute_units": compute, "account_compute_units": account,
            "entry_bytes": int(re.search(r"max_entry_bytes_per_slot: ([\d_]+)", block)[1].replace("_", ""))}


def record():
    for name, address in FEATURES.items():
        account = rpc("getAccountInfo", [address, {"encoding": "base64"}])["value"]
        if not account or base64.b64decode(account["data"][0])[0] != 1:
            raise ValueError(f"{name} is not active")
    if json.loads(subprocess.run(["gh", "api", f"repos/{AGAVE[0]}/commits/v{AGAVE_VERSION}"], check=True, capture_output=True, text=True, timeout=60).stdout)["sha"] != AGAVE[1]:
        raise ValueError(f"v{AGAVE_VERSION} is not the pinned commit")
    costs = source(AGAVE, "cost-model/src/block_cost_limits.rs")
    for line in ("COMPUTE_UNIT_TO_US_RATIO: u64 = 30;", "SIGNATURE_COST: u64 = COMPUTE_UNIT_TO_US_RATIO * 24;",
                 "WRITE_LOCK_UNITS: u64 = COMPUTE_UNIT_TO_US_RATIO * 10;", "INSTRUCTION_DATA_BYTES_COST: u64 = 140"):
        if line not in costs: raise ValueError(f"Agave no longer says {line}")
    bench = source(REGISTRY, "program/benches/compute_units.md")
    rows = {n: int(v) for n, v in re.findall(r"\| ([^|]+?) \| (\d+) \|", bench)}
    if (rows["create (bump 255)"], rows["create (bump 254)"], rows["update"]) != (2_025, 2_357, 1_337_419):
        raise ValueError("The registry benchmark changed")
    samples = rpc("getRecentPerformanceSamples", [360])
    seconds, slots = sum(s["samplePeriodSecs"] for s in samples), sum(s["numSlots"] for s in samples)
    return {
        "checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "limits": block_limits(source(AGAVE, "runtime/src/slot_params.rs"), True),
        "observed": {"hours": round(seconds / 3600, 1), "slot_ms": round(1000 * seconds / slots, 1),
                     "transactions_per_second": round(sum(s["numNonVoteTransactions"] for s in samples) / seconds)},
        "deposit_lamports": rpc("getMinimumBalanceForRentExemption", [74]),
    }


def paths():
    """One transaction per wallet. A missing compute cost means only the byte limit was applied."""
    out = [{"id": "register", "label": "Register a key commitment", "scheme": "Either", "compute_units": REGISTER_CU, "bytes": REGISTER_BYTES}]
    for scheme, verify in VERIFY_CU.items():
        data = KEY_AND_SIGNATURE[scheme]
        out.append({"id": "prove", "label": "Register and prove the new key on chain", "scheme": scheme,
                    "compute_units": REGISTER_CU + verify + data // BYTES_PER_CU, "bytes": REGISTER_BYTES + data})
    for scheme, data in KEY_AND_SIGNATURE.items():
        out.append({"id": "transfer", "label": "Send one V2 transfer from a post-quantum key", "scheme": scheme,
                    "compute_units": None, "bytes": TRANSFER_MESSAGE + 2 + data})
    return out


def build(inputs):
    limits = inputs["limits"]
    rows = []
    for path in paths():
        by_bytes = limits["entry_bytes"] / path["bytes"]
        by_compute = limits["compute_units"] / path["compute_units"] if path["compute_units"] else float("inf")
        row = {**path, "limited_by": "compute" if by_compute < by_bytes else "bytes", "seconds": {}}
        for share in SHARES:
            per_slot = int(min(by_bytes, by_compute) * share / 100)
            row["seconds"][str(share)] = [round(-(-n // per_slot) * SLOT_SECONDS, 1) for n in WALLETS]
        row["per_slot"] = int(min(by_bytes, by_compute))
        rows.append(row)
    rate = inputs["observed"]["transactions_per_second"]
    return {**inputs,
            "sources": {"limits": f"https://github.com/{AGAVE[0]}/blob/{AGAVE[1]}/runtime/src/slot_params.rs",
                        "registry": f"https://github.com/{REGISTRY[0]}/blob/{REGISTRY[1]}/program/benches/compute_units.md"},
            "wallets": list(WALLETS), "shares": list(SHARES), "verify_compute_units": VERIFY_CU, "registry_update_compute_units": 1_337_419,
            "agave": AGAVE_VERSION,
            # A sponsor adds a signature, and its account is written by every registration.
            "sponsored_per_slot": limits["account_compute_units"] // (REGISTER_CU + SIGNATURE_CU),
            "paths": rows, "at_observed_rate_seconds": [round(n / rate) for n in WALLETS],
            "deposit_sol": [round(n * inputs["deposit_lamports"] / 1e9) for n in WALLETS]}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--record", action="store_true", help="read the inputs again and rewrite the file")
    if p.parse_args().record:
        FILE.write_text(json.dumps(build(record()), indent=2) + "\n")
        print(f"wrote {FILE.relative_to(ROOT)}")
        return
    saved = json.loads(FILE.read_text())
    if build({k: saved[k] for k in ("checked_at", "limits", "observed", "deposit_lamports")}) != saved:
        sys.exit("data/migration.json does not match its inputs. Run scripts/migration.py --record.")
    print(f"verified {len(saved['paths'])} migration paths")


if __name__ == "__main__": main()
