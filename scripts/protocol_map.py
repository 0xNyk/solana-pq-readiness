"""Refresh the reviewed proposal and implementation links in the published map."""
import json
import os
from datetime import datetime, timezone
from pathlib import Path
import urllib.request

OUT = Path(__file__).resolve().parents[1] / "data/protocol-map.json"


def update(ref):
    headers = {"Accept": "application/vnd.github+json"}
    if os.getenv("GITHUB_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    request = urllib.request.Request(
        f"https://api.github.com/repos/{ref['repo']}/pulls/{ref['number']}", headers=headers)
    with urllib.request.urlopen(request, timeout=20) as response:
        payload = json.load(response)
    ref.update(state=payload["state"], mergedAt=payload["merged_at"], updatedAt=payload["updated_at"],
               draft=payload["draft"], title=payload["title"])
    return "merged" if ref["mergedAt"] else ("draft" if ref["draft"] and ref["state"] == "open" else ref["state"])


def main():
    data = json.loads(OUT.read_text())
    for item in data["proposals"]:
        update(item["proposal"])
        for implementation in item["implementations"]:
            evidence = implementation["evidence"]
            if evidence and "repo" in evidence:
                implementation["status"] = update(evidence)
    data["generatedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    data["source"]["checkedAt"] = data["generatedAt"]
    OUT.write_text(json.dumps(data, indent=2) + "\n")


if __name__ == "__main__":
    main()
