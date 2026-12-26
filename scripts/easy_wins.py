#!/usr/bin/env python3
"""Prioritize highest-impact unclaimed post-quantum source fixes across indexed repositories.

Reads data/scoreboard.json (including its open_prs list) and compat/untested.json,
excludes repositories with an open PQ PR by default, computes both actionable source
point gains (excluding the PQ-gated +5 on crypto_assumptions unless --include-pq-crypto
is passed) and immediately visible published score gains (accounting for the 30/100
ceiling on repositories whose V2 runtime or upstream library failed), and outputs a
terminal table, Markdown table, or JSON report.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SCOREBOARD = ROOT / "data" / "scoreboard.json"
DEFAULT_UNTESTED = ROOT / "compat" / "untested.json"

CHECK_KEYS = (
    "off_curve",
    "wire_limit",
    "txv2_config",
    "crypto_assumptions",
    "sdk_readiness",
)
TRACK_CHOICES = ("all", "runtime", "source")
MAX_SOURCE_POINTS = 50
MAX_SOURCE_ONLY_POINTS = 100
CAP_SCORE = 30
SOURCE_ONLY_CAP_SCORE = 60
MIN_LIBRARY_FIXTURES = 4
PQ_GATED_CHECK = "crypto_assumptions"
PQ_GATED_POINTS = 5
SOURCE_ONLY_PQ_GATED_POINTS = 10
BREAKAGE_CHECKS = ("off_curve", "wire_limit", "crypto_assumptions")


def load_open_prs(
    scoreboard: dict[str, Any],
    open_prs_path: Path | None = None,
) -> dict[str, list[dict[str, Any]]]:
    """Return open PQ PRs grouped by lowercased owner/repo."""
    if open_prs_path is not None:
        raw = json.loads(open_prs_path.read_text(encoding="utf-8"))
        entries = raw.get("open_prs", []) if isinstance(raw, dict) else raw
    else:
        entries = scoreboard.get("open_prs", [])

    by_repo: dict[str, list[dict[str, Any]]] = {}
    for pr in entries:
        if not isinstance(pr, dict):
            continue
        repo = pr.get("repo")
        if not repo:
            continue
        by_repo.setdefault(repo.lower(), []).append(
            {
                "number": pr.get("number"),
                "title": pr.get("title", ""),
                "status": pr.get("status", "OPEN"),
                "url": pr.get("url", ""),
            }
        )
    return by_repo


def load_untested(untested_path: Path | None = None) -> dict[str, dict[str, Any]]:
    """Return compat/untested.json entries keyed by lowercased owner/repo."""
    if untested_path is None or not untested_path.exists():
        return {}
    raw = json.loads(untested_path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        return {}
    return {repo.lower(): entry for repo, entry in raw.items() if isinstance(entry, dict)}


def is_library_blocked(repo: dict[str, Any]) -> bool:
    """Match verification/Scores.lean libraryUnread: fixtures >= 4 and passed == 0."""
    lib = repo.get("library_test")
    if not isinstance(lib, dict):
        return False
    passed = lib.get("passed")
    fixtures = lib.get("fixtures", 0)
    return (
        type(passed) is int
        and passed == 0
        and type(fixtures) is int
        and fixtures >= MIN_LIBRARY_FIXTURES
    )


def blocker_description(repo: dict[str, Any]) -> str | None:
    """Describe why a repository is capped at CAP_SCORE/100, or None if uncapped."""
    if repo.get("runtime_status") == "FAILED":
        ev = repo.get("runtime_evidence")
        if isinstance(ev, dict) and ev.get("package"):
            version = ev.get("version")
            pkg = f"{ev['package']} {version}".strip() if version else ev["package"]
            return f"V2 runtime failed ({pkg})"
        return "V2 runtime failed"
    if is_library_blocked(repo):
        lib = repo["library_test"]
        pkg = lib.get("package", "upstream library")
        version = lib.get("version", "")
        label = f"{pkg} {version}".strip() if version else pkg
        return f"upstream library {label}"
    return None


def analyze_repo(
    repo: dict[str, Any],
    open_prs_by_repo: dict[str, list[dict[str, Any]]],
    untested_by_repo: dict[str, dict[str, Any]],
    *,
    include_pq_crypto: bool = False,
) -> dict[str, Any]:
    """Compute unclaimed source point gains and score visibility for one repository."""
    slug = repo["repo"]
    slug_key = slug.lower()
    checks = repo.get("checks", {})
    source_only = bool(repo.get("source_only"))
    max_source_points = MAX_SOURCE_ONLY_POINTS if source_only else MAX_SOURCE_POINTS
    pq_step = SOURCE_ONLY_PQ_GATED_POINTS if source_only else PQ_GATED_POINTS

    source_points = repo.get("source_points")
    if source_points is None:
        raw_src = int(repo.get("source_score", 0))
        source_points = raw_src if source_only else raw_src // 2
    source_points = int(source_points)
    current_score = int(repo.get("score", source_points))

    check_breakdown: dict[str, dict[str, Any]] = {}
    check_gains: dict[str, int] = {}
    failing_checks: list[str] = []
    partial_checks: list[str] = []
    pq_gated_gain = 0

    for key in CHECK_KEYS:
        item = checks.get(key)
        if not isinstance(item, dict):
            continue
        status = item.get("status", "PASS")
        raw_points = int(item.get("points", 20))
        full_gain = max(0, 20 - raw_points) if source_only else max(0, (20 - raw_points) // 2)
        if status == "FAIL":
            failing_checks.append(key)
        elif status == "PARTIAL":
            partial_checks.append(key)

        if key == PQ_GATED_CHECK and full_gain > 0:
            # Scores.lean proves full credit on crypto_assumptions requires ML-DSA/PQ
            # primitives (PARTIAL -> PASS is PQ-gated; FAIL -> PARTIAL is non-PQ).
            check_pq_gated = min(pq_step, full_gain)
            pq_gated_gain += check_pq_gated
            actionable_gain = full_gain if include_pq_crypto else max(0, full_gain - check_pq_gated)
        else:
            actionable_gain = full_gain

        if actionable_gain > 0:
            check_gains[key] = actionable_gain
            check_breakdown[key] = {
                "status": status,
                "points": raw_points,
                "gain": actionable_gain,
                "summary": item.get("summary", ""),
                "fix": item.get("fix", ""),
            }

    total_source_gap = max(0, max_source_points - source_points)
    potential_source_gain = (
        total_source_gap if include_pq_crypto else max(0, total_source_gap - pq_gated_gain)
    )
    if source_only:
        blocker = None
        capped = False
        # Fixing actionable checks clears any breakage FAIL (off_curve, wire_limit, or
        # crypto_assumptions FAIL -> PARTIAL), lifting the 60/100 source-only cap as well.
        has_breakage_fail = any(
            isinstance(checks.get(k), dict) and checks[k].get("status") == "FAIL"
            for k in BREAKAGE_CHECKS
        )
        projected = (
            source_points + potential_source_gain
            if potential_source_gain > 0 or not has_breakage_fail
            else min(SOURCE_ONLY_CAP_SCORE, source_points)
        )
        immediately_visible_gain = max(0, projected - current_score)
    else:
        blocker = blocker_description(repo)
        capped = blocker is not None
        if capped:
            immediately_visible_gain = max(
                0, min(CAP_SCORE, source_points + potential_source_gain) - current_score
            )
        else:
            immediately_visible_gain = potential_source_gain

    if not capped:
        visibility = "immediate"
    elif immediately_visible_gain > 0:
        visibility = "partial_cap"
    else:
        visibility = "capped"

    open_prs = open_prs_by_repo.get(slug_key, [])
    untested_entry = untested_by_repo.get(slug_key)
    untested_label = (
        untested_entry.get("label")
        if untested_entry
        and untested_entry.get("commit") is not None
        and repo.get("head_sha") == untested_entry.get("commit")
        else None
    )

    return {
        "repo": slug,
        "name": repo.get("name", slug),
        "url": repo.get("url", f"https://github.com/{slug}"),
        "category": repo.get("category", ""),
        "language": repo.get("language", ""),
        "stars": int(repo.get("stars", 0)),
        "score": current_score,
        "source_points": source_points,
        "max_source_points": max_source_points,
        "source_only": source_only,
        "track": "source" if source_only else "runtime",
        "runtime_status": repo.get("runtime_status", "UNTESTED"),
        "potential_source_gain": potential_source_gain,
        "pq_gated_gain": pq_gated_gain,
        "immediately_visible_gain": immediately_visible_gain,
        "projected_score": current_score + immediately_visible_gain,
        "capped": capped,
        "visibility": visibility,
        "blocker": blocker,
        "untested_label": untested_label,
        "has_open_pr": bool(open_prs),
        "open_prs": open_prs,
        "failing_checks": failing_checks,
        "partial_checks": partial_checks,
        "check_gains": check_gains,
        "checks": check_breakdown,
    }


def select_easy_wins(
    scoreboard: dict[str, Any],
    *,
    open_prs_by_repo: dict[str, list[dict[str, Any]]] | None = None,
    untested_by_repo: dict[str, dict[str, Any]] | None = None,
    min_gain: int = 10,
    check: str | None = None,
    category: str | None = None,
    track: str = "all",
    unblocked_only: bool = False,
    include_open_prs: bool = False,
    include_pq_crypto: bool = False,
    sort_by: str = "gain",
    limit: int = 25,
) -> dict[str, Any]:
    """Filter, rank, and slice easy-win candidates from a scoreboard snapshot."""
    if check is not None and check not in CHECK_KEYS:
        raise ValueError(f"Unknown check {check!r}; expected one of {', '.join(CHECK_KEYS)}")
    if track not in TRACK_CHOICES:
        raise ValueError(f"Unknown track {track!r}; expected one of {', '.join(TRACK_CHOICES)}")
    if sort_by not in ("gain", "stars"):
        raise ValueError(f"Unknown sort {sort_by!r}; expected 'gain' or 'stars'")
    if min_gain < 0:
        raise ValueError("--min-gain must be >= 0")
    if limit < 0:
        raise ValueError("--limit must be >= 0")

    prs_map = open_prs_by_repo if open_prs_by_repo is not None else load_open_prs(scoreboard)
    ut_map = untested_by_repo if untested_by_repo is not None else {}

    repos = scoreboard.get("repos", [])
    analyzed = [
        analyze_repo(r, prs_map, ut_map, include_pq_crypto=include_pq_crypto) for r in repos
    ]

    excluded_open_prs = 0
    matched: list[dict[str, Any]] = []
    cat_needle = category.casefold() if category else None

    for item in analyzed:
        if item["potential_source_gain"] <= 0:
            continue
        if track == "runtime" and item["source_only"]:
            continue
        if track == "source" and not item["source_only"]:
            continue
        if check is not None and check not in item["check_gains"]:
            continue
        if cat_needle is not None and cat_needle not in item["category"].casefold():
            continue
        if unblocked_only:
            if item["immediately_visible_gain"] <= 0 or item["immediately_visible_gain"] < min_gain:
                continue
        elif item["potential_source_gain"] < min_gain:
            continue
        if item["has_open_pr"] and not include_open_prs:
            excluded_open_prs += 1
            continue
        matched.append(item)

    if sort_by == "stars":
        matched.sort(
            key=lambda e: (
                -e["stars"],
                -e["immediately_visible_gain"],
                -e["potential_source_gain"],
                e["repo"].lower(),
                e["repo"],
            )
        )
    else:
        matched.sort(
            key=lambda e: (
                -e["immediately_visible_gain"],
                -e["potential_source_gain"],
                -e["stars"],
                e["repo"].lower(),
                e["repo"],
            )
        )

    shown = matched[:limit] if limit > 0 else matched
    return {
        "audit_date": scoreboard.get("audit_date", ""),
        "total_indexed": len(repos),
        "excluded_open_prs": excluded_open_prs,
        "matched": len(matched),
        "shown": len(shown),
        "filters": {
            "min_gain": min_gain,
            "check": check,
            "category": category,
            "track": track,
            "unblocked_only": unblocked_only,
            "include_open_prs": include_open_prs,
            "include_pq_crypto": include_pq_crypto,
            "sort": sort_by,
            "limit": limit,
        },
        "items": shown,
    }


def _format_checks(item: dict[str, Any], *, markdown: bool = False) -> str:
    parts = []
    for key in CHECK_KEYS:
        gain = item["check_gains"].get(key)
        if not gain:
            continue
        label = f"`{key}`" if markdown else key
        parts.append(f"{label} (+{gain})")
    return ", ".join(parts)


def _format_visibility(item: dict[str, Any]) -> str:
    if item["visibility"] == "immediate":
        return f"Immediate ({item['score']}->{item['projected_score']})"
    if item["visibility"] == "partial_cap":
        return (
            f"Partial cap ({item['score']}->{item['projected_score']}; "
            f"capped at {CAP_SCORE}: {item['blocker']})"
        )
    return f"Capped at {CAP_SCORE}/100 ({item['blocker']})"


def _escape_md(text: str) -> str:
    cleaned = " ".join(text.replace("\r", " ").replace("\n", " ").split())
    return (
        cleaned.replace("\\", "\\\\")
        .replace("|", "\\|")
        .replace("[", "\\[")
        .replace("]", "\\]")
    )


def _sanitize_md_url(url: str) -> str:
    return (
        url.strip()
        .replace("\r", "")
        .replace("\n", "")
        .replace(" ", "%20")
        .replace("(", "%28")
        .replace(")", "%29")
        .replace("|", "%7C")
    )


def render_markdown(report: dict[str, Any]) -> str:
    """Format easy-win results as a copy-pasteable GitHub Markdown table."""
    f = report["filters"]
    track = f.get("track", "all")
    show_track_col = track == "all"
    bits = [
        f"track: {track}",
        f"min gain >= +{f['min_gain']}",
        f"sort: {f['sort']}",
    ]
    if f["check"]:
        bits.append(f"check: `{f['check']}`")
    if f["category"]:
        bits.append(f"category: {_escape_md(f['category'])}")
    if f["unblocked_only"]:
        bits.append("unblocked only")
    if f.get("include_pq_crypto"):
        bits.append("including PQ-gated crypto (+5 Track 1 / +10 Track 2)")
    if f["include_open_prs"]:
        bits.append("including open PRs")
    else:
        bits.append(f"excluded {report['excluded_open_prs']} matching repos with open PRs")

    header = (
        f"Showing {report['shown']} of {report['matched']} easy-win repositories "
        f"(out of {report['total_indexed']} indexed; {'; '.join(bits)})."
    )
    if not report["items"]:
        return header + "\n\nNo repositories matched the selected filters.\n"

    if show_track_col:
        lines = [
            header,
            "",
            "| # | Repository | Track | Stars | Score | Immediate | Potential | Checks to fix | Visibility |",
            "| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |",
        ]
    else:
        lines = [
            header,
            "",
            "| # | Repository | Stars | Score | Immediate | Potential | Checks to fix | Visibility |",
            "| --- | --- | ---: | ---: | ---: | ---: | --- | --- |",
        ]
    for idx, item in enumerate(report["items"], start=1):
        repo_link = f"[{_escape_md(item['repo'])}]({_sanitize_md_url(item['url'])})"
        if item["has_open_pr"]:
            repo_link += " *(open PR)*"
        checks_str = _escape_md(_format_checks(item, markdown=True))
        vis_str = _escape_md(_format_visibility(item))
        track_cell = f" {item['track']} |" if show_track_col else ""
        lines.append(
            f"| {idx} | {repo_link} |{track_cell} {item['stars']:,} | {item['score']} "
            f"| +{item['immediately_visible_gain']} | +{item['potential_source_gain']} "
            f"| {checks_str} | {vis_str} |"
        )
    return "\n".join(lines) + "\n"


def render_text(report: dict[str, Any]) -> str:
    """Format easy-win results as an aligned plain-text terminal table."""
    f = report["filters"]
    track = f.get("track", "all")
    show_track_col = track == "all"
    scope = f"track={track} "
    scope += f"check={f['check']} " if f["check"] else ""
    scope += f"category={f['category']!r} " if f["category"] else ""
    scope += "unblocked-only " if f["unblocked_only"] else ""
    scope += "include-pq-crypto " if f.get("include_pq_crypto") else ""
    pr_note = (
        "including open PRs"
        if f["include_open_prs"]
        else f"excluding {report['excluded_open_prs']} matching repos with open PRs"
    )
    lines = [
        f"SolPQ Easy Wins ({report['audit_date']}) — "
        f"{report['shown']} of {report['matched']} matches "
        f"({report['total_indexed']} indexed, {scope}min_gain>={f['min_gain']}, {pr_note})",
    ]
    if not report["items"]:
        lines.append("No repositories matched the selected filters.")
        return "\n".join(lines) + "\n"

    repo_w = max(len("Repository"), *(len(i["repo"]) for i in report["items"]))
    track_hdr = f"  {'Track':<7}" if show_track_col else ""
    lines.append(
        f"{'#':>3}  {'Repository':<{repo_w}}{track_hdr}  {'Stars':>6}  {'Score':>5}  "
        f"{'Imm':>4}  {'Pot':>4}  {'Visibility':<14}  Checks to fix"
    )
    lines.append("-" * (repo_w + (79 if show_track_col else 70)))
    for idx, item in enumerate(report["items"], start=1):
        vis_tag = {
            "immediate": f"ok ({item['score']}->{item['projected_score']})",
            "partial_cap": f"cap{CAP_SCORE} ({item['score']}->{CAP_SCORE})",
            "capped": f"capped@{CAP_SCORE}",
        }[item["visibility"]]
        pr_suffix = " [open PR]" if item["has_open_pr"] else ""
        checks_str = _format_checks(item, markdown=False)
        blocker_suffix = f"  [{item['blocker']}]" if item["blocker"] else ""
        track_col = f"  {item['track']:<7}" if show_track_col else ""
        lines.append(
            f"{idx:>3}  {item['repo']:<{repo_w}}{track_col}  {item['stars']:>6}  {item['score']:>5}  "
            f"{'+' + str(item['immediately_visible_gain']):>4}  "
            f"{'+' + str(item['potential_source_gain']):>4}  "
            f"{vis_tag:<14}  {checks_str}{pr_suffix}{blocker_suffix}"
        )
    return "\n".join(lines) + "\n"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Identify the highest-impact unclaimed PQ source fixes across indexed Solana repos."
    )
    parser.add_argument(
        "--scoreboard",
        type=Path,
        default=DEFAULT_SCOREBOARD,
        help="Path to scoreboard.json (default: data/scoreboard.json)",
    )
    parser.add_argument(
        "--open-prs",
        type=Path,
        default=None,
        help="Optional separate JSON file listing open PRs (defaults to open_prs inside scoreboard.json)",
    )
    parser.add_argument(
        "--untested",
        type=Path,
        default=DEFAULT_UNTESTED,
        help="Path to compat/untested.json (default: compat/untested.json)",
    )
    parser.add_argument(
        "--min-gain",
        type=int,
        default=10,
        help=(
            "Minimum actionable source point gain for the repository (default: 10); "
            "with --unblocked-only, requires immediate published score gain >= this value"
        ),
    )
    parser.add_argument(
        "--check",
        choices=CHECK_KEYS,
        default=None,
        help="Filter to repos with actionable gain on a specific source check",
    )
    parser.add_argument(
        "--category",
        default=None,
        help="Filter by category (case-insensitive substring match)",
    )
    parser.add_argument(
        "--track",
        choices=TRACK_CHOICES,
        default="all",
        help=(
            "Filter by scoring track: runtime (Track 1 transaction-handling), "
            "source (Track 2 source-only), or all (default: all)"
        ),
    )
    parser.add_argument(
        "--unblocked-only",
        action="store_true",
        help=(
            f"Only show repos with immediate score gain >= --min-gain "
            f"(includes partially capped repos with headroom below {CAP_SCORE})"
        ),
    )
    parser.add_argument(
        "--include-open-prs",
        action="store_true",
        help="Include repositories that already have an open PQ PR",
    )
    parser.add_argument(
        "--include-pq-crypto",
        action="store_true",
        help=(
            "Include the PQ-gated source points on crypto_assumptions "
            "(+5 Track 1 / +10 Track 2; requires shipping ML-DSA/PQ primitives)"
        ),
    )
    parser.add_argument(
        "--sort",
        choices=("gain", "stars"),
        default="gain",
        help="Sort by immediate/potential gain (default) or GitHub stars",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=25,
        help="Maximum repositories to show; 0 shows all (default: 25)",
    )
    fmt = parser.add_mutually_exclusive_group()
    fmt.add_argument("--json", action="store_true", help="Emit JSON output")
    fmt.add_argument("--markdown", action="store_true", help="Emit a Markdown table")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.min_gain < 0:
        parser.error("--min-gain must be >= 0")
    if args.limit < 0:
        parser.error("--limit must be >= 0")

    try:
        scoreboard = json.loads(args.scoreboard.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        parser.error(f"Could not read --scoreboard {args.scoreboard}: {exc}")

    try:
        open_prs = load_open_prs(scoreboard, args.open_prs)
    except (OSError, json.JSONDecodeError) as exc:
        parser.error(f"Could not read --open-prs {args.open_prs}: {exc}")

    try:
        untested = load_untested(args.untested)
    except (OSError, json.JSONDecodeError) as exc:
        parser.error(f"Could not read --untested {args.untested}: {exc}")

    report = select_easy_wins(
        scoreboard,
        open_prs_by_repo=open_prs,
        untested_by_repo=untested,
        min_gain=args.min_gain,
        check=args.check,
        category=args.category,
        track=args.track,
        unblocked_only=args.unblocked_only,
        include_open_prs=args.include_open_prs,
        include_pq_crypto=args.include_pq_crypto,
        sort_by=args.sort,
        limit=args.limit,
    )

    if args.json:
        sys.stdout.write(json.dumps(report, indent=2) + "\n")
    elif args.markdown:
        sys.stdout.write(render_markdown(report))
    else:
        sys.stdout.write(render_text(report))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
