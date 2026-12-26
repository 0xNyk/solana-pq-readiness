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
BASE_DIR = ROOT
DEFAULT_MAX_AGE_DAYS = 14
FRESHNESS_DATASETS = (
    ("V2 runtime results", "compat/results.json", "tested_at"),
    ("12 KiB boundary probes", "compat/boundaries.json", "tested_at"),
    ("Mainnet exposure", "public/mainnet-exposure.json", "programs_verified_at_utc"),
    ("Mainnet replay blocks", "replay/blocks.json", "collected_at"),
    ("Scoreboard snapshot", "data/scoreboard.json", "generated_at"),
)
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
    if "revision" in rule and (type(rule["revision"]) is not int or rule["revision"] < 0):
        raise ValueError("Validator revision must be a non-negative integer")
    run = subprocess.run(
        ["gh", "api", f"repos/{rule['repo']}/releases?per_page=100", "--jq", ".[] | select(.draft or .prerelease | not) | .tag_name"],
        check=True, capture_output=True, text=True, timeout=60,
    )
    # A vendor may ship multiple scheduler builds against one base release.
    # An unnumbered tag precedes revision zero. Compare numbers, not tag text.
    pattern = re.compile(rf"(?:release/)?v?(\d+)\.(\d+)\.(\d+){re.escape(rule['tag_suffix'])}(?:\.(\d+))?")
    releases = []
    for tag in run.stdout.splitlines():
        if match := pattern.fullmatch(tag):
            major, minor, patch, revision = match.groups()
            releases.append(((int(major), int(minor), int(patch), int(revision or -1)), tag))
    if not releases:
        raise RuntimeError("No stable releases found")
    latest, tag = max(releases)
    reviewed = (*map(int, rule["release"].split(".")), rule.get("revision", -1))
    if latest > reviewed:
        version = ".".join(map(str, latest[:3]))
        previous = rule["release"] + rule["tag_suffix"]
        if "revision" in rule:
            previous += f".{rule['revision']}"
        return (
            f"{rule['name']} {version} is out ({tag}). We read the ranking code of {previous}. "
            "Update data/size-rules.json."
        )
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


def _parse_timestamp(value):
    """Parse an ISO-8601 timestamp string into a UTC-aware datetime, or None."""
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        parsed = datetime.fromisoformat(value.strip())
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def check_freshness(base_dir=None, now=None, max_age_days=DEFAULT_MAX_AGE_DAYS):
    """Audit dataset timestamps locally and flag entries older than max_age_days."""
    if max_age_days < 0:
        raise ValueError("max_age_days must be >= 0")
    root = Path(BASE_DIR if base_dir is None else base_dir)
    ref_now = now if now is not None else datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)
    else:
        ref_now = ref_now.astimezone(timezone.utc)

    results_list = []
    for name, rel_path, field in FRESHNESS_DATASETS:
        path = root / rel_path
        if not path.exists():
            results_list.append({
                "name": name,
                "path": rel_path,
                "timestamp": None,
                "age_days": None,
                "stale": True,
                "error": "file missing",
            })
            continue
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            results_list.append({
                "name": name,
                "path": rel_path,
                "timestamp": None,
                "age_days": None,
                "stale": True,
                "error": f"unreadable JSON: {exc}",
            })
            continue
        if not isinstance(payload, dict):
            results_list.append({
                "name": name,
                "path": rel_path,
                "timestamp": None,
                "age_days": None,
                "stale": True,
                "error": "JSON root is not an object",
            })
            continue
        raw_ts = payload.get(field)
        parsed = _parse_timestamp(raw_ts)
        if parsed is None:
            results_list.append({
                "name": name,
                "path": rel_path,
                "timestamp": raw_ts if isinstance(raw_ts, str) else None,
                "age_days": None,
                "stale": True,
                "error": f"missing or invalid {field!r}",
            })
            continue
        raw_age_days = (ref_now - parsed).total_seconds() / 86400.0
        rounded_age = round(raw_age_days, 1)
        if rounded_age == 0.0:
            rounded_age = 0.0
        results_list.append({
            "name": name,
            "path": rel_path,
            "timestamp": raw_ts,
            "age_days": rounded_age,
            "stale": raw_age_days > max_age_days,
        })
    return results_list


