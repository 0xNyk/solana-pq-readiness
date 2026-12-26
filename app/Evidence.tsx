import CopyCommand from "./CopyCommand";
import { offlineSigners } from "../lib/offlineSigners";
import { guideLink } from "../lib/site";
import {
  answers,
  checksFor,
  support,
  supportColumns,
  runtimeLabels,
  runtimeState,
  type IndexKind,
  type Repository,
  type SizeProbes,
} from "../lib/audit";
import PathToMax from "./PathToMax";
import { sourceBuilt } from "../lib/parsers";
import { receiptFor } from "../lib/receipts";
function BoundaryResults({
  probes,
  listed = true,
  experimental = false,
}: {
  probes?: SizeProbes;
  /** The transactions page lists the published SDK builds only. */
  listed?: boolean;
  experimental?: boolean;
}) {
  if (!probes) return null;
  const counts = probes.exact_at_limit;
  return (
    <>
      {" "}
      {listed ? (
        <a href="/transactions/#wire-boundaries">Offline round trips</a>
      ) : (
        "Offline round trips"
      )}{" "}
      at 8 KiB: {counts["8192"].passed}/{counts["8192"].tested} · at 12 KiB:{" "}
      {counts["12288"].passed}/{counts["12288"].tested}.{" "}
      {experimental
        ? "Experimental preview probes are unscored."
        : "Passing 12 KiB adds 10 points when V2 runtime tests also pass and no 8 KiB cap applies."}
    </>
  );
}

const states: Record<string, [string, string]> = {
  PASS: ["Pass", "✓"],
  PARTIAL: ["Partial", "−"],
  UNOBSERVED: ["Unobserved", "·"],
  FAIL: ["Fail", "×"],
};
export function Badge({ status, label }: { status: string; label?: string }) {
  const [title, symbol] = states[status];
  return (
    <span
      className={"state " + status}
      role="img"
      aria-label={label ? label + ": " + title : title}
      title={title}
    >
      {symbol}
    </span>
  );
}

function ReceiptNote({ repo }: { repo: Repository }) {
  const receipt = receiptFor(repo.repo);
  if (!receipt) return null;
  return (
    <div className="receipt-callout">
      <p>
        The scanner examined the source at <code>{repo.short_sha}</code>.{" "}
        {receipt.summary}
      </p>
      <p className="receipt-callout-links">
        {receipt.links.map((link) => (
          <a key={link.href} href={link.href}>
            {link.label}
          </a>
        ))}
      </p>
    </div>
  );
}

