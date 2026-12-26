"""Join explicit SIMD labels to pinned feature registries and finalized accounts."""
import base64
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import time
import tarfile
import urllib.request

DATA = Path(__file__).resolve().parents[1] / "data"
RPC = "https://api.mainnet-beta.solana.com"
PROGRAM = "Feature111111111111111111111111111111111111"
SIMDS = "solana-foundation/solana-improvement-documents"


def fetch(url, body=None):
    headers = {"Content-Type": "application/json", "User-Agent": "solpq-sync"}
    if url.startswith("https://api.github.com/") and os.getenv("GITHUB_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    request = urllib.request.Request(url, json.dumps(body).encode() if body else None, headers)
    for n in range(3):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read().decode()
        except OSError:
            if n == 2:
                raise
            time.sleep(3 * (n + 1))


def read_features(source):
    modules = dict(re.findall(r'pub mod (\w+)\s*\{\s*solana_pubkey::declare_id!\("([1-9A-HJ-NP-Za-km-z]{32,44})"\)', source))
    for match in re.finditer(r'\(\s*(\w+)::id\(\),\s*"SIMD-(\d{4})\b', source):
        name, simd = match.groups()
        if name in modules:
            yield dict(simd=simd, name=name, address=modules[name], line=source.count("\n", 0, match.start()) + 1)


def activation(account, slot):
    if account is None:
        return {"state": "no account"}
    if account["owner"] == "11111111111111111111111111111111" and account["data"] == ["", "base64"] and account.get("space") == 0:
        return {"state": "system account"}
    if account["owner"] != PROGRAM or account["executable"] or account["data"][1] != "base64":
        return {"state": "unknown"}
    data = base64.b64decode(account["data"][0], validate=True)
    if len(data) == 9:
        if data[0] == 0:
            return {"state": "pending"}
        at = int.from_bytes(data[1:], "little")
        if data[0] == 1 and at <= slot:
            return {"state": "activated", "activationSlot": at}
    return {"state": "unknown"}


def main():
    commits = {r["repo"]: r["head_sha"] for r in json.loads((DATA / "scoreboard.json").read_text())["repos"]}
    agave = f'anza-xyz/agave/blob/{commits["anza-xyz/agave"]}/feature-set/src/lib.rs'
    fd = f'firedancer-io/firedancer/blob/{commits["firedancer-io/firedancer"]}/src/flamenco/features/feature_map.json'

    def raw(path):
        return fetch("https://raw.githubusercontent.com/" + path.replace("/blob/", "/"))

    features = list(read_features(raw(agave)))
    other = {r["pubkey"]: r for r in json.loads(raw(fd))}
    if not features or not other:
        raise ValueError("Empty feature registry")
    tree = json.loads(fetch(f"https://api.github.com/repos/{SIMDS}/git/trees/main?recursive=1"))
    if tree["truncated"]:
        raise ValueError("Incomplete SIMD directory")
    docs = {t["path"].split("/")[1][:4]: t["path"] for t in tree["tree"]
            if re.fullmatch(r"proposals/\d{4}-.+\.md", t["path"])}
    metadata = {}
    archive = f"https://codeload.github.com/{SIMDS}/tar.gz/{tree['sha']}"
    with urllib.request.urlopen(archive, timeout=60) as response, tarfile.open(fileobj=response, mode="r|gz") as tar:
        for entry in tar:
            path = entry.name.partition("/")[2]
            if not entry.isfile() or path not in docs.values():
                continue
            front = tar.extractfile(entry).read(8192).decode(errors="replace").split("---", 2)
            if len(front) >= 3:
                metadata[path.split("/")[1][:4]] = {
                    k: v.strip().strip("'\"") for k, v in
                    re.findall(r"^(title|status):[ \t]*(.+)$", front[1], re.MULTILINE)
                }
    if not metadata:
        raise ValueError("Missing SIMD metadata")
    for start in range(0, len(features), 90):
        batch = features[start:start + 90]
        reply = json.loads(fetch(RPC, {"jsonrpc": "2.0", "id": 1, "method": "getMultipleAccounts",
            "params": [[f["address"] for f in batch], {"encoding": "base64", "commitment": "finalized"}]}))["result"]
        slot = reply["context"]["slot"]
        for feature, account in zip(batch, reply["value"], strict=True):
            address = feature["address"]
            record = other.get(address)
            if record:
                feature["firedancer"] = {"name": record["name"], "implemented": record.get("implemented") == 1,
                                          "note": record.get("comment", "")}
            feature["mainnet"] = dict(observedSlot=slot, **activation(account, slot))
    output = dict(checkedAt=datetime.now(timezone.utc).isoformat(timespec="seconds"),
                  agave="https://github.com/" + agave, firedancer="https://github.com/" + fd,
                  documents=f"https://github.com/{SIMDS}/blob/{tree['sha']}/", proposals=docs, metadata=metadata,
                  rpc=RPC, features=features)
    (DATA / "gates.json").write_text(json.dumps(output, indent=2, sort_keys=True) + "\n")
    print(len(docs), "SIMD documents,", len(features), "gate records")


if __name__ == "__main__":
    main()
