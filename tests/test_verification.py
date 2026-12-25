import json
import subprocess
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

import audit
import constellation
from verification import check as verifier
from verification.source import extractor, verify_sources
from scripts.refresh_prs import write_snapshot


ROOT = Path(__file__).resolve().parents[1]


class LeanSnapshotVerificationTests(unittest.TestCase):
    def _fixture_root(self, source: str) -> Path:
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        path = root / "src" / "client.ts"
        path.parent.mkdir(parents=True)
        path.write_text(source, encoding="utf-8")
        return root

    def _scoreboard_row(self):
        root = self._fixture_root(
            """import { findAssociatedTokenPda } from '@solana/kit';
export function getAssociatedTokenAddress(mint, owner) {
  return findAssociatedTokenPda({ mint, owner });
}
const tx = new TransactionMessage().setTransactionMessageFeePayerSigner(owner);
"""
        )
        item = ("Fixture", "example/scoreboard", "Fixture", None)
        meta = {
            "full_name": item[1],
            "stars": 1,
            "default_branch": "main",
            "pushed_at": "2026-12-23",
            "language": "TypeScript",
            "html_url": "https://github.com/example/scoreboard",
        }
        row = audit.analyze_checkout(item, root, meta, "a" * 40)
        row["source_check"] = verify_sources(extractor(), root, "scoreboard", row)
        return row

    def _constellation_row(self):
        root = self._fixture_root(
            """const estimate = await simulateAndUpdateComputeUnitLimit(tx);
setComputeUnitPrice({ microLamports: 1n });
setComputeUnitLimit({ units: estimate });
await sendTransaction(tx, { maxRetries: 3 });
await getSignatureStatuses([signature]);
"""
        )
        row = constellation.analyze(root, "example/constellation", "b" * 40)
        row.update(
            {
                "name": "Fixture",
                "repo": "example/constellation",
                "category": "Fixture",
                "url": "https://github.com/example/constellation",
                "stars": 1,
                "language": "TypeScript",
                "default_branch": "main",
                "head_sha": "b" * 40,
                "short_sha": "b" * 8,
            }
        )
        row["source_check"] = verify_sources(extractor(), root, "constellation", row)
        return row

    @staticmethod
    def _snapshot(row, index):
        return {
            "generated_at": "2026-12-23T00:00:00Z",
            "audit_date": "Dec 23, 2026",
            "total_repos": 1,
            "avg_score": row["score"],
            "repos": [row],
            "scanner_sha256": "fixture",
            "index": index,
        }

    def test_verifies_real_scoreboard_scanner_output(self):
        snapshot = self._snapshot(self._scoreboard_row(), "scoreboard")
        verifier.verify_snapshot("scoreboard", snapshot)

    def test_verifies_real_constellation_scanner_output(self):
        snapshot = self._snapshot(self._constellation_row(), "constellation")
        verifier.verify_snapshot("constellation", snapshot)

    def test_rejects_consistent_but_false_classification(self):
        snapshot = self._snapshot(self._scoreboard_row(), "scoreboard")
        row = snapshot["repos"][0]
        row["checks"]["off_curve"].update({"status": "FAIL", "points": 0})
        row["score"] -= 20
        snapshot["avg_score"] = row["score"]
        row["grade"] = "MODERATE" if row["score"] >= 50 else "LIMITED"
        with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
            verifier.verify_snapshot("scoreboard", snapshot)

    def test_rejects_false_constellation_pass_across_scopes(self):
        root = self._fixture_root("setComputeUnitPrice({ microLamports: 1n });")
        second = root / "src" / "limit.ts"
        second.write_text("setComputeUnitLimit({ units: 1000 });", encoding="utf-8")
        row = constellation.analyze(root, "example/cross-scope", "c" * 40)
        row.update(
            {
                "name": "Fixture",
                "repo": "example/cross-scope",
                "category": "Fixture",
                "url": "https://github.com/example/cross-scope",
                "stars": 1,
                "language": "TypeScript",
                "default_branch": "main",
                "head_sha": "c" * 40,
                "short_sha": "c" * 8,
            }
        )
        row["source_check"] = verify_sources(extractor(), root, "constellation", row)
        self.assertEqual(row["checks"]["fee_efficiency"]["points"], 10)
        row["checks"]["fee_efficiency"].update({"status": "PASS", "points": 20})
        row["score"] += 10
        row["grade"] = "MODERATE" if row["score"] >= 50 else "LIMITED"
        with self.assertRaisesRegex(RuntimeError, "Lean rejected"):
            verifier.verify_snapshot(
                "constellation", self._snapshot(row, "constellation")
            )

    def test_source_receipt_required(self):
        snapshot = self._snapshot(self._scoreboard_row(), "scoreboard")
        del snapshot["repos"][0]["source_check"]
        with self.assertRaisesRegex(ValueError, "Missing source check"):
            verifier.verify_snapshot("scoreboard", snapshot)

    def test_requires_scanner_inputs_on_every_row(self):
        snapshot = self._snapshot(self._scoreboard_row(), "scoreboard")
        del snapshot["repos"][0]["scanner_inputs"]
        with self.assertRaises(ValueError):
            verifier.verify_snapshot("scoreboard", snapshot)

    def test_rejects_unrecognized_scope_before_lean(self):
        row = self._constellation_row()
        row["scanner_inputs"] = [["price", "not_a_hit"]]
        with self.assertRaisesRegex(ValueError, "Unknown Constellation"):
            verifier.verify_snapshot(
                "constellation", self._snapshot(row, "constellation")
            )

    def test_pr_update_cannot_overwrite_invalid_score(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "scoreboard.json"
            data = self._snapshot(self._scoreboard_row(), "scoreboard")
            original = json.dumps(data).encode()
            path.write_bytes(original)
            data["avg_score"] = -1
            with self.assertRaisesRegex(ValueError, "average"):
                write_snapshot(path, original, data)
            self.assertEqual(original, path.read_bytes())

    def test_constellation_retains_previous_only_on_confirmed_404(self):
        from concurrent.futures import ThreadPoolExecutor

        row = self._constellation_row()
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "constellation.json"
            path.write_text(json.dumps(self._snapshot(row, "constellation")))
            with (
                patch.object(
                    constellation.concurrent.futures,
                    "ProcessPoolExecutor",
                    ThreadPoolExecutor,
                ),
                patch.object(
                    constellation,
                    "scan_repo",
                    side_effect=subprocess.CalledProcessError(1, "git"),
                ),
                patch.object(audit, "gh_meta") as meta,
            ):
                meta.side_effect = subprocess.CalledProcessError(
                    1, "gh", stderr="HTTP 404"
                )
                constellation.refresh([row], path)
                prior = path.read_bytes()
                self.assertIn("404", json.loads(prior)["repos"][0]["source_note"])
                meta.side_effect = subprocess.CalledProcessError(
                    1, "gh", stderr="HTTP 503"
                )
                with self.assertRaises(subprocess.CalledProcessError):
                    constellation.refresh([row], path)
                self.assertEqual(prior, path.read_bytes())

    def test_missing_lean_does_not_replace_scoreboard_files(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            snapshot = root / "scoreboard.json"
            summary = root / "AUDIT_SUMMARY.md"
            snapshot.write_text('{"previous": true}\n', encoding="utf-8")
            summary.write_text("previous summary\n", encoding="utf-8")
            with (
                patch.object(audit, "DATA_DIR", root),
                patch.object(audit, "BASE_DIR", root),
                patch.object(verifier, "LEAN", "missing-lean", create=True),
            ):
                with self.assertRaises((FileNotFoundError, RuntimeError)):
                    audit.write_reports(
                        [self._scoreboard_row()], datetime.now(timezone.utc)
                    )
            self.assertEqual(snapshot.read_text(), '{"previous": true}\n')
            self.assertEqual(summary.read_text(), "previous summary\n")

    def test_missing_lean_does_not_replace_constellation_file(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "constellation.json"
            path.write_text('{"previous": true}\n', encoding="utf-8")
            with (
                patch.object(verifier, "LEAN", "missing-lean", create=True),
            ):
                with self.assertRaises((FileNotFoundError, RuntimeError)):
                    constellation.write_report(
                        [self._constellation_row()], path, datetime.now(timezone.utc)
                    )
            self.assertEqual(path.read_text(), '{"previous": true}\n')

    def test_manifest_evidence_lines_match_github_anchors_with_unicode_and_crlf(self):
        item = ("Fixture", "example/lines", "Fixture", None)
        meta = {
            "full_name": item[1],
            "stars": 1,
            "default_branch": "main",
            "pushed_at": "2026-12-23",
            "language": "TypeScript",
            "html_url": "https://github.com/example/lines",
        }
        # Unicode line separator (\u2028) inside JSON/TOML must not increment line numbers.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "src").mkdir()
            (root / "src" / "a.ts").write_text("export const x = 1;\n", encoding="utf-8")
            (root / "package.json").write_text(
                '{\n  "description": "a\u2028b",\n  "dependencies": {\n    "@solana/web3.js": "^1.98.0"\n  }\n}\n',
                encoding="utf-8",
            )
            row = audit.analyze_checkout(item, root, meta, "a" * 40)
            self.assertEqual(row["checks"]["sdk_readiness"]["evidence"][0]["line"], 4)
            verify_sources(extractor(), root, "scoreboard", row)

        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "src").mkdir()
            (root / "src" / "lib.rs").write_text("pub fn f() {}\n", encoding="utf-8")
            (root / "Cargo.toml").write_text(
                "# note\u2028continued\n[package]\nname = \"demo\"\n",
                encoding="utf-8",
            )
            row = audit.analyze_checkout(item, root, meta, "a" * 40)
            self.assertEqual(row["checks"]["sdk_readiness"]["evidence"][0]["line"], 2)
            verify_sources(extractor(), root, "scoreboard", row)

        # CRLF endings must count as single line breaks and pass Lean evidence verification.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "src").mkdir()
            (root / "src" / "a.ts").write_bytes(b"export const x = 1;\r\n")
            (root / "package.json").write_bytes(
                b'{\r\n  "dependencies": {\r\n    "@solana/web3.js": "^1.98.0"\r\n  }\r\n}\r\n'
            )
            row = audit.analyze_checkout(item, root, meta, "a" * 40)
            self.assertEqual(row["checks"]["sdk_readiness"]["evidence"][0]["line"], 3)
            verify_sources(extractor(), root, "scoreboard", row)


if __name__ == "__main__":
    unittest.main()
