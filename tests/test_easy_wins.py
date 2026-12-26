"""Tests for scripts/easy_wins.py contributor prioritizer."""

from __future__ import annotations

import io
import json
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

from scripts import easy_wins

ROOT = Path(__file__).resolve().parents[1]


def _make_check(status: str) -> dict:
    points = {"PASS": 20, "PARTIAL": 10, "FAIL": 0}[status]
    return {
        "status": status,
        "points": points,
        "summary": f"{status} summary",
        "fix": "" if status == "PASS" else f"Fix {status}",
        "evidence": [],
    }


def _make_repo(
    repo: str,
    *,
    statuses: dict[str, str],
    stars: int = 100,
    category: str = "Core SDKs & Frameworks",
    runtime_status: str = "UNTESTED",
    runtime_points: int = 0,
    kib12_points: int = 0,
    pq_runtime_points: int = 0,
    library_test: dict | None = None,
    runtime_evidence: dict | None = None,
    head_sha: str = "a" * 40,
    url: str | None = None,
) -> dict:
    checks = {key: _make_check(statuses.get(key, "PASS")) for key in easy_wins.CHECK_KEYS}
    source_score = sum(c["points"] for c in checks.values())
    source_points = source_score // 2
    lib_blocked = bool(
        isinstance(library_test, dict)
        and type(library_test.get("passed")) is int
        and library_test.get("passed") == 0
        and type(library_test.get("fixtures", 0)) is int
        and library_test.get("fixtures", 0) >= 4
    )
    capped = runtime_status == "FAILED" or lib_blocked
    score = (
        min(30, source_points)
        if capped
        else source_points + runtime_points + kib12_points + pq_runtime_points
    )
    row = {
        "name": repo.split("/")[-1],
        "repo": repo,
        "url": url if url is not None else f"https://github.com/{repo}",
        "category": category,
        "language": "TypeScript",
        "stars": stars,
        "head_sha": head_sha,
        "score": score,
        "source_score": source_score,
        "source_points": source_points,
        "runtime_points": runtime_points,
        "kib12_points": kib12_points,
        "pq_runtime_points": pq_runtime_points,
        "runtime_status": runtime_status,
        "checks": checks,
    }
    if library_test is not None:
        row["library_test"] = library_test
    if runtime_evidence is not None:
        row["runtime_evidence"] = runtime_evidence
    return row


def _synthetic_scoreboard() -> dict:
    return {
        "audit_date": "2026-12-25",
        "repos": [
            # Uncapped, +30 potential / +30 immediate, 50 stars
            _make_repo(
                "org/uncapped-big",
                statuses={
                    "off_curve": "FAIL",
                    "wire_limit": "FAIL",
                    "txv2_config": "FAIL",
                },
                stars=50,
                category="DEXs & Aggregators",
            ),
            # Uncapped, +20 potential / +20 immediate, 500 stars
            _make_repo(
                "org/uncapped-mid",
                statuses={
                    "off_curve": "PARTIAL",
                    "txv2_config": "FAIL",
                    "sdk_readiness": "PARTIAL",
                },
                stars=500,
                category="Core SDKs & Frameworks",
            ),
            # Uncapped, already has an open PR -> excluded by default
            _make_repo(
                "org/claimed-repo",
                statuses={
                    "off_curve": "FAIL",
                    "wire_limit": "FAIL",
                    "txv2_config": "FAIL",
                    "crypto_assumptions": "FAIL",
                },
                stars=900,
                category="Core SDKs & Frameworks",
            ),
            # Capped by upstream library at 30, currently score=20 -> +10 immediate, +30 potential
            _make_repo(
                "org/partial-cap",
                statuses={
                    "off_curve": "FAIL",
                    "wire_limit": "FAIL",
                    "txv2_config": "FAIL",
                },
                stars=2000,
                category="Wallets, Infra & Core Baseline",
                head_sha="1" * 40,
                library_test={
                    "package": "@solana/web3.js",
                    "version": "1.98.0",
                    "fixtures": 4,
                    "passed": 0,
                },
            ),
            # Capped by upstream library at 30, currently score=25 -> +5 immediate, +25 potential
            _make_repo(
                "org/partial-cap-small",
                statuses={
                    "wire_limit": "FAIL",
                    "txv2_config": "FAIL",
                    "sdk_readiness": "PARTIAL",
                },
                stars=1500,
                category="Wallets, Infra & Core Baseline",
                library_test={
                    "package": "@solana/web3.js",
                    "version": "1.98.0",
                    "fixtures": 4,
                    "passed": 0,
                },
            ),
            # Capped by runtime FAILED at 30, source_points=35 -> +0 immediate, +15 potential
            _make_repo(
                "org/fully-capped",
                statuses={
                    "wire_limit": "FAIL",
                    "sdk_readiness": "PARTIAL",
                },
                stars=3000,
                category="Validators & Runtime",
                runtime_status="FAILED",
                runtime_evidence={"package": "parser-rs", "version": "1.0.0"},
            ),
            # Small gain (+5) -> filtered out by default --min-gain 10
            _make_repo(
                "org/tiny-gain",
                statuses={"off_curve": "PARTIAL"},
                stars=400,
                category="DEXs & Aggregators",
            ),
            # Already perfect source (50/50) -> never shown
            _make_repo(
                "org/perfect-source",
                statuses={},
                stars=1000,
                category="Core SDKs & Frameworks",
            ),
        ],
        "open_prs": [
            {
                "repo": "ORG/CLAIMED-REPO",
                "number": 42,
                "title": "Add PQ support",
                "status": "OPEN",
                "url": "https://github.com/org/claimed-repo/pull/42",
            }
        ],
    }


