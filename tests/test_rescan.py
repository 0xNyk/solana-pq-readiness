import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from scripts import rescan

ROOT = Path(__file__).resolve().parents[1]
ROWS = {r["repo"]: r for r in json.loads((ROOT / "data/scoreboard.json").read_text())["repos"]}


def done(code, out="", err=""):
    return subprocess.CompletedProcess([], code, out, err)


class RescanTest(unittest.TestCase):
    def test_only_a_changed_result_counts(self):
        old = {"checks": {"wire_limit": {"status": "PARTIAL", "points": 10, "evidence": ["a"]}}}
        self.assertEqual(rescan.changes(old, {"checks": {"wire_limit": {"status": "PARTIAL", "points": 10, "evidence": []}}}), [])
        self.assertEqual(
            rescan.changes(old, {"checks": {"wire_limit": {"status": "FAIL", "points": 0}}}), ["wire_limit: PARTIAL to FAIL"]
        )

    def test_new_or_removed_sending_code_counts_as_a_change(self):
        checks = {"checks": {"routing": {"status": "UNOBSERVED", "points": 0}}}
        silent = {**checks, "no_client": True}
        self.assertEqual(rescan.changes(silent, checks), ["sending code: none to found"])
        self.assertEqual(rescan.changes(checks, silent), ["sending code: found to none"])
        self.assertEqual(rescan.changes(silent, silent), [])

    def test_a_network_failure_is_not_a_missing_repository(self):
        row = ROWS["anza-xyz/kit"]
        for reply, expected in (
            (done(0, "abc123\trefs/heads/main\n"), "abc123"),
            (done(0), None),
            (done(128, err="fatal: could not read Username for 'https://github.com'"), None),
        ):
            with mock.patch.object(rescan.subprocess, "run", return_value=reply):
                self.assertEqual(rescan.head(row), expected)
        with mock.patch.object(rescan.subprocess, "run", return_value=done(128, err="Could not resolve host")):
            self.assertRaises(RuntimeError, rescan.head, row)

    def test_only_stable_newer_releases_need_a_retest(self):
        self.assertTrue(rescan.newer("8.10.0", "8.9.0"))
        for latest, tested in (("8.7.0", "8.7.0"), ("8.6.0", "8.7.0"), ("9.0.0-rc.1", "8.7.0"), ("9.0.0", "b60cf5c0")):
            self.assertFalse(rescan.newer(latest, tested))

    def test_a_new_release_matters_only_to_the_project_that_publishes_it(self):
        with mock.patch.object(rescan, "fetch", return_value={"version": "99.0.0"}):
            self.assertIn("99.0.0 is out", rescan.release(ROWS["solana-foundation/solana-web3.js"]))
            self.assertIsNone(rescan.release(ROWS["solayer-labs/solayer-cli"]))
        packages = [r["runtime_evidence"]["package"] for repo, r in ROWS.items() if "runtime_evidence" in r and repo not in rescan.LOCKED]
        npm = [p for p in packages if p.startswith("@")]
        self.assertEqual(len(npm), len(set(npm)))

    def test_reads_the_newest_stable_tag(self):
        tags = "".join(f"abc\trefs/tags/{t}\n" for t in ("v26.9.5", "v26.11.5-harmonic", "v26.12.1", "v27.0.0-rc.1", "0.29.0"))
        with mock.patch.object(rescan.subprocess, "run", return_value=done(0, tags)):
            self.assertEqual(rescan.latest_tag("a/b", ""), "26.12.1")
            self.assertEqual(rescan.latest_tag("a/b", "-harmonic"), "26.11.5")
        with mock.patch.object(rescan.subprocess, "run", return_value=done(0)):
            self.assertRaises(RuntimeError, rescan.latest_tag, "a/b", "")

    def test_flags_a_stable_client_release_we_have_not_read(self):
        rule = {"name": "Jito", "repo": "a/b", "release": "4.5.1", "tag_suffix": "-jito"}
        tags = "v5.0.0\nv4.5.2-jito\nv4.5.3-rc.1-jito\nv4.4.9-jito\n"
        with mock.patch.object(rescan.subprocess, "run", return_value=done(0, tags)):
            self.assertIn("Jito 4.5.2 is out", rescan.client_release(rule))
            self.assertIsNone(rescan.client_release({**rule, "release": "4.5.2"}))
        with mock.patch.object(rescan.subprocess, "run", return_value=done(0, "release/v4.5.1-rakurai.0\n")):
            self.assertIn("4.5.1 is out", rescan.client_release({**rule, "release": "4.5.0", "tag_suffix": "-rakurai"}))
            self.assertRaises(RuntimeError, rescan.client_release, rule)
        with mock.patch.object(rescan.subprocess, "run", return_value=done(0, "v4.5.3-jito.1\n")):
            self.assertIn("Jito 4.5.3 is out", rescan.client_release(rule))

    def test_every_tagged_project_reports_a_plain_version(self):
        for repo in rescan.TAGS:
            self.assertRegex(ROWS[repo]["runtime_evidence"]["version"], r"^\d+\.\d+\.\d+$")

    def test_finds_library_versions_and_reports_an_upgrade(self):
        def git(*args):
            return subprocess.run(
                ["git", "-C", root, "-c", "user.name=t", "-c", "user.email=t@t", *args],
                check=True, capture_output=True, text=True,
            ).stdout.strip()

        lines = {
            "package.json": '{"dependencies": {"@solana/kit": "^8.6.0", "@solana/kit-plugin": "9.9.9"}}',
            "app/pnpm-lock.yaml": "  '@solana/kit@8.6.1(typescript@5.9.3)':\n",
            "app/package-lock.json": '"node_modules/@solana/kit": {\n  "version": "8.6.2",\n',
            "Cargo.lock": '[[package]]\nname = "solana-transaction"\nversion = "6.0.0"\n\n[[package]]\nname = "solana-transaction-error"\nversion = "9.0.0"\n',
            "Cargo.toml": 'solana-transaction = { version = "5.1.0" }\nmy-solana-transaction = "9.0.0"\n',
            "old/pnpm-lock.yaml": "  /@solana/kit@8.6.3:\n  /@solana/kit@9.0.0-experimental-1:\n",
            "yarn.lock": '"@solana/kit@^8.5.0", "@solana/kit@^8.5.1":\n  version "8.6.4"\n',
            "berry/yarn.lock": '"@solana/kit@npm:^8.5.0":\n  version: 8.6.5\n',
            "min/package.json": '{"@solana/kit": ">=8.4.0"}',
            "go.mod": "\tgithub.com/gagliardetto/solana-go v1.13.0\n",
        }
        with tempfile.TemporaryDirectory() as root:
            git("init", "-q")
            for name, text in lines.items():
                (Path(root) / name).parent.mkdir(exist_ok=True)
                (Path(root) / name).write_text(text)
            git("add", "."), git("commit", "-qm", "a", "--no-gpg-sign")
            old = git("rev-parse", "HEAD")
            for package, expected in (
                ("@solana/kit", {(8, 6, n) for n in range(6)} | {(8, 5, 0), (8, 5, 1), (8, 4, 0)}),
                ("solana-transaction", {(6, 0, 0), (5, 1, 0)}),
                ("solana-go", {(1, 13, 0)}),
                ("@solana/web3.js", set()),
            ):
                self.assertEqual(rescan.library_versions(root, old, package), expected)
            git("remote", "add", "origin", root)
            claim = {"a/b": {"commit": old, "library": {"package": "@solana/kit", "version": "8.6.5"}}}
            with mock.patch.object(rescan, "UNTESTED", claim):
                self.assertIsNone(rescan.library_moved("a/b", root))
                (Path(root) / "package.json").write_text(lines["package.json"].replace("8.6.0", "8.7.0"))
                git("commit", "-qam", "b", "--no-gpg-sign")
                self.assertEqual(rescan.library_moved("A/b", root), "It now uses @solana/kit 8.7.0. We tested 8.6.5")
                self.assertIsNone(rescan.library_moved("c/d", root))

    def test_a_failed_library_lookup_keeps_the_scan(self):
        lost = subprocess.CalledProcessError(128, "git")
        with (
            mock.patch.object(rescan.audit, "score_checkout", return_value={"repo": "a/b"}),
            mock.patch.object(rescan, "verify_sources"),
            mock.patch.object(rescan, "verify_pins"),
            mock.patch.object(rescan, "library_moved", side_effect=lost),
        ):
            row, retest = rescan.scan_pq(None, None)
        self.assertEqual(row["repo"], "a/b")
        self.assertIn("could not be compared", retest)

    def run_main(self, heads, scan, client=lambda rule: None):
        """Run the script on copies of the data with GitHub and the scanner replaced."""
        with tempfile.TemporaryDirectory() as tmp:
            data = Path(tmp) / "data"
            data.mkdir()
            for name in ("scoreboard.json", "constellation.json"):
                (data / name).write_bytes((ROOT / "data" / name).read_bytes())
            before = {p.name: p.read_bytes() for p in data.iterdir()}
            saved = []
            with (
                mock.patch.object(rescan.audit, "DATA_DIR", data),
                mock.patch.object(rescan, "FOLLOWUPS", data / "followups.json"),
                mock.patch.object(rescan, "extractor"),
                mock.patch.object(rescan, "head", heads),
                mock.patch.object(rescan, "release", return_value=None),
                mock.patch.object(rescan, "client_release", client),
                mock.patch.object(rescan, "scan_pq", scan),
                mock.patch.object(rescan.constellation, "scan_repo", lambda row, checkouts, binary: row),
                mock.patch.object(rescan.audit, "write_reports", lambda rows, now: saved.append(rows)),
                mock.patch("sys.argv", ["rescan.py", "--report", str(Path(tmp) / "report.md")]),
                mock.patch("builtins.print"),
            ):
                error = None
                try:
                    rescan.main()
                except SystemExit as stop:
                    error = stop
            self.assertEqual({n: (data / n).read_bytes() for n in before}, before)
            followups = data / "followups.json"
            return saved, error, json.loads(followups.read_text()) if followups.exists() else None

    def changed_row(self, repo):
        """The published row at a new commit with one other result."""
        new = json.loads(json.dumps(ROWS[repo]))
        check = new["checks"]["wire_limit"]
        check["status"] = "PARTIAL" if check["status"] == "FAIL" else "FAIL"
        new["head_sha"] = "0" * 40
        return lambda row: "0" * 40 if row["repo"] == repo else row["head_sha"], new

    def test_replaces_one_row_and_keeps_the_rest(self):
        repo = "BitGo/BitGoJS"
        heads, new = self.changed_row(repo)
        saved, error, followups = self.run_main(heads, lambda item, binary: (new, None))
        self.assertEqual((error, followups), (None, []))
        expected = {name: row["head_sha"] for name, row in ROWS.items()} | {repo: "0" * 40}
        self.assertEqual({r["repo"]: r["head_sha"] for r in saved[0]}, expected)

    def test_a_changed_reader_keeps_the_old_row_until_it_is_retested(self):
        repo = "BitGo/BitGoJS"
        heads, new = self.changed_row(repo)
        saved, error, followups = self.run_main(
            heads, lambda item, binary: (new, f"{repo}: reader.ts changed since the V2 test")
        )
        self.assertEqual((saved, error), ([], None))
        self.assertEqual(followups, [{"repo": repo, "reason": "reader.ts changed since the V2 test."}])

    def test_a_row_whose_limit_covers_one_commit_waits_for_a_person(self):
        for claim in ("library_test", "no_reader", "tx_lifecycle"):
            repo = next(name for name, r in ROWS.items() if claim in r)
            heads, new = self.changed_row(repo)
            # A person moved the claim to the new commit, so the row can move too.
            saved, _, followups = self.run_main(heads, lambda item, binary, new=new: (new, None))
            self.assertEqual((len(saved), followups), (1, []))
            # So can a row whose claim a person replaced with a V2 test of its own code.
            tested = {k: v for k, v in new.items() if k != claim} | {"runtime_evidence": {"passed": 4}}
            saved, _, followups = self.run_main(heads, lambda item, binary, new=tested: (new, None))
            self.assertEqual((len(saved), followups), (1, []))
            del new[claim]
            new.pop("untested_reason", None)  # It covers the same commit as the claim.
            saved, error, followups = self.run_main(heads, lambda item, binary, new=new: (new, None))
            self.assertEqual((saved, error), ([], None))
            self.assertEqual([f["repo"] for f in followups], [repo])
            self.assertIn("Read the new code", followups[0]["reason"])

    def test_a_new_client_release_asks_for_a_person(self):
        client = lambda rule: "Jito 9.9.9 is out." if rule["repo"] == "jito-foundation/jito-solana" else None
        saved, error, followups = self.run_main(lambda row: row["head_sha"], None, client)
        self.assertEqual((saved, error), ([], None))
        self.assertEqual(followups, [{"repo": "jito-foundation/jito-solana", "reason": "Jito 9.9.9 is out."}])

    def test_many_failures_save_nothing(self):
        def offline(row):
            raise RuntimeError("Could not resolve host")

        saved, error, followups = self.run_main(offline, None)
        self.assertIn("Nothing was saved", str(error))
        self.assertEqual((saved, followups), ([], None))


if __name__ == "__main__":
    unittest.main()
