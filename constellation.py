#!/usr/bin/env python3
"""Measure transaction-client signals for New Constellation, independently of PQ."""

import argparse
import concurrent.futures
import hashlib
import json
import re
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

import audit
from verification.check import average, verify_snapshot
from verification.source import extractor, verify_sources

PAPER = "https://acrux.computer/paper/new-constellation-v1.0.pdf"
# Score evidence of client patterns, without inferring runtime behavior.
RULES = {
    "fee_efficiency": (
        "Fee and compute limit settings occur together.",
        "Found a fee or compute limit setting without its counterpart.",
        "Check the requested limit and the price per compute unit together.",
    ),
    "dynamic_compute": (
        "Compute estimation and a limit setting occur together.",
        "Found a compute estimate or measured usage without a subsequent limit setting.",
        "Compare simulated usage with the requested limit and allow a safety margin.",
    ),
    "expiry_retry": (
        "Found transaction expiry tracking and retry controls.",
        "Only one signal found for expiry tracking or transaction retries.",
        "Bound retries by the transaction lifetime and check for prior execution.",
    ),
    "routing": (
        "Found an explicit submission call targeting multiple proposers.",
        "Found leader fanout, a related routing technique for current networks.",
        "Review duplicate handling and the cost of sending to multiple proposers.",
    ),
    "bundle_ordering": (
        "Bundle observation and transaction confirmation occur together.",
        "Found bundle status tracking or simulation without a paired confirmation check.",
        "Check individual outcomes before relying on execution order across transactions.",
    ),
}
# Strip comments and quoted text, preserving line numbers. Retain only quoted
# RPC method names in method fields or explicit request calls.
RPC_METHOD = re.compile(
    r"""(?:["']?method["']?\s*:\s*|\b_?request\(\s*)["'](get(?:Inflight)?BundleStatuses|simulateBundle|getSignatureStatuses)["']"""
)
SIGNALS = {
    "price": r"\b(?:set(?:TransactionMessage)?(?:ComputeUnitPrice|PriorityFeeLamports)|set_compute_unit_price|getSetComputeUnitPriceInstruction)\s*\(",
    "limit": r"\b(?:set(?:TransactionMessage)?ComputeUnitLimit|set_compute_unit_limit|getSetComputeUnitLimitInstruction|simulate_and_update_compute_unit_limit)\s*\(",
    "estimate": r"\.(?:unitsConsumed|units_consumed)\b(?!\s*=[^=>])|\b(?:estimateComputeUnits?|estimateComputeBudgetLimit|estimate_compute_units|estimateComputeUnitLimitFactory|estimateComputeUnitLimit|simulate_and_update_compute_unit_limit|getComputeUnitEstimate(?:ForTransactionMessageFactory)?)\s*\(",
    "expiry": r"\.(?:lastValidBlockHeight|last_valid_block_height)\b|\b(?:lastValidBlockHeight|last_valid_block_height)\s*[,}]|\b(?:isBlockhashValid|is_blockhash_valid|assertTransactionWithinBlockheightLimit|waitForBlockHeightExceedence)\s*\(",
    "send": r"\b(?:send(?:AndConfirm)?(?:Raw|Encoded|Versioned)?Transaction|send_(?:and_confirm_)?transaction(?:_with_config)?|send_and_confirm_transaction_with_spinner(?:_and_(?:commitment|config))?|signAndSendTransactions?|send_and_confirm_transactions_in_parallel)\s*\(",
    "retry": r"\b(?:resendTransaction|retrySendTransaction|resend_transactions|retry_transactions)\s*\(",
    "fanout": r"\b(?:unique_leader_tpu_sockets|leader_send_fanout|send_to_leaders|sendTransactionToLeaders|get_leader_sockets)\s*\(",
    "proposers": r"\b(?:send(?:Raw)?TransactionToProposers|send_transaction_to_proposers|broadcastToProposers|broadcast_to_proposers)\s*\(",
    "bundle": r"\b(?:get(?:Inflight)?BundleStatuses|subscribeBundleResults|onBundleResult|simulateBundle|get_bundle_statuses|simulate_bundle)\s*\(",
    "confirm": r"\b(?:getSignatureStatuses|confirmTransaction|get_signature_statuses|confirm_transaction)\s*\(",
}
PATTERN = re.compile(
    "|".join(f"(?P<{key}>{pattern})" for key, pattern in SIGNALS.items())
)
# Skip the expensive lexer on unrelated files.
CANDIDATE = re.compile(
    r"compute|priority.?fee|block.?height|blockhash|bundle|units.?consumed|leaders?|proposers?|transaction",
    re.I,
)