export function Evidence({
  repo,
  kind = "pq",
  nextStepsId,
}: {
  repo: Repository;
  kind?: IndexKind;
  nextStepsId?: string;
}) {
  // A source note means that GitHub no longer serves this repository, so links into it are dead.
  const gone = !!repo.source_note;
  const signer =
    kind === "pq"
      ? offlineSigners.find((s) => s.repo === repo.repo)
      : undefined;
  const commit = `${repo.default_branch}@${repo.short_sha}`;
  return (
    <div className="details">
      <div className="flex details-meta">
        <b>{repo.name}</b>
        <span>
          {repo.category} · {repo.language} ·{" "}
          {repo.stars.toLocaleString("en-US")} stars ·{" "}
          {repo.files_scanned.toLocaleString("en-US")} files scanned
        </span>
        {gone ? (
          <span className="mono">{commit}</span>
        ) : (
          <a
            className="mono"
            target="_blank"
            rel="noreferrer"
            href={repo.url + "/commit/" + repo.head_sha}
          >
            {commit}
          </a>
        )}
        <div className="meta-actions">
          {!gone && (
            <a target="_blank" rel="noreferrer" href={repo.url}>
              View on GitHub
            </a>
          )}
          <a
            target="_blank"
            rel="noreferrer"
            href={
              "https://github.com/0xNyk/solana-pq-readiness/issues/new?title=" +
              encodeURIComponent(
                "Review " +
                  repo.repo +
                  " at " +
                  repo.short_sha +
                  " (" +
                  kind +
                  ")",
              )
            }
          >
            Report a scoring issue
          </a>
        </div>
      </div>
      {repo.source_note && <p className="check-summary">{repo.source_note}</p>}
      {kind === "pq" && (
        <dl className="support check-summary">
          {supportColumns.map(({ key, column }) => {
            const { answer, why } = support(repo)[key];
            return (
              <div key={key}>
                <dt>{column}</dt>
                <dd>
                  <span className="answer" data-answer={answer}>
                    {answers[answer]}
                  </span>{" "}
                  {why}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {kind === "pq" && <PathToMax repo={repo} id={nextStepsId} />}
      {kind === "pq" && repo.runtime_status && (
        <div className="runtime-summary check-summary">
          <strong>
            {repo.source_only
              ? "Programs & tools (source-only)"
              : runtimeLabels[runtimeState(repo)]}{" "}
            · {repo.score}/{repo.max_score ?? 100}{" "}
            {repo.no_reader ? "from source checks only" : "overall"}
          </strong>
          <p>
            {repo.source_only ? (
              <>
                Source {repo.source_points}/100 · Not counted in the
                transaction-handling average
                {repo.score < (repo.source_points ?? 0) &&
                  " · Breakage FAIL caps score at 60"}
              </>
            ) : (
              <>
                Source {repo.source_points}/50 ·{" "}
                {repo.no_reader
                  ? "Transaction-handling track · Not counted in the tested reader average"
                  : `V2 8 KiB ${repo.runtime_points}/20 · 12 KiB ${repo.kib12_points ?? 0}/10 · PQ runtime ${repo.pq_runtime_points ?? 0}/20`}
                {(repo.runtime_status === "FAILED" ||
                  repo.library_test?.passed === 0) &&
                  " · Overall score capped at 30"}
              </>
            )}
          </p>
          {repo.runtime_evidence ? (
            <>
              <p>
                {(repo.runtime_evidence.source_built ||
                  sourceBuilt.includes(repo.runtime_evidence.package)) && (
                  <>This test used a parser built from pinned source. </>
                )}
                On {repo.runtime_evidence.tested_at.slice(0, 10)},{" "}
                {repo.runtime_evidence.package} ({repo.runtime_evidence.version}
                ) passed {repo.runtime_evidence.passed} of{" "}
                {repo.runtime_evidence.fixtures} valid V2 fixtures.{" "}
                {repo.runtime_evidence.decoder && (
                  <>
                    The SDK used its installed {repo.runtime_evidence.decoder}{" "}
                    decoder.{" "}
                  </>
                )}
                {repo.runtime_evidence.entry && (
                  <>
                    The test called{" "}
                    <code style={{ overflowWrap: "anywhere" }}>
                      {repo.runtime_evidence.entry}
                    </code>
                    .{" "}
                  </>
                )}
                <a
                  href={
                    repo.runtime_evidence.entry
                      ? "/transactions/#project-tests"
                      : repo.runtime_evidence.decoder
                        ? "/transactions/#code-matrix"
                        : "/transactions/#sdk-tests"
                  }
                >
                  See compatibility tests
                </a>
                <BoundaryResults
                  probes={repo.runtime_evidence.size_probes}
                  listed={!repo.runtime_evidence.entry}
                />
              </p>
              {repo.runtime_evidence.experimental?.map((build) => (
                <p key={build.version} style={{ overflowWrap: "anywhere" }}>
                  Experimental {build.version} passed {build.passed} of{" "}
                  {repo.runtime_evidence?.fixtures} fixtures. Only the stable
                  release counts toward this score.
                  <BoundaryResults probes={build.size_probes} experimental />
                </p>
              ))}
              <details>
                <summary>V2 results by transaction size</summary>
                <ul>
                  {repo.runtime_evidence.outcomes.map((item) => (
                    <li key={item.transaction}>
                      {item.bytes.toLocaleString("en-US")} B ·{" "}
                      {item.result === "ok" ? "passed" : item.result}
                      {" · "}
                      <code title={item.transaction}>
                        {item.transaction.slice(0, 12)}
                      </code>
                    </li>
                  ))}
                </ul>
                <a href="https://github.com/0xNyk/solana-pq-readiness/blob/main/compat/wires.json">
                  View original transaction bytes
                </a>
              </details>
            </>
          ) : (
            <p>
              {repo.source_only && repo.no_reader ? (
                <>
                  We found no shipped code here that decodes a raw transaction
                  at commit <code>{repo.no_reader.commit.slice(0, 8)}</code>. As
                  an on-chain program, IDL, or framework, its five applicable
                  source checks are scored out of 100 (capped at 60 on any
                  breakage failure) and excluded from the transaction-handling
                  average.
                </>
              ) : repo.no_reader ? (
                <>
                  We found no shipped code here that decodes a raw transaction
                  at commit <code>{repo.no_reader.commit.slice(0, 8)}</code>.{" "}
                  {repo.tx_lifecycle ? (
                    <>
                      {repo.tx_lifecycle.reason} Because it participates in the
                      transaction lifecycle, source checks alone earn up to 50
                      points until V2 runtime handling is tested.{" "}
                    </>
                  ) : (
                    <>Source checks alone can earn up to 50 points. </>
                  )}
                  <a href="/developers/#runtime-tests">
                    How to test your build
                  </a>
                </>
              ) : (
                <>
                  We have no scored V2 test for this project.{" "}
                  {repo.untested_reason}{" "}
                  {repo.library_test && <>We tested its library instead.</>}{" "}
                  Source checks alone can earn up to 50 points.{" "}
                  <a href="/developers/#runtime-tests">
                    How to test your build
                  </a>
                </>
              )}
            </p>
          )}
        </div>
      )}
      {repo.source_check && (
        <details className="check-summary" style={{ overflowWrap: "anywhere" }}>
          <summary>Reproduce the source check</summary>
          <p>
            From the dashboard repository, follow the{" "}
            <a href="https://github.com/0xNyk/solana-pq-readiness#verify-the-published-scores">
              setup instructions
            </a>{" "}
            and run this command to fetch the recorded commit and compare the
            results.
          </p>
          <CopyCommand
            text={`python3 -m verification.replay ${repo.repo}${kind === "constellation" ? " --index constellation" : ""}`}
          />
          <p>
            Input digest (SHA-256) for{" "}
            {repo.source_check.files.toLocaleString("en-US")} source files and{" "}
            {repo.source_check.manifests.toLocaleString("en-US")} manifests
          </p>
          <code>{repo.source_check.sha256}</code>
        </details>
      )}
      {repo.review_note && <p className="check-summary">{repo.review_note}</p>}
      {signer && (
        <div className="check-summary signer-links">
          <a href={signer.evidence}>{signer.label} ↗</a>
          <a href="/roadmap/#offline-signing">Compare offline signers →</a>
        </div>
      )}
      {repo.scanned_paths && (
        <p className="check-summary">
          This repository covers many chains. We scanned only its Solana code:{" "}
          {repo.scanned_paths.map((path, i) => (
            <span key={path}>
              {i > 0 && ", "}
              <code>{path}</code>
            </span>
          ))}
          .
        </p>
      )}
      {kind === "pq" && <ReceiptNote repo={repo} />}
      {checksFor(kind).map(({ key, label }) => {
        const c = repo.checks[key];
        return (
          <div className="check" key={key}>
            <div className="flex check-head">
              <Badge status={c.status} />
              <span>{label}</span>
              <span className="check-pts">
                {kind === "pq" && !repo.source_only ? c.points / 2 : c.points}/
                {kind === "pq" && !repo.source_only ? 10 : 20}
              </span>
            </div>
            <div className="check-summary">{c.summary}</div>
            {c.fix && c.status !== "PASS" && (
              <div className="check-fix">
                {kind === "pq" ? (
                  <strong>Fix:</strong>
                ) : (
                  <strong>Review</strong>
                )}{" "}
                {c.fix}
              </div>
            )}
            {c.status !== "PASS" && (
              <a
                className="check-guide"
                href={guideLink(
                  repo.repo,
                  `check-${key}`,
                  kind === "constellation",
                )}
                aria-label={"How to test " + label}
              >
                How to test this check →
              </a>
            )}
            {!!c.evidence.length && (
              <div className="evidence-list">
                {c.evidence.map((ev, i) => (
                  <div className="evidence-item" key={i}>
                    {gone ? (
                      <span className="mono">
                        {ev.file}:{ev.line}
                      </span>
                    ) : (
                      <a
                        className="evidence-link"
                        href={ev.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {ev.file}:{ev.line}
                      </a>
                    )}
                    {ev.snippet && (
                      <pre className="evidence-snippet">{ev.snippet}</pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