def format_freshness_text(datasets, max_age_days=DEFAULT_MAX_AGE_DAYS):
    """Render check_freshness() output as a concise plain-text summary."""
    stale_count = sum(1 for d in datasets if d["stale"])
    lines = [
        f"SolPQ Data Freshness (max_age_days={max_age_days}): "
        f"{stale_count} of {len(datasets)} datasets stale"
    ]
    for item in datasets:
        status = "STALE" if item["stale"] else "FRESH"
        if item["age_days"] is None:
            detail = item.get("error") or "missing timestamp"
            if item["timestamp"]:
                detail = f"{detail} ({item['timestamp']})"
            lines.append(f"- [{status}] {item['name']} ({item['path']}): {detail}")
        else:
            lines.append(
                f"- [{status}] {item['name']} ({item['path']}): "
                f"{item['timestamp']} ({item['age_days']:.1f}d old)"
            )
    return "\n".join(lines) + "\n"


def report(changed, held, followups, problems, moved, total, freshness=None, max_age_days=DEFAULT_MAX_AGE_DAYS):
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
    stale_datasets = [d for d in (freshness or []) if d.get("stale")]
    if stale_datasets:
        lines += ["### Data freshness", ""]
        for item in stale_datasets:
            if item["age_days"] is None:
                detail = item.get("error") or "missing or invalid timestamp"
                lines.append(f"- {item['name']} (`{item['path']}`): {detail}.")
            else:
                lines.append(
                    f"- {item['name']} (`{item['path']}`): last updated `{item['timestamp']}` "
                    f"({item['age_days']:.1f} days old; threshold {max_age_days} days)."
                )
        lines.append("")
    lines.append("Check each change against the source before merging.")
    if run := os.environ.get("GITHUB_RUN_ID"):
        lines += ["", f"The repository checks do not run on this pull request. The scan ran the scanner checks [here](https://github.com/{os.environ['GITHUB_REPOSITORY']}/actions/runs/{run}). The site checks run after the merge."]
    return "\n".join(lines) + "\n"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, help="Write the summary as Markdown")
    parser.add_argument("--repo", action="append", help="Limit to these indexed repositories")
    parser.add_argument(
        "--check-freshness",
        action="store_true",
        help="Audit dataset freshness locally without calling GitHub API",
    )
    parser.add_argument(
        "--max-age-days",
        type=int,
        default=DEFAULT_MAX_AGE_DAYS,
        help=f"Maximum dataset age in days before flagging as stale (default: {DEFAULT_MAX_AGE_DAYS})",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Emit JSON output (used with --check-freshness)",
    )
    args = parser.parse_args(argv)

    if args.max_age_days < 0:
        parser.error("--max-age-days must be >= 0")

    now = datetime.now(timezone.utc)
    if args.check_freshness:
        datasets = check_freshness(base_dir=BASE_DIR, now=now, max_age_days=args.max_age_days)
        if args.json:
            payload = {
                "checked_at": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "max_age_days": args.max_age_days,
                "stale_count": sum(1 for d in datasets if d["stale"]),
                "datasets": datasets,
            }
            sys.stdout.write(json.dumps(payload, indent=2) + "\n")
        else:
            sys.stdout.write(format_freshness_text(datasets, max_age_days=args.max_age_days))
        return 0

    if args.report is None:
        parser.error("the following arguments are required: --report")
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
    freshness = check_freshness(base_dir=BASE_DIR, now=now, max_age_days=args.max_age_days)
    args.report.write_text(
        report(
            changed,
            held,
            followups,
            problems,
            len(moved),
            len(selected),
            freshness=freshness,
            max_age_days=args.max_age_days,
        ),
        encoding="utf-8",
    )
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
