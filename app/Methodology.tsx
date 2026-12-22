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
            repository list flags any unavailable branch tips.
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
            Each pass earns 20 points, a partial earns 10, and a failure earns
            0. The total score is out of 100. Evidence links point to the
            audited commit. Checks for missing dependencies may have no source
            line to cite.
          </p>
        )}
        <small>
          Want to dispute a finding or submit a fix? Open a PR on{" "}
          <a href={source} target="_blank" rel="noopener noreferrer">
            0xNyk/solana-pq-readiness
          </a>
          .
        </small>
      </dialog>
    </>
  );
}
