"""Rescan repositories with new commits. Update a row only when a check result changes.

Unchanged rows keep the commit that a person reviewed, so their V2 reasons stay valid.
Upstream code is read, never executed.
"""

import argparse
import concurrent.futures
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import audit  # noqa: E402
import constellation  # noqa: E402
from verification.runtime import verify_pins  # noqa: E402
from verification.source import extractor, verify_sources  # noqa: E402

UNTESTED = json.loads((ROOT / "compat/untested.json").read_text())
FOLLOWUPS = ROOT / "data/followups.json"
SIZE_RULES = json.loads((ROOT / "data/size-rules.json").read_text())
# Tested packages outside npm, limited to the repository that publishes them.
CRATES = {
    "anza-xyz/agave": "agave-transaction-view",
    "anza-xyz/solana-sdk": "solana-transaction",
}
# Projects that tag their releases in Git, with the text after the version.
TAGS = {
    "firedancer-io/firedancer": "",
    "harmonic/samba": "-harmonic",
    "jito-foundation/firebam": "",
    "kevinheavey/solders": "",
    "solana-foundation/kora": "",
    "solana-foundation/solana-go": "",
    "solana-foundation/surfpool": "",
    "trustwallet/wallet-core": "",
    "sava-software/sava": "",
    "solana-mobile/web3-core": "",
}
# Tested with the npm library version they lock. verify_pins notices when that lock changes.
LOCKED = {"solayer-labs/solayer-cli"}
MANIFESTS = ("package.json", "Cargo.toml", "Cargo.lock", "go.mod", "pnpm-lock.yaml", "yarn.lock", "package-lock.json", "bun.lock")


def results(row):
    return {k: (c["status"], c["points"]) for k, c in row["checks"].items()}


def changes(old, new):
    """Describe each check whose result moved."""
    before, after = results(old), results(new)
    moves = [
        f"{key}: {before.get(key, ('none', 0))[0]} to {after[key][0]}"
        for key in after
        if before.get(key) != after[key]
    ]
    # A lone send scores nothing, but it decides whether a row counts in the Constellation average.
    if old.get("no_client", False) != new.get("no_client", False):
        moves.append("sending code: " + ("found to none" if new.get("no_client") else "none to found"))
    return moves


def head(row):
    """The current tip of the scanned branch. None means that GitHub no longer serves it."""
    run = subprocess.run(
        ["git", "ls-remote", f"https://github.com/{row['repo']}.git", f"refs/heads/{row['default_branch']}"],
        capture_output=True, text=True, timeout=60,
        env={**os.environ, "GIT_TERMINAL_PROMPT": "0"},
    )
    # GitHub asks for a login when a repository is gone. Any other failure may be temporary.
    if run.returncode and not re.search(r"not found|could not read Username", run.stderr, re.I):
        raise RuntimeError(run.stderr.strip() or "git ls-remote failed")
    return run.stdout.split()[0] if run.stdout.strip() else None


def library_versions(root, commit, package):
    """Every version of a library that a commit's manifests and lockfiles name."""
    name = rf"(?<![\w@-])(?<![\w-]/){re.escape(package)}"
    run = subprocess.run(
        ["git", "-C", str(root), "grep", "-hI", "-A2", "-F", package, commit, "--",
         *(f":(glob)**/{m}" for m in MANIFESTS)],
        capture_output=True, text=True, timeout=300,
    )
    if run.returncode > 1:
        raise RuntimeError(run.stderr.strip() or "git grep failed")
    version = r"[\^~=v> ]*(\d+)\.(\d+)\.(\d+)(?!\d|-[0-9A-Za-z])"  # stable releases only
    patterns = (
        rf"{name}@(?:npm:)?{version}",  # pnpm, yarn and bun lockfiles
        rf"{name}@[^\n]*:\n\s+version:? \"?{version}",  # the release that yarn resolved
        rf"{name}[\"']?\s*[:=]\s*(?:\{{\s*version\s*=\s*)?[\"']?{version}",  # package.json and Cargo.toml
        rf"name = \"{name}\"\nversion = \"{version}",  # Cargo.lock
        rf"node_modules/{re.escape(package)}\": \{{\s*\"version\": \"{version}",  # package-lock.json
        rf"/{re.escape(package)} {version}",  # go.mod
    )
    return {tuple(map(int, m)) for p in patterns for m in re.findall(p, run.stdout)}


def library_moved(repo, root):
    """Say so when a project now uses a newer release of the library behind its V2 answer."""
    claim = next((c for r, c in UNTESTED.items() if r.lower() == repo.lower()), {})
    if not (library := claim.get("library")):
        return None
    git = ["git", "-C", str(root)]
    subprocess.run(
        [*git, "fetch", "--quiet", "--depth", "1", "origin", claim["commit"]],
        check=True, capture_output=True, text=True, timeout=300,
    )
    before, after = (library_versions(root, c, library["package"]) for c in (claim["commit"], "HEAD"))
    # Go names an untagged build after its commit, as in 1.23.1-0.20260904133908-937b5507386a.
    tested = tuple(map(int, library["version"].split("-")[0].split(".")))
    if added := {v for v in after - before if v > tested}:
        return f"It now uses {library['package']} {'.'.join(map(str, max(added)))}. We tested {library['version']}"
    return None