def mask_source(text: str, *, rust: bool = False) -> str:
    """Mask comments and strings in linear time, retaining quoted RPC method calls."""
    if not RPC_METHOD.search(text):
        return audit.mask_non_code(text, rust=rust)
    rpcs = list(RPC_METHOD.finditer(text))
    result = []
    end = rpc_idx = 0
    for at, stop, _ in audit.non_code_spans(text, rust=rust):
        if at < end:
            continue
        while rpc_idx < len(rpcs) and (
            rpcs[rpc_idx].start() < end or rpcs[rpc_idx].end() <= at
        ):
            rpc_idx += 1
        if rpc_idx < len(rpcs) and rpcs[rpc_idx].start() <= at < rpcs[rpc_idx].end():
            rpc = rpcs[rpc_idx]
            r_start, r_end = rpc.start(), rpc.end()
            result.append(text[end:r_start])
            result.append("\n" * text.count("\n", r_start, r_end) + rpc[1] + "()")
            end = r_end
            rpc_idx += 1
            continue
        result.append(text[end:at])
        result.append(" " + "\n" * text.count("\n", at, stop))
        end = stop
    result.append(text[end:])
    return "".join(result)


ZERO_SETTING = re.compile(
    r"[ \t\n\r]*(?:\{[ \t\n\r]*(?:units|microLamports)[ \t\n\r]*:[ \t\n\r]*0(?:n|u32|u64)?[ \t\n\r]*[,}]|0(?:n|u32|u64)?[ \t\n\r]*[,)])"
)
# A one-unit budget is used for message sizing before building the real instructions.
SIZE_PLACEHOLDER = re.compile(
    r"[ \t\n\r]*(?:\{[ \t\n\r]*units[ \t\n\r]*:[ \t\n\r]*1(?:n|u32)?[ \t\n\r]*[,}]|1(?:n|u32)?[ \t\n\r]*[,)])"
)
RETRY_OPTION = re.compile(
    r"\b(?:maxRetries|max_retries)\s*:\s*(?:Some\(\s*)?([a-zA-Z_]\w*|\d+n?)"
)
BRACE = re.compile(r"[{}]")


def signals(text, rust=False, go=False, csharp=False):
    """Group matches by enclosing braces, including a separate top-level scope."""
    if not CANDIDATE.search(text):
        return []
    code = mask_source(text, rust=rust)
    if rust:
        code = audit.mask_rust_test_blocks(code)
    if go:
        code = audit.go_calls(code)
    elif csharp:
        code = audit.csharp_calls(code)
    scopes = {}
    stack = [-1]
    cursor = 0
    line = 1
    for match in PATTERN.finditer(code):
        key = match.lastgroup
        pos = match.start()
        for brace in BRACE.finditer(code, cursor, pos):
            if brace[0] == "{":
                stack.append(brace.start())
            elif len(stack) > 1:
                stack.pop()
        line += code.count("\n", cursor, pos)
        cursor = pos
        prefix = code[code.rfind("\n", 0, pos) + 1 : pos]
        if re.search(r"\b(?:fn|function|static|fun)\s+$", prefix):
            continue
        # Class methods and interface signatures may use the same names as calls.
        if (
            not rust
            and match[0].endswith("(")
            and re.fullmatch(
                r"\s*(?:@\w+(?:\([^)]*\))?\s+)*"
                r"(?:(?:async|public|private|protected|internal|readonly|abstract|final|static|override|virtual|sealed|suspend|synchronized|default|inline|open|partial|extern|native|fun)\s+)*"
                r"(?:<[\w\s,?]+>\s+)?"
                r"(?:(?!(?:return|await|yield|throw|case|else|new)\b)\w[\w.<>\[\]?]*(?:\s*,\s*\w[\w.<>\[\]?]*)*\s+)?",
                prefix,
            )
        ):
            end = audit.closing_delimiter(code, match.end())
            if re.match(r"\s*[:{]", code[end : end + 80]):
                continue
        if key in ("price", "limit") and ZERO_SETTING.match(code, match.end()):
            continue
        if key == "limit" and SIZE_PLACEHOLDER.match(code, match.end()):
            continue
        hits = scopes.setdefault(stack[-1], {})
        if key == "send":
            # Require retry options inside this call, not an unrelated config.
            end = audit.closing_delimiter(code, match.end())
            option = RETRY_OPTION.search(code, match.end(), end)
            if option and option[1] not in {
                "0",
                "0n",
                "None",
                "undefined",
                "null",
                "number",
            }:
                hits["retry"] = line + code.count("\n", pos, option.start())
                hits["send"] = line
        if key == "confirm" and "bundle" not in hits:
            continue
        if key == "limit" and "estimate" in hits:
            hits.setdefault("adjusted_limit", line)
        hits.setdefault(key, line)
        if match[0].startswith("simulate_and_update_compute_unit_limit"):
            hits.setdefault("estimate", line)
            hits.setdefault("adjusted_limit", line)
    return [scope for scope in scopes.values() if scope]


