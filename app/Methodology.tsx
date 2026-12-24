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
            Each source check contributes 14 points for a pass, 7 for partial
            evidence and 0 for a failure. The highest stable version tested must
            pass every valid V2 fixture to earn 30 runtime points. SDK decoders
            must reproduce the original bytes. Validator parsers must read the
            transaction. Ledger must parse the message without blind signing.
            Partial results and missing tests earn no runtime points. If the
            build reads none of the fixtures, the overall score cannot exceed
            40. The same limit applies when a project relies on a library that
            reads none. A project with no transaction reader has nothing to
            test. We score it out of 70 and leave it out of the average. It
            shows as source strong with at least 56 points and no failed check,
            and as source partial otherwise. Neither says that we ran its code.
            Experimental builds earn no points. The tested release may differ
            from the scanned commit. Checks for missing dependencies may have no
            source line to cite. Readiness is broad at 80-100 points, moderate
            at 50-79, limited at 25-49 and minimal below 25. A pass can mean the
            scanner found nothing to flag. The wire check looks for unresolved
            legacy limits. A V1 constant cannot clear a flagged cap. A pass does
            not prove larger transactions work. The{" "}
            <a href="/transactions/#wire-boundaries">8 and 12 KiB probes</a> are
            separate from the scored Edgenet tests. The SDK check only shows
            which library a repository uses. For results from running the code,
            see <a href="/transactions/#sdk-tests">the SDK tests</a>. The index
            covers public repositories, so the Phantom and Backpack wallet apps
            are not scored. The scanner reads TypeScript, JavaScript, Rust, Go
            and C. ML-DSA code that signs something else, such as validator
            votes or API requests, does not count. Libraries in Python, C#, Java
            and Kotlin are in the SDK tests instead, together with the Go
            library. In repositories that cover many chains, we scan only the
            Solana folders. A few size limits that belong to the legacy format
            were checked by hand and do not count.
          </p>
        )}
        <p>
          On each scan, Lean checks file selection and how the scanner masks
          comments and strings. It rechecks all five Constellation signal groups
          and eight of the 20 PQ inputs. Lean then recalculates the verdicts,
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