def scan_pq(item, binary):
    with tempfile.TemporaryDirectory(prefix="rescan-pq-") as directory:
        root = Path(directory)
        row = audit.score_checkout(item, root)
        row["source_check"] = verify_sources(binary, root, "scoreboard", row)
        try:
            verify_pins(row["repo"], root)
        except (ValueError, OSError) as error:
            return row, str(error).split(". Update")[0]
        try:
            retest = library_moved(row["repo"], root)
        except (RuntimeError, OSError, subprocess.SubprocessError):
            # Without an answer the row must wait, but its scan is still good.
            retest = "The library behind its V2 answer could not be compared"
        return row, retest


def newer(latest, tested):
    def key(version):
        return tuple(map(int, version.split(".")))

    plain = re.compile(r"\d+\.\d+\.\d+\Z")
    return bool(plain.match(latest) and plain.match(tested) and key(latest) > key(tested))


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "solpq-rescan"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def latest_tag(repo, suffix):
    """The highest stable version among a repository's Git tags."""
    run = subprocess.run(
        ["git", "ls-remote", "--tags", "--refs", f"https://github.com/{repo}.git"],
        check=True, capture_output=True, text=True, timeout=60,
        env={**os.environ, "GIT_TERMINAL_PROMPT": "0"},
    )
    found = re.findall(rf"refs/tags/v?(\d+)\.(\d+)\.(\d+){re.escape(suffix)}$", run.stdout, re.M)
    if not found:
        raise RuntimeError("No release tags found")
    return ".".join(map(str, max(tuple(map(int, f)) for f in found)))


def release(row):
    """A stable release newer than the one we tested, if any."""
    test = row.get("runtime_evidence")
    if not test or row["repo"] in LOCKED:
        return None
    if crate := CRATES.get(row["repo"]):
        latest = fetch(f"https://crates.io/api/v1/crates/{crate}")["crate"]["max_stable_version"]
    elif test["package"].startswith("@") or test["package"] in {"gill", "helius-sdk", "jito-ts", "micro-sol-signer"}:
        latest = fetch(f"https://registry.npmjs.org/{test['package'].replace('/', '%2F')}/latest")["version"]
    elif row["repo"] in TAGS:
        latest = latest_tag(row["repo"], TAGS[row["repo"]])
    else:
        return None
    if newer(latest, test["version"]):
        return f"{test['package']} {latest} is out. We tested {test['version']}."
    return None


def client_release(rule):
    """A stable validator release newer than the one whose ranking code we read, if any."""
    run = subprocess.run(
        ["gh", "api", f"repos/{rule['repo']}/releases?per_page=100", "--jq", ".[] | select(.draft or .prerelease | not) | .tag_name"],
        check=True, capture_output=True, text=True, timeout=60,
    )
    found = re.findall(rf"^(?:release/)?v?(\d+)\.(\d+)\.(\d+){re.escape(rule['tag_suffix'])}(?:\.\d+)?$", run.stdout, re.M)
    if not found:
        raise RuntimeError("No stable releases found")
    latest = ".".join(map(str, max(tuple(map(int, f)) for f in found)))
    if newer(latest, rule["release"]):
        return f"{rule['name']} {latest} is out. We read the ranking code of {rule['release']}. Update data/size-rules.json."
    return None


def attempt(pool, work, rows, problems, what):
    """Run work on every row. A failure is reported and never replaces a saved result."""
    jobs = {pool.submit(work, row): row for row in rows}
    for job in concurrent.futures.as_completed(jobs):
        row = jobs[job]
        try:
            yield row, job.result()
        except Exception as error:  # noqa: BLE001
            detail = (getattr(error, "stderr", None) or str(error)).strip().splitlines()
            problems.append(f"{row['repo']}: {what} failed. {(detail or ['No details'])[-1][:200]}")