def candidates(hits):
    for key, left, right in (
        ("fee_efficiency", "price", "limit"),
        ("dynamic_compute", "estimate", "adjusted_limit"),
        ("expiry_retry", "expiry", "retry"),
        ("bundle_ordering", "bundle", "confirm"),
    ):
        primary = [hits[left]] if left in hits else []
        secondary = [hits[right]] if right in hits else []
        if key == "expiry_retry":
            secondary = (
                secondary + [hits["send"]] if secondary and "send" in hits else []
            )
        # A limit alone says nothing about estimation. Confirmation alone
        # says nothing about bundle handling.
        if not primary and key in ("dynamic_compute", "bundle_ordering"):
            continue
        if primary or secondary:
            yield key, 20 if primary and secondary else 10, primary + secondary
    if "proposers" in hits:
        yield "routing", 20, [hits["proposers"]]
    elif "fanout" in hits:
        yield "routing", 10, [hits["fanout"]]


# These folders answer RPC requests or define response types. They are server code, not a client.
# Keep this list equal to serverDir in verification/Source.lean.
SERVER_CODE = (
    "banks-server/",
    "rpc/src/",
    "src/discof/rpc/",
    "crates/core/src/rpc/",
    "crates/rpc-common/",
    "crates/rpc-responses-common/",
)


def source_files(root):
    for rel, path in audit.walk_source_files(root):
        if rel.startswith(SERVER_CODE):
            continue
        if any(
            part.lower()
            in {"gen", "generated", "bindings", "snapshots", "spec", "specs"}
            for part in Path(rel).parts
        ):
            continue
        if not rel.endswith((".generated.ts", "_test.c", "_test.h")):
            yield rel, path


# These send or price transactions in a way that no known call shows, such as their own transport,
# an API or a wrapper. A person read the named file. They count in the average without a signal.
SENDERS = {
    "bloXroute-Labs/solana-trader-quic-client-rust": "src/lib.rs",
    "blueshift-gg/quasar": "cli/src/deploy.rs",
    "Bulk-trade/bulk-client": "crates/cli/src/handlers/solana.rs",
    "Ellipsis-Labs/phoenix-sdk": "rust/crates/phoenix-sdk/src/sdk_client.rs",
    "fireblocks/solana-web3-adapter": "src/FireblocksConnectionAdapter.ts",
    "helius-labs/atlas-priority-fee-estimator": "src/rpc_server.rs",
    "jup-ag/cli": "src/clients/SwapClient.ts",
    "jup-ag/plugin": "src/data/UltraSwapService.ts",
    "marinade-finance/validator-bonds": "settlement-pipelines/src/init.rs",
    "MetaMask/solana-wallet-standard": "src/wallet.ts",
    "paulmillr/micro-sol-signer": "src/net.ts",
    "temporalxyz/nozomi-quic-client": "src/lib.rs",
    "temporalxyz/nozomi-sdk": "go/nozomi.go",
    "tensor-foundation/marketplace": "clients/anchor/src/tcomp/sdk.ts",
    "wormhole-foundation/native-token-transfers": "cli/src/solana/deploy.ts",
}


def analyze(root, repo, sha):
    best = {}
    scopes = set()
    count = 0
    for rel, path in source_files(root):
        count += 1
        text = path.read_text(encoding="utf-8", errors="replace")
        source = None
        for hits in signals(
            text,
            rel.lower().endswith(".rs"),
            rel.lower().endswith(".go"),
            rel.lower().endswith(".cs"),
        ):
            # Repeated scopes cannot change the maximum for any check.
            scopes.add(tuple(sorted(hits)))
            for key, points, lines in candidates(hits):
                if points <= best.get(key, (0,))[0]:
                    continue
                if source is None:
                    source = text.split("\n")
                evidence = []
                for n in sorted(set(lines)):
                    item = audit.make_evidence(repo, sha, rel, n, source[n - 1])
                    item["url"] = (
                        f"https://github.com/{repo}/blob/{sha}/{quote(rel)}#L{n}"
                    )
                    evidence.append(item)
                best[key] = (points, evidence)
    checks = {}
    for key, (full, partial, review) in RULES.items():
        points, evidence = best.get(key, (0, []))
        checks[key] = {
            "points": points,
            "status": {20: "PASS", 10: "PARTIAL", 0: "UNOBSERVED"}[points],
            "summary": {
                20: full,
                10: partial,
                0: "No matching client signal found in the scanned source.",
            }[points],
            "fix": review,
            "evidence": evidence,
        }
    score = sum(c["points"] for c in checks.values())
    grade = (
        "BROAD"
        if score >= 80
        else "MODERATE"
        if score >= 50
        else "LIMITED"
        if score
        else "UNOBSERVED"
    )
    return dict(
        score=score,
        grade=grade,
        files_scanned=count,
        checks=checks,
        scanner_inputs=[list(scope) for scope in sorted(scopes)],
        **({} if scopes or repo in SENDERS else {"no_client": True}),
    )


