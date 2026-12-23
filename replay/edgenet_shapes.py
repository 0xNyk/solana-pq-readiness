#!/usr/bin/env python3
"""Export a seeded sample of the rebuilt mainnet messages for edgenet_shapes.mjs.

Draws random blocks from blocks.json, then random transactions inside each one,
and adds transactions that the model puts over 8,192 B.
"""
import base64, csv, gzip, json, random, struct, time
from pathlib import Path

import blocks

HERE = Path(__file__).parent
PICK_BLOCKS, FITTING, OVERSIZED = 8, 8, 2


def wire_size(row): return int(row["message_bytes"]) + (int(row["signers"]) - int(row["one_off_signers"])) * blocks.SLOTS["ml_dsa_44"] + int(row["one_off_signers"]) * blocks.ED25519_SLOT


def main():
    study = json.loads((HERE / "blocks.json").read_text())
    with gzip.open(HERE / "blocks.csv.gz", "rt", newline="") as f: rows = list(csv.DictReader(f))
    rng, out = random.Random(blocks.SEED), []
    options = {"encoding": "base64", "maxSupportedTransactionVersion": 1, "transactionDetails": "full", "rewards": False, "commitment": "finalized"}
    for number in sorted(rng.sample(range(len(study["blocks"])), PICK_BLOCKS)):
        slot = study["blocks"][number]["slot"]
        mine = [r for r in rows if int(r["block"]) == number]
        fits, over = [r for r in mine if wire_size(r) <= 8192], [r for r in mine if wire_size(r) > 8192]
        chosen = rng.sample(fits, min(FITTING, len(fits))) + rng.sample(over, min(OVERSIZED, len(over)))
        transactions = blocks.rpc("getBlock", [slot, options])["result"]["transactions"]
        for r in chosen:
            tx = transactions[int(r["index"])]
            decoded = blocks.decode_wire_transaction(base64.b64decode(tx["transaction"][0]), tx.get("version"))
            loaded = tx["meta"].get("loadedAddresses") or {}
            message, *_ = blocks.rebuild_message(decoded, [[blocks.b58decode(a) for a in loaded.get(k) or []] for k in ("writable", "readonly")])
            if len(message) != int(r["message_bytes"]): raise ValueError(f"{slot}/{r['index']}: size differs from the study")
            n, before, after = int(r["signers"]), tx["meta"]["preBalances"], tx["meta"]["postBalances"]
            out.append({"slot": slot, "index": int(r["index"]), "bytes": wire_size(r), "programs": r["programs"],
                        "ed25519": [i for i in range(1, n) if before[i] == 0 and after[i] > 0], "message": base64.b64encode(message).decode()})
        time.sleep(1)
    (HERE / "edgenet-shapes.in.json").write_text(json.dumps(out) + "\n")
    print(f"exported {len(out)} transactions")


if __name__ == "__main__": main()
