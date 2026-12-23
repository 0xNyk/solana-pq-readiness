import base64, json
from importlib.metadata import version
from pathlib import Path

from solders.hash import Hash
from solders.instruction import AccountMeta, Instruction
from solders.message import MessageV1, TransactionConfig
from solders.pubkey import Pubkey
from solders.transaction import VersionedTransaction

for item in json.loads((Path(__file__).parent / "wires.json").read_text()):
    wire = base64.b64decode(item["wire"])
    row = {"sdk": "solders", "version": version("solders"), "transaction": item["transaction"], "result": "ok", "error": ""}
    try:
        tx = VersionedTransaction.from_bytes(wire)
    except Exception as error:
        row |= {"result": "cannot read", "error": str(error)}
    else:
        try:
            if bytes(tx) != wire:
                row["result"] = "different bytes"
        except Exception as error:
            row |= {"result": "read only", "error": str(error)}
    print(json.dumps(row))

for item in json.loads((Path(__file__).parent / "invalid.json").read_text())["vectors"]:
    wire = base64.b64decode(item["wire"])
    row = {"sdk": "solders", "version": version("solders"), "format": item["format"], "vector": item["name"], "refused_by": "read", "error": ""}
    try:
        tx = VersionedTransaction.from_bytes(wire)
        row["refused_by"] = "check"
        tx.sanitize()
        row["refused_by"] = "nothing" if bytes(tx) == wire else "changed"
    except Exception as error:
        row["error"] = str(error)
    print(json.dumps(row))


def build(total):
    accounts = [AccountMeta(Pubkey(bytes([i + 1]) * 32), False, False) for i in range(1, total - 1)]
    try: bytes(MessageV1.try_compile(Pubkey(bytes([1]) * 32), [Instruction(Pubkey.default(), b"", accounts)], Hash.default(), TransactionConfig(compute_unit_limit=1)))
    except Exception as error: return f"refused: {error}"
    return "built"


print(json.dumps({"sdk": "solders", "version": version("solders"), "format": "v1", "outcome": {str(n): build(n) for n in (64, 65)}}))