def report(changed, held, followups, problems, moved, total):
    lines = [f"{moved} of {total} repositories have commits newer than their row.", ""]
    if changed:
        lines += ["### Changed results", ""]
        for index, old, new, moves in sorted(changed, key=lambda c: (c[1]["repo"].lower(), c[0])):
            lines.append(
                f"- [{old['repo']}](https://github.com/{old['repo']}/compare/{old['short_sha']}...{new['short_sha']}) "
                f"({index}) {old['score']}/{old.get('max_score', 100)} to {new['score']}/{new.get('max_score', 100)}: {', '.join(moves)}"
            )
            if index == "pq" and (old.get("no_reader") or old.get("untested_reason")):
                lines.append("  - Its V2 note covered the old commit. Read the new code and update `compat/`.")
        lines.append("")
    if held:
        lines += ["### Waiting for a new V2 test", "", "The V2 result covers only the old commit, so these rows keep it.", ""]
        lines += [f"- {row['repo']}: {', '.join(moves)}" for row, moves in held] + [""]
    if followups:
        lines += ["### Needs a person", "", *[f"- {f['repo']}: {f['reason']}" for f in followups], ""]
    if problems:
        lines += ["### Not checked", "", *[f"- {p}" for p in sorted(problems)], ""]
    lines.append("Check each change against the source before merging.")
    if run := os.environ.get("GITHUB_RUN_ID"):
        lines += ["", f"The repository checks do not run on this pull request. The scan ran the scanner checks [here](https://github.com/{os.environ['GITHUB_REPOSITORY']}/actions/runs/{run}). The site checks run after the merge."]
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, required=True, help="Write the summary as Markdown")
    parser.add_argument("--repo", action="append", help="Limit to these indexed repositories")
    args = parser.parse_args()

    now = datetime.now(timezone.utc)
    pq = json.loads((audit.DATA_DIR / "scoreboard.json").read_text())["repos"]
    con = json.loads((audit.DATA_DIR / "constellation.json").read_text())["repos"]
    items = {item[1].lower(): item for item in audit.REPOS}
    if {r["repo"].lower() for r in pq} != set(items):
        raise SystemExit("The repository list changed. Run audit.py --missing first.")
    selected = [r for r in pq if not args.repo or r["repo"] in args.repo]
    con_rows = {r["repo"].lower(): r for r in con}
    problems, changed, held, followups = [], [], [], []
    binary = extractor()

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        heads = {row["repo"]: sha for row, sha in attempt(pool, head, selected, problems, "Branch lookup")}
        for row, found in attempt(pool, release, selected, problems, "Release lookup"):
            if found:
                followups.append({"repo": row["repo"], "reason": found})
        rules = [r for r in SIZE_RULES if not args.repo or r["repo"] in args.repo]
        for rule, found in attempt(pool, client_release, rules, problems, "Client release lookup"):
            if found:
                followups.append({"repo": rule["repo"], "reason": found})
    for row in selected:
        if row["repo"] in heads and heads[row["repo"]] is None and not row.get("source_note"):
            followups.append({"repo": row["repo"], "reason": f"GitHub no longer serves branch {row['default_branch']}."})
    moved = [r for r in selected if heads.get(r["repo"]) not in (None, r["head_sha"])]
    moved_con = [
        c for r in selected
        if (c := con_rows.get(r["repo"].lower())) and heads.get(r["repo"]) not in (None, c["head_sha"])
    ]

    fresh_pq, fresh_con = {}, {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for row, (new, retest) in attempt(
            pool, lambda r: scan_pq(items[r["repo"].lower()], binary), moved, problems, "Scan"
        ):
            if retest:
                followups.append({"repo": row["repo"], "reason": retest.removeprefix(row["repo"] + ": ") + "."})
            moves = changes(row, new)
            if moves and not retest and (
                (
                    (row.get("no_reader") or row.get("library_test"))
                    and not any(new.get(k) for k in ("no_reader", "untested_reason", "runtime_evidence"))
                )
                or (row.get("tx_lifecycle") and not new.get("tx_lifecycle") and not new.get("runtime_evidence"))
            ):
                # These claims set the row's limit and cover one commit. Without them the score would jump.
                # Once a person covers the new commit with a claim or a V2 test, the new scan carries it.
                retest = f"A check changed: {', '.join(moves)}. Read the new code and update compat"
                followups.append({"repo": row["repo"], "reason": retest + "."})
            if moves and retest:
                # A saved V2 result does not cover a changed reader.
                held.append((row, moves))
            elif moves:
                fresh_pq[row["repo"]] = new
                changed.append(("pq", row, new, moves))
        for row, new in attempt(
            pool, lambda r: constellation.scan_repo(r, None, binary), moved_con, problems, "Constellation scan"
        ):
            if not new["files_scanned"]:
                problems.append(f"{row['repo']}: Constellation scan found no files")
            elif moves := changes(row, new):
                fresh_con[row["repo"]] = new
                changed.append(("Constellation", row, new, moves))

    # A failed lookup says nothing new, so the last known entries for that repository stay.
    failed = {p.split(":", 1)[0] for p in problems}
    seen = {(f["repo"], f["reason"]) for f in followups}
    if FOLLOWUPS.exists():
        followups += [f for f in json.loads(FOLLOWUPS.read_text()) if f["repo"] in failed and (f["repo"], f["reason"]) not in seen]
    followups.sort(key=lambda f: (f["repo"].lower(), f["reason"]))
    problems.sort()
    args.report.write_text(report(changed, held, followups, problems, len(moved), len(selected)), encoding="utf-8")
    print(args.report.read_text())
    if len(problems) > max(5, len(selected) // 10):
        raise SystemExit(f"{len(problems)} lookups or scans failed. Nothing was saved.")
    if fresh_pq:
        audit.write_reports([fresh_pq.get(r["repo"], r) for r in pq], now)
    if fresh_con:
        constellation.write_report([fresh_con.get(r["repo"], r) for r in con], audit.DATA_DIR / "constellation.json", now)
    if not args.repo:
        FOLLOWUPS.write_text(json.dumps(followups, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
