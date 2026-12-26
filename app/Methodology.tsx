"use client";
import { useRef } from "react";
import { checksFor, type IndexKind } from "../lib/audit";
import { source } from "../lib/site";
import Icon from "./Icon";
export default function Methodology({
  kind,
  version,
}: {
  kind: IndexKind;
  version: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const isCon = kind === "constellation";
  return (
    <>
      <button
        id="methodology-btn"
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon path="M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20M12 11v6M12 7v1" />{" "}
        Methodology
      </button>
      <dialog
        id="info"
        aria-labelledby="method-title"
        ref={dialog}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="flex dialog-head">
          <h2 id="method-title">Audit methodology</h2>
          <button
            type="button"
            id="close-info"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        {isCon ? (
          <p>
            New Constellation is a proposal. These five static checks look for
            transaction handling in each repository. Each signal is scored
            independently of the PQ audit.
          </p>
        ) : (
          <p>
            Five static checks score the recorded commit for each repository
            against Solana Edgenet {version} (ML-DSA-44 and Transaction V2). The
            scanner uses one branch per repository, usually the default. PRs,
            issues and other branches do not contribute points. The repository
            list flags unavailable branch tips.
          </p>
        )}
        <ol id="methodology-list">
          {checksFor(kind).map((c) => (
            <li key={c.key}>{c.label}</li>
          ))}
        </ol>
        {isCon ? (
          <p>
            Each check awards 20 points for the full pattern, 10 for partial
            evidence and 0 when unobserved. Paired signals must share a code
            block or appear at the top level of the same file. A low score can
            mean the repository delegates transaction submission.{" "}
            <a href="#scoring" onClick={() => dialog.current?.close()}>
              See the scoring rules
            </a>
            .
          </p>
        ) : (
          <p>
            SolPQ uses a Lean-verified two-track 100-point model. Track 1 covers
            transaction-handling repositories (validators, wallets, SDKs,
            explorers, indexers, and tx-lifecycle repos), where 100 means fully
            quantum ready: five static source checks contribute up to 50 points
            (10 for pass, 5 for partial, 0 for fail), 20 points for passing
            every valid 8 KiB V2 fixture on the newest stable build tested, 10
            points for passing the{" "}
            <a href="/transactions/#wire-boundaries">12 KiB wire probes</a>{" "}
            without an 8 KiB cap (requires a V2 pass), and 20 points for
            verified end-to-end post-quantum signing and verification runtime
            tests in a stable release (currently 0 across the index). Full
            credit on the signature check requires post-quantum signature
            support without hardcoded 64-byte signature sizes; absence of
            Ed25519 coupling without post-quantum support earns partial credit.
            Pure non-JS repositories with no JS manifest or legacy web3.js calls
            pass the SDK check without penalty. SDK decoders must reproduce the
            original bytes. Validator parsers must read the transaction. Ledger
            must parse the message without blind signing. Partial results and
            missing tests earn no runtime points. If the build reads none of the
            V2 fixtures, or relies on a library that reads none, the overall
            score cannot exceed 30. Transaction-lifecycle repos with no
            standalone decoder cap at 50 until runtime-tested and are left out
            of the tested reader average. Track 2 covers on-chain programs,
            IDLs, and frameworks with no wire transaction reader: their five
            applicable source checks score out of 100 (20/10/0 each), reaching
            100/100 for PQ-native programs with 5/5 passes and 90/100 for
            zero-breakage non-crypto programs, while any breakage failure
            (off-curve, wire limit, or Ed25519 assumptions) caps the score at
            60/100. Track 2 is excluded from the transaction-handling average
            and grouped after Track 1 in the default view. Experimental builds
            earn no points. The tested release may differ from the scanned
            commit. Checks for missing dependencies may have no source line to
            cite. Track 1 readiness is broad at 80-100 points, moderate at
            50-79, limited at 25-49 and minimal below 25. A pass can mean the
            scanner found nothing to flag, except on signatures and JS SDKs. For
            results from running the code, see{" "}
            <a href="/transactions/#sdk-tests">the SDK tests</a>. The index
            covers public repositories, so the Phantom and Backpack wallet apps
            are not scored. The scanner reads TypeScript, JavaScript, Rust, Go,
            C, C#, Java and Kotlin. ML-DSA code that signs something else, such
            as validator votes or API requests, does not count. In repositories
            that cover many chains, we scan only the Solana folders.{" "}
            <a href="/#scoring" onClick={() => dialog.current?.close()}>
              See the full 50/20/10/20 breakdown
            </a>
            .
          </p>
        )}
        <p>
          On each scan, Lean checks file selection and how the scanner masks
          comments and strings. It rechecks all five Constellation signal groups
          and eight of the 22 PQ inputs. Lean then recalculates the verdicts,
          points, total and grade. Both scanners can miss patterns.
          Switchboard’s archived results have only score and grade checks.{" "}
          <a href={source + "#verify-the-published-scores"}>
            Run the Lean checks
          </a>
        </p>
        <small>
          Found a mistake in the index? Report it on{" "}
          <a href={source} target="_blank" rel="noopener noreferrer">
            0xNyk/solana-pq-readiness
          </a>
          .
        </small>
      </dialog>
    </>
  );
}