def scan_repo(row, checkouts, binary):
    repo = row["repo"]
    paths = audit.SOLANA_PATHS.get(repo)
    with tempfile.TemporaryDirectory(prefix="newcon-") as temp:
        # A folder-limited scan needs its own clone, even next to local checkouts.
        if checkouts is None or paths:
            root = Path(temp)
            sha = audit.clone_snapshot(repo, row["default_branch"], root, paths)
        else:
            root = checkouts / repo

            def git(*args):
                return subprocess.check_output(
                    ["git", "-C", root, *args], text=True
                ).strip()

            if (
                Path(git("rev-parse", "--show-toplevel")) != root.resolve()
                or git("remote", "get-url", "origin")
                != f"https://github.com/{repo}.git"
                or git("branch", "--show-current") != row["default_branch"]
                or git("status", "--porcelain", "--ignored")
            ):
                raise ValueError(f"Expected clean checkout of {repo}")
            sha = git("rev-parse", "HEAD")
        metadata = {
            k: row[k]
            for k in (
                "name",
                "repo",
                "category",
                "url",
                "stars",
                "language",
                "default_branch",
            )
        }
        if repo in SENDERS and not (root / SENDERS[repo]).is_file():
            raise ValueError(f"{SENDERS[repo]} is gone. Read the new sending code and update SENDERS")
        result = dict(
            **metadata, head_sha=sha, short_sha=sha[:8], **analyze(root, repo, sha)
        )
        result["source_check"] = verify_sources(binary, root, "constellation", result)
        if paths:
            result["scanned_paths"] = [p for p in paths if not p.endswith(".json")]
        return result


def refresh(rows, output, checkouts=None):
    if not rows or len({r["repo"] for r in rows}) != len(rows):
        raise ValueError("Expected a non-empty list of unique repositories")
    results = []
    binary = extractor()
    with concurrent.futures.ProcessPoolExecutor(max_workers=5) as pool:
        jobs = {pool.submit(scan_repo, row, checkouts, binary): row for row in rows}
        for job in concurrent.futures.as_completed(jobs):
            row = jobs[job]
            try:
                result = job.result()
            except subprocess.CalledProcessError:
                # A clone failure alone is not evidence that a repository is gone.
                if checkouts is not None or not output.exists():
                    raise
                try:
                    audit.gh_meta(row["repo"], row["default_branch"])
                except subprocess.CalledProcessError as error:
                    if "HTTP 404" not in (error.stderr or ""):
                        raise
                    prior = json.loads(output.read_text())["repos"]
                    result = next((r for r in prior if r["repo"] == row["repo"]), None)
                    if result is None:
                        raise
                    result.setdefault(
                        "source_note",
                        f"GitHub returned 404 during this scan. This result uses the last verified commit, {result['short_sha']}.",
                    )
                else:
                    raise
            if result["repo"] != row["repo"] or not result["files_scanned"]:
                raise ValueError(f"Incomplete scan of {row['repo']}")
            results.append(result)
    write_report(results, output, datetime.now(timezone.utc))


def write_report(results, output, now):
    results.sort(key=lambda r: (-r["score"], r["repo"].lower()))
    snapshot = {
        "generated_at": now.isoformat(timespec="seconds").replace("+00:00", "Z"),
        "audit_date": f"{now:%b} {now.day}, {now.year}",
        "proposal": "New Constellation v1.0",
        "paper": PAPER,
        "rubric_version": 1,
        "scanner_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "total_repos": len(results),
        "avg_score": average(results),
        "repos": results,
    }
    # Keep the independently verified PR feed when refreshing only the score.
    previous = json.loads(output.read_text(encoding="utf-8")) if output.exists() else {}
    audit.retain_pr_history(snapshot, previous)
    with tempfile.TemporaryDirectory(dir=output.parent) as directory:
        staged = Path(directory) / output.name
        staged.write_text(
            json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        verify_snapshot("constellation", json.loads(staged.read_text()))
        staged.replace(output)
    counted = sum("no_client" not in r for r in results)
    print(f"Scanned {len(results)} repositories, average {snapshot['avg_score']}/100 over {counted}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--checkouts",
        type=Path,
        help="Reuse clean owner/repo working trees at their checked-out revisions.",
    )
    args = parser.parse_args()
    repositories = json.loads((audit.DATA_DIR / "scoreboard.json").read_text())["repos"]
    if {r["repo"].lower() for r in repositories} != {i[1].lower() for i in audit.REPOS}:
        raise ValueError("The repository list changed. Run audit.py --missing first.")
    refresh(repositories, audit.DATA_DIR / "constellation.json", args.checkouts)