class EasyWinsSyntheticTests(unittest.TestCase):
    def setUp(self) -> None:
        self.sb = _synthetic_scoreboard()

    def test_excludes_open_prs_and_sorts_deterministically(self) -> None:
        report = easy_wins.select_easy_wins(self.sb)
        repos = [item["repo"] for item in report["items"]]
        self.assertEqual(report["excluded_open_prs"], 1)
        self.assertEqual(
            repos,
            [
                "org/uncapped-big",
                "org/uncapped-mid",
                "org/partial-cap",
                "org/partial-cap-small",
                "org/fully-capped",
            ],
        )
        self.assertEqual(report["items"][0]["visibility"], "immediate")
        self.assertEqual(report["items"][2]["visibility"], "partial_cap")
        self.assertEqual(report["items"][2]["immediately_visible_gain"], 10)
        self.assertEqual(report["items"][2]["potential_source_gain"], 30)
        self.assertIn("@solana/web3.js", report["items"][2]["blocker"])
        self.assertEqual(report["items"][4]["visibility"], "capped")
        self.assertEqual(report["items"][4]["immediately_visible_gain"], 0)
        self.assertIn("parser-rs", report["items"][4]["blocker"])

    def test_excluded_open_prs_respects_active_filters(self) -> None:
        # claimed-repo is in Core SDKs & Frameworks; DEX filter should exclude 0 open PRs
        dex_report = easy_wins.select_easy_wins(self.sb, category="dex")
        self.assertEqual(dex_report["excluded_open_prs"], 0)

        core_report = easy_wins.select_easy_wins(self.sb, category="core sdk")
        self.assertEqual(core_report["excluded_open_prs"], 1)

    def test_include_open_prs_flag(self) -> None:
        report = easy_wins.select_easy_wins(self.sb, include_open_prs=True)
        self.assertEqual(report["excluded_open_prs"], 0)
        self.assertEqual(report["items"][0]["repo"], "org/claimed-repo")
        self.assertTrue(report["items"][0]["has_open_pr"])
        self.assertEqual(report["items"][0]["open_prs"][0]["number"], 42)
        # crypto_assumptions FAIL is +5 non-PQ by default (35 total non-PQ gain, 5 PQ-gated)
        self.assertEqual(report["items"][0]["potential_source_gain"], 35)
        self.assertEqual(report["items"][0]["pq_gated_gain"], 5)

    def test_pq_gated_crypto_default_vs_include_flag(self) -> None:
        sb = {
            "audit_date": "2026-12-25",
            "repos": [
                # PASSED runtime (20) + 12 KiB (10) + source 40 = 70; PARTIAL on crypto + sdk
                _make_repo(
                    "org/explorer-like",
                    statuses={"crypto_assumptions": "PARTIAL", "sdk_readiness": "PARTIAL"},
                    runtime_status="PASSED",
                    runtime_points=20,
                    kib12_points=10,
                    stars=800,
                ),
                # FAIL on crypto_assumptions only -> +5 non-PQ, +5 PQ-gated
                _make_repo(
                    "org/crypto-fail",
                    statuses={"crypto_assumptions": "FAIL"},
                    stars=200,
                ),
            ],
            "open_prs": [],
        }
        # Default --min-gain 10: neither reaches +10 without PQ-gated +5
        default_10 = easy_wins.select_easy_wins(sb, min_gain=10)
        self.assertEqual(default_10["items"], [])

        # Default --min-gain 5: both appear with +5 actionable and +5 pq_gated_gain
        default_5 = easy_wins.select_easy_wins(sb, min_gain=5)
        by_repo = {item["repo"]: item for item in default_5["items"]}
        self.assertEqual(by_repo["org/explorer-like"]["potential_source_gain"], 5)
        self.assertEqual(by_repo["org/explorer-like"]["pq_gated_gain"], 5)
        self.assertEqual(by_repo["org/explorer-like"]["projected_score"], 75)
        self.assertNotIn("crypto_assumptions", by_repo["org/explorer-like"]["check_gains"])
        self.assertEqual(by_repo["org/crypto-fail"]["check_gains"]["crypto_assumptions"], 5)
        self.assertEqual(by_repo["org/crypto-fail"]["pq_gated_gain"], 5)

        # --include-pq-crypto: both reach +10 actionable gain, projected_score 70->80
        with_pq = easy_wins.select_easy_wins(sb, min_gain=10, include_pq_crypto=True)
        by_repo_pq = {item["repo"]: item for item in with_pq["items"]}
        self.assertEqual(by_repo_pq["org/explorer-like"]["potential_source_gain"], 10)
        self.assertEqual(by_repo_pq["org/explorer-like"]["pq_gated_gain"], 5)
        self.assertEqual(by_repo_pq["org/explorer-like"]["projected_score"], 80)
        self.assertEqual(by_repo_pq["org/explorer-like"]["check_gains"]["crypto_assumptions"], 5)
        self.assertEqual(by_repo_pq["org/crypto-fail"]["check_gains"]["crypto_assumptions"], 10)
        self.assertEqual(by_repo_pq["org/crypto-fail"]["potential_source_gain"], 10)

    def test_unblocked_only_enforces_min_gain_on_immediate_gain(self) -> None:
        # partial-cap-small has +5 immediate (+25 potential) -> excluded at min_gain=10
        report_10 = easy_wins.select_easy_wins(self.sb, unblocked_only=True, min_gain=10)
        repos_10 = [item["repo"] for item in report_10["items"]]
        self.assertEqual(repos_10, ["org/uncapped-big", "org/uncapped-mid", "org/partial-cap"])

        # At min_gain=5, partial-cap-small (+5 immediate) and tiny-gain (+5) are included; fully-capped (+0) stays out
        report_5 = easy_wins.select_easy_wins(self.sb, unblocked_only=True, min_gain=5)
        repos_5 = [item["repo"] for item in report_5["items"]]
        self.assertIn("org/partial-cap-small", repos_5)
        self.assertNotIn("org/fully-capped", repos_5)

        # Even at min_gain=0, --unblocked-only excludes fully capped repos (imm == 0)
        report_0 = easy_wins.select_easy_wins(self.sb, unblocked_only=True, min_gain=0)
        self.assertNotIn("org/fully-capped", [item["repo"] for item in report_0["items"]])

    def test_library_test_non_blocking_cases(self) -> None:
        cases = [
            {"package": "@solana/web3.js", "fixtures": 3, "passed": 0},  # fixtures < 4
            {"package": "@solana/web3.js", "passed": 0},  # missing fixtures defaults to 0
            {"package": "@solana/web3.js", "fixtures": 4, "passed": 1},  # passed > 0
            {"package": "@solana/web3.js", "fixtures": 4, "passed": False},  # bool, not int
        ]
        for lib in cases:
            with self.subTest(lib=lib):
                repo = _make_repo("org/nonblocked", statuses={"wire_limit": "FAIL"}, library_test=lib)
                self.assertFalse(easy_wins.is_library_blocked(repo))
                analyzed = easy_wins.analyze_repo(repo, {}, {})
                self.assertFalse(analyzed["capped"])
                self.assertEqual(analyzed["immediately_visible_gain"], 10)

    def test_untested_label_requires_matching_commit(self) -> None:
        untested_map = {
            "org/partial-cap": {"commit": "1" * 40, "label": "library tested"},
            "org/uncapped-big": {"commit": "f" * 40, "label": "stale label"},
        }
        report = easy_wins.select_easy_wins(self.sb, untested_by_repo=untested_map)
        by_repo = {item["repo"]: item for item in report["items"]}
        self.assertEqual(by_repo["org/partial-cap"]["untested_label"], "library tested")
        self.assertIsNone(by_repo["org/uncapped-big"]["untested_label"])

    def test_check_and_min_gain_filters(self) -> None:
        report_default = easy_wins.select_easy_wins(self.sb, check="off_curve")
        self.assertEqual(
            [item["repo"] for item in report_default["items"]],
            ["org/uncapped-big", "org/uncapped-mid", "org/partial-cap"],
        )
        self.assertEqual(report_default["items"][0]["check_gains"]["off_curve"], 10)
        self.assertEqual(report_default["items"][1]["check_gains"]["off_curve"], 5)

        report_min5 = easy_wins.select_easy_wins(self.sb, check="off_curve", min_gain=5)
        self.assertIn("org/tiny-gain", [item["repo"] for item in report_min5["items"]])

    def test_category_sort_stars_and_limit(self) -> None:
        cat_report = easy_wins.select_easy_wins(self.sb, category="dex")
        self.assertEqual([item["repo"] for item in cat_report["items"]], ["org/uncapped-big"])

        star_report = easy_wins.select_easy_wins(self.sb, sort_by="stars", limit=2)
        self.assertEqual(
            [item["repo"] for item in star_report["items"]],
            ["org/fully-capped", "org/partial-cap"],
        )
        self.assertEqual(star_report["matched"], 5)
        self.assertEqual(star_report["shown"], 2)

    def test_empty_result_text_and_markdown_rendering(self) -> None:
        empty = easy_wins.select_easy_wins(self.sb, category="nonexistent-category")
        self.assertEqual(empty["items"], [])

        text = easy_wins.render_text(empty)
        self.assertIn("No repositories matched the selected filters.", text)

        md = easy_wins.render_markdown(empty)
        self.assertIn("No repositories matched the selected filters.", md)
        self.assertNotIn("| # | Repository |", md)

    def test_markdown_escaping_and_url_sanitization(self) -> None:
        sb = {
            "audit_date": "2026-12-25",
            "repos": [
                _make_repo(
                    "org/weird|repo\n[v1]",
                    statuses={"off_curve": "FAIL"},
                    url="https://github.com/org/weird (1)|x\n",
                    runtime_status="FAILED",
                    runtime_evidence={"package": "pkg|a\n[b]", "version": "1.0"},
                )
            ],
            "open_prs": [],
        }
        report = easy_wins.select_easy_wins(sb, min_gain=10)
        md = easy_wins.render_markdown(report)
        self.assertIn(r"[org/weird\|repo \[v1\]](https://github.com/org/weird%20%281%29%7Cx)", md)
        self.assertIn(r"pkg\|a \[b\]", md)
        # Ensure data row stays on a single line with expected pipe count
        table_rows = [line for line in md.splitlines() if line.startswith("| 1 |")]
        self.assertEqual(len(table_rows), 1)

    def test_cli_json_and_markdown_outputs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            sb_path = Path(tmp) / "scoreboard.json"
            sb_path.write_text(json.dumps(self.sb), encoding="utf-8")

            buf = io.StringIO()
            with redirect_stdout(buf):
                rc = easy_wins.main(
                    ["--scoreboard", str(sb_path), "--untested", str(Path(tmp) / "missing.json"), "--json"]
                )
            self.assertEqual(rc, 0)
            payload = json.loads(buf.getvalue())
            self.assertEqual(payload["matched"], 5)
            self.assertEqual(payload["items"][0]["repo"], "org/uncapped-big")

            md_buf = io.StringIO()
            with redirect_stdout(md_buf):
                rc = easy_wins.main(
                    [
                        "--scoreboard",
                        str(sb_path),
                        "--untested",
                        str(Path(tmp) / "missing.json"),
                        "--check",
                        "off_curve",
                        "--markdown",
                    ]
                )
            self.assertEqual(rc, 0)
            md = md_buf.getvalue()
            self.assertIn(
                "| # | Repository | Track | Stars | Score | Immediate | Potential | Checks to fix | Visibility |",
                md,
            )
            self.assertIn("track: all", md)
            self.assertIn("[org/uncapped-big](https://github.com/org/uncapped-big) | runtime |", md)
            self.assertIn("`off_curve` (+10)", md)
            self.assertIn("capped at 30: upstream library @solana/web3.js 1.98.0", md)

    def test_cli_exits_2_on_bad_arguments_and_missing_or_invalid_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bad_json = Path(tmp) / "bad.json"
            bad_json.write_text("{not valid json", encoding="utf-8")
            missing = Path(tmp) / "does-not-exist.json"

            bad_invocations = [
                ["--min-gain", "-1"],
                ["--limit", "-1"],
                ["--check", "not_a_check"],
                ["--track", "invalid_track"],
                ["--json", "--markdown"],
                ["--scoreboard", str(missing)],
                ["--scoreboard", str(bad_json)],
            ]
            for argv in bad_invocations:
                with self.subTest(argv=argv):
                    err = io.StringIO()
                    with redirect_stderr(err), self.assertRaises(SystemExit) as cm:
                        easy_wins.main(argv)
                    self.assertEqual(cm.exception.code, 2)

    def test_source_only_track2_scoring_and_breakage_cap_lift(self) -> None:
        sb = {
            "audit_date": "2026-12-25",
            "repos": [
                # Track 2 breakage-capped at 60/100 (source_score=80, crypto_assumptions=FAIL).
                # Non-PQ fix (FAIL -> PARTIAL, +10) also lifts 60-pt cap -> projected 90 (+30 immediate).
                {
                    **_make_repo("org/t2-breakage", statuses={"crypto_assumptions": "FAIL"}, stars=100),
                    "source_only": True,
                    "source_score": 80,
                    "source_points": 80,
                    "score": 60,
                    "grade": "SOURCE",
                },
                # Track 2 clean non-PQ (90/100, crypto_assumptions=PARTIAL) -> 0 non-PQ gain, +10 PQ-gated.
                {
                    **_make_repo("org/t2-clean", statuses={"crypto_assumptions": "PARTIAL"}, stars=200),
                    "source_only": True,
                    "source_score": 90,
                    "source_points": 90,
                    "score": 90,
                    "grade": "SOURCE",
                },
                # Track 2 PQ-native (100/100) -> never shown.
                {
                    **_make_repo("org/t2-pq", statuses={}, stars=300),
                    "source_only": True,
                    "source_score": 100,
                    "source_points": 100,
                    "score": 100,
                    "grade": "SOURCE",
                },
            ],
            "open_prs": [],
        }
        default = easy_wins.select_easy_wins(sb, min_gain=10)
        self.assertEqual([i["repo"] for i in default["items"]], ["org/t2-breakage"])
        item = default["items"][0]
        self.assertTrue(item["source_only"])
        self.assertEqual(item["max_source_points"], 100)
        self.assertEqual(item["potential_source_gain"], 10)
        self.assertEqual(item["pq_gated_gain"], 10)
        self.assertEqual(item["immediately_visible_gain"], 30)
        self.assertEqual(item["projected_score"], 90)

        with_pq = easy_wins.select_easy_wins(sb, min_gain=10, include_pq_crypto=True)
        by_repo = {i["repo"]: i for i in with_pq["items"]}
        self.assertEqual(set(by_repo), {"org/t2-breakage", "org/t2-clean"})
        self.assertEqual(by_repo["org/t2-breakage"]["projected_score"], 100)
        self.assertEqual(by_repo["org/t2-breakage"]["immediately_visible_gain"], 40)
        self.assertEqual(by_repo["org/t2-clean"]["potential_source_gain"], 10)
        self.assertEqual(by_repo["org/t2-clean"]["projected_score"], 100)

    def test_track_filter_runtime_source_and_all(self) -> None:
        mixed_sb = {
            "audit_date": "2026-12-25",
            "repos": [
                _make_repo(
                    "org/t1-wallet",
                    statuses={"off_curve": "FAIL", "wire_limit": "FAIL"},
                    stars=500,
                ),
                _make_repo(
                    "org/t1-claimed",
                    statuses={"off_curve": "FAIL"},
                    stars=600,
                ),
                {
                    **_make_repo("org/t2-program", statuses={"wire_limit": "FAIL", "txv2_config": "FAIL"}, stars=100),
                    "source_only": True,
                    "source_score": 60,
                    "source_points": 60,
                    "score": 60,
                    "grade": "SOURCE",
                },
                {
                    **_make_repo("org/t2-claimed", statuses={"wire_limit": "FAIL"}, stars=200),
                    "source_only": True,
                    "source_score": 80,
                    "source_points": 80,
                    "score": 60,
                    "grade": "SOURCE",
                },
            ],
            "open_prs": [
                {"repo": "org/t1-claimed", "number": 1, "title": "PQ", "status": "OPEN", "url": ""},
                {"repo": "org/t2-claimed", "number": 2, "title": "PQ", "status": "OPEN", "url": ""},
            ],
        }

        all_report = easy_wins.select_easy_wins(mixed_sb, track="all")
        self.assertEqual(all_report["filters"]["track"], "all")
        self.assertEqual(all_report["excluded_open_prs"], 2)
        self.assertEqual([i["repo"] for i in all_report["items"]], ["org/t2-program", "org/t1-wallet"])
        self.assertEqual([i["track"] for i in all_report["items"]], ["source", "runtime"])
        all_md = easy_wins.render_markdown(all_report)
        self.assertIn("track: all", all_md)
        self.assertIn("| # | Repository | Track | Stars |", all_md)
        all_txt = easy_wins.render_text(all_report)
        self.assertIn("track=all", all_txt)
        self.assertIn("Track", all_txt)

        runtime_report = easy_wins.select_easy_wins(mixed_sb, track="runtime")
        self.assertEqual(runtime_report["filters"]["track"], "runtime")
        self.assertEqual(runtime_report["excluded_open_prs"], 1)
        self.assertEqual([i["repo"] for i in runtime_report["items"]], ["org/t1-wallet"])
        self.assertEqual(runtime_report["items"][0]["track"], "runtime")
        rt_md = easy_wins.render_markdown(runtime_report)
        self.assertIn("track: runtime", rt_md)
        self.assertNotIn("| Track |", rt_md)
        rt_txt = easy_wins.render_text(runtime_report)
        self.assertIn("track=runtime", rt_txt)

        source_report = easy_wins.select_easy_wins(mixed_sb, track="source")
        self.assertEqual(source_report["filters"]["track"], "source")
        self.assertEqual(source_report["excluded_open_prs"], 1)
        self.assertEqual([i["repo"] for i in source_report["items"]], ["org/t2-program"])
        self.assertEqual(source_report["items"][0]["track"], "source")
        src_md = easy_wins.render_markdown(source_report)
        self.assertIn("track: source", src_md)
        self.assertNotIn("| Track |", src_md)

        with self.assertRaises(ValueError):
            easy_wins.select_easy_wins(mixed_sb, track="unknown")

        with tempfile.TemporaryDirectory() as tmp:
            sb_path = Path(tmp) / "sb.json"
            sb_path.write_text(json.dumps(mixed_sb), encoding="utf-8")
            buf = io.StringIO()
            with redirect_stdout(buf):
                rc = easy_wins.main(
                    [
                        "--scoreboard",
                        str(sb_path),
                        "--untested",
                        str(Path(tmp) / "missing.json"),
                        "--track",
                        "runtime",
                        "--json",
                    ]
                )
            self.assertEqual(rc, 0)
            payload = json.loads(buf.getvalue())
            self.assertEqual(payload["filters"]["track"], "runtime")
            self.assertEqual([i["repo"] for i in payload["items"]], ["org/t1-wallet"])
            self.assertEqual(payload["items"][0]["track"], "runtime")

    def test_separate_open_prs_file_supported(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            sb_copy = dict(self.sb, open_prs=[])
            sb_path = Path(tmp) / "scoreboard.json"
            prs_path = Path(tmp) / "open_prs.json"
            sb_path.write_text(json.dumps(sb_copy), encoding="utf-8")
            prs_path.write_text(json.dumps([{"repo": "org/uncapped-big", "number": 7}]), encoding="utf-8")

            buf = io.StringIO()
            with redirect_stdout(buf):
                rc = easy_wins.main(
                    [
                        "--scoreboard",
                        str(sb_path),
                        "--open-prs",
                        str(prs_path),
                        "--untested",
                        str(Path(tmp) / "missing.json"),
                        "--json",
                    ]
                )
            self.assertEqual(rc, 0)
            repos = [item["repo"] for item in json.loads(buf.getvalue())["items"]]
            self.assertNotIn("org/uncapped-big", repos)
            self.assertIn("org/claimed-repo", repos)


class EasyWinsLiveSnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.scoreboard = json.loads((ROOT / "data" / "scoreboard.json").read_text(encoding="utf-8"))
        cls.untested = easy_wins.load_untested(ROOT / "compat" / "untested.json")

    def test_live_snapshot_invariants(self) -> None:
        open_pr_repos = {pr["repo"].lower() for pr in self.scoreboard.get("open_prs", [])}
        report = easy_wins.select_easy_wins(
            self.scoreboard,
            untested_by_repo=self.untested,
            limit=0,
        )
        self.assertEqual(report["total_indexed"], len(self.scoreboard["repos"]))
        self.assertGreater(report["matched"], 0)
        self.assertGreaterEqual(report["excluded_open_prs"], 0)

        for item in report["items"]:
            self.assertNotIn(item["repo"].lower(), open_pr_repos)
            self.assertEqual(item["track"], "source" if item["source_only"] else "runtime")
            self.assertEqual(sum(item["check_gains"].values()), item["potential_source_gain"])
            self.assertEqual(
                item["potential_source_gain"] + item["pq_gated_gain"],
                item["max_source_points"] - item["source_points"],
            )
            self.assertGreaterEqual(item["potential_source_gain"], 10)
            if item["source_only"]:
                self.assertGreaterEqual(item["immediately_visible_gain"], item["potential_source_gain"])
                self.assertFalse(item["capped"])
                self.assertIsNone(item["blocker"])
            else:
                self.assertLessEqual(item["immediately_visible_gain"], item["potential_source_gain"])
                if item["capped"]:
                    self.assertLessEqual(item["projected_score"], easy_wins.CAP_SCORE)
                    self.assertIsNotNone(item["blocker"])
                else:
                    self.assertEqual(item["immediately_visible_gain"], item["potential_source_gain"])
                    self.assertIsNone(item["blocker"])

    def test_live_unblocked_and_check_filters(self) -> None:
        unblocked = easy_wins.select_easy_wins(
            self.scoreboard,
            untested_by_repo=self.untested,
            unblocked_only=True,
            min_gain=10,
            limit=0,
        )
        self.assertGreater(unblocked["matched"], 0)
        self.assertTrue(all(item["immediately_visible_gain"] >= 10 for item in unblocked["items"]))

        off_curve = easy_wins.select_easy_wins(
            self.scoreboard,
            untested_by_repo=self.untested,
            check="off_curve",
            limit=0,
        )
        self.assertGreater(off_curve["matched"], 0)
        self.assertTrue(all("off_curve" in item["check_gains"] for item in off_curve["items"]))

        runtime_only = easy_wins.select_easy_wins(
            self.scoreboard,
            untested_by_repo=self.untested,
            track="runtime",
            limit=0,
        )
        source_only = easy_wins.select_easy_wins(
            self.scoreboard,
            untested_by_repo=self.untested,
            track="source",
            limit=0,
        )
        all_tracks = easy_wins.select_easy_wins(
            self.scoreboard,
            untested_by_repo=self.untested,
            track="all",
            limit=0,
        )
        self.assertGreater(runtime_only["matched"], 0)
        self.assertGreater(source_only["matched"], 0)
        self.assertEqual(runtime_only["matched"] + source_only["matched"], all_tracks["matched"])
        self.assertTrue(all(item["track"] == "runtime" and not item["source_only"] for item in runtime_only["items"]))
        self.assertTrue(all(item["track"] == "source" and item["source_only"] for item in source_only["items"]))

    def test_live_cli_smoke(self) -> None:
        buf = io.StringIO()
        with redirect_stdout(buf):
            rc = easy_wins.main(["--limit", "10", "--json"])
        self.assertEqual(rc, 0)
        payload = json.loads(buf.getvalue())
        self.assertGreater(payload["shown"], 0)
        self.assertLessEqual(payload["shown"], 10)


if __name__ == "__main__":
    unittest.main()
