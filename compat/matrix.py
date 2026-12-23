#!/usr/bin/env python3
"""Check matrix.json: every cited line is fetched at its pinned version, every test cell is compared with results.json."""
import json, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
MATRIX = json.loads((HERE / "matrix.json").read_text())
RESULTS = json.loads((HERE / "results.json").read_text())
FORMATS = {w["transaction"]: w["format"] for w in json.loads((HERE / "wires.json").read_text())}


def url(e):
    if "npm" in e: return f"https://unpkg.com/{e['npm']}/{e['file']}"
    return f"https://raw.githubusercontent.com/{e['repo']}/{e['commit']}/{e['file']}"


def observed(e):
    """Return every saved outcome that a test cell refers to."""
    if e["test"] == "read":
        return [r["result"] for r in RESULTS["tests"] if (r["sdk"], r["version"], FORMATS[r["transaction"]]) == (e["sdk"], e["version"], e["format"])]
    if e["test"] == "65 accounts":
        return [r["outcome"]["65"] for r in RESULTS["limits"] if (r["sdk"], r["version"], r["format"]) == (e["sdk"], e["version"], e["format"])]
    return [r["result"] for r in RESULTS["wallets"] if (r["sdk"], r["check"]) == (e["sdk"], e["test"]) and (not e["format"] or r["subject"].startswith(e["format"] + " "))]


def fetch(address):
    request = urllib.request.Request(address, headers={"User-Agent": "citation-check"})
    with urllib.request.urlopen(request, timeout=60) as r: return r.read().decode().split("\n")


def main():
    cells = [(row["name"], c) for table in MATRIX.values() for row in table["rows"] for c in row["cells"] if c]
    evidence = [(name, e) for name, c in cells for e in c["evidence"]]
    pages = sorted({url(e) for _, e in evidence if "test" not in e})
    with ThreadPoolExecutor(8) as pool: text = dict(zip(pages, pool.map(fetch, pages)))
    bad = []
    for name, e in evidence:
        if "test" in e:
            found = observed(e)
            if not found or not all(f.startswith(e["expect"]) for f in found): bad.append(f"{name}: {e['test']} gave {found}, expected {e['expect']}")
        elif e["text"] not in (text[url(e)][e["line"] - 1 : e["line"]] or [""])[0]: bad.append(f"{name}: {e['file']}:{e['line']} does not contain {e['text']!r}")
    if bad: raise SystemExit("\n".join(bad))
    print(f"verified {len(evidence)} pieces of evidence for {len(cells)} cells")


if __name__ == "__main__": main()
