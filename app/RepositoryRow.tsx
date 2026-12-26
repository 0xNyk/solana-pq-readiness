"use client";
import { memo, useEffect, useRef, useState } from "react";
import {
  answers,
  checksFor,
  runtimeEvidenceDigest,
  runtimeLabels,
  runtimeState,
  supportColumns,
  tierLabel,
  tierOf,
  tiers,
  type Repository,
  type Summary,
} from "../lib/audit";
import { Badge, Evidence } from "./Evidence";
import { markResult } from "./ResultsNavigation";
import { reportPath } from "../lib/site";
import { logos } from "../lib/logos";

// Only retain verified responses for the lifetime of this dashboard snapshot.
const evidence = new WeakMap<Summary, Repository>();

function matchesRuntimeEvidence(
  data: Repository["runtime_evidence"],
  expected: Summary["runtime_evidence"],
) {
  if (!expected) return data === undefined;
  if (!data) return false;
  if (
    data.package !== expected.package ||
    data.version !== expected.version ||
    data.passed !== expected.passed ||
    data.unreadable !== expected.unreadable ||
    data.fixtures !== expected.fixtures ||
    data.tested_at !== expected.tested_at ||
    !Array.isArray(data.outcomes) ||
    data.outcomes.length !== expected.fixtures
  ) {
    return false;
  }
  let passed = 0;
  let unreadable = 0;
  for (const outcome of data.outcomes) {
    if (
      typeof outcome?.transaction !== "string" ||
      typeof outcome.bytes !== "number" ||
      typeof outcome.result !== "string"
    ) {
      return false;
    }
    if (outcome.result === "ok") passed += 1;
    else if (outcome.result === "cannot read") unreadable += 1;
  }
  return (
    passed === expected.passed &&
    unreadable === expected.unreadable &&
    runtimeEvidenceDigest(data) === expected.digest
  );
}

function matchesRow(data: Repository, row: Summary) {
  const kind = row.kind ?? "pq";
  return (
    data?.repo === row.repo &&
    data.head_sha === row.head_sha &&
    data.source_note === row.source_note &&
    data.short_sha === row.head_sha.slice(0, 8) &&
    data.name === row.name &&
    data.category === row.category &&
    data.language === row.language &&
    data.score === row.score &&
    (data.max_score ?? 100) === (row.max_score ?? 100) &&
    data.source_score === row.source_score &&
    data.source_points === row.source_points &&
    (kind === "constellation"
      ? data.runtime_points === undefined
      : typeof data.runtime_points === "number" &&
        data.runtime_points === (row.runtime_points ?? 0)) &&
    (data.kib12_points ?? 0) === (row.kib12_points ?? 0) &&
    (data.pq_runtime_points ?? 0) === (row.pq_runtime_points ?? 0) &&
    Boolean(data.source_only) === Boolean(row.source_only) &&
    !(data.source_only && data.tx_lifecycle) &&
    (!data.tx_lifecycle || typeof data.tx_lifecycle.reason === "string") &&
    (kind === "constellation" || runtimeState(data) === row.runtime_status) &&
    (kind === "constellation" ||
      (data.library_test?.package ?? undefined) === row.library_package) &&
    matchesRuntimeEvidence(data.runtime_evidence, row.runtime_evidence) &&
    data.grade === row.grade &&
    typeof data.stars === "number" &&
    typeof data.files_scanned === "number" &&
    data.url === "https://github.com/" + row.repo &&
    checksFor(kind).every(({ key }, index) => {
      const item = data.checks?.[key];
      return (
        item?.status === row.statuses[index] &&
        typeof item.summary === "string" &&
        typeof item.fix === "string" &&
        typeof item.points === "number" &&
        Array.isArray(item.evidence) &&
        item.evidence.every(
          (source) =>
            typeof source?.url === "string" &&
            source.url.startsWith(data.url + "/blob/" + row.head_sha + "/") &&
            typeof source.file === "string" &&
            typeof source.line === "number" &&
            typeof source.snippet === "string",
        )
      );
    })
  );
}

function Details({ row, onRetry }: { row: Summary; onRetry: () => void }) {
  const kind = row.kind ?? "pq";
  const [repo, setRepo] = useState(() => evidence.get(row));
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (repo) return;
    const controller = new AbortController();
    async function load() {
      const response = await fetch(
        (kind === "constellation" ? "/constellation" : "") +
          "/evidence/" +
          row.head_sha +
          ".json",
        {
          signal: controller.signal,
        },
      );
      if (!response.ok) throw Error();
      const data: Repository = await response.json();
      if (!matchesRow(data, row)) throw Error();
      if (controller.signal.aborted) return;
      evidence.set(row, data);
      setRepo(data);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [row, kind, repo, attempt]);
  if (!repo)
    return (
      <div className="details flex evidence-error">
        <span role="status">
          {error
            ? "Evidence unavailable. Reopen this row or try again."
            : "Loading evidence…"}
        </span>
        {error && (
          <button
            type="button"
            onClick={() => {
              onRetry();
              setError(false);
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </button>
        )}
      </div>
    );
  return <Evidence repo={repo} kind={kind} />;
}
export default memo(function RepositoryRow({
  row,
  extra,
}: {
  row: Summary;
  extra?: boolean;
}) {
  const kind = row.kind ?? "pq";
  const maxScore = row.max_score ?? 100;
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const color = tiers[tierOf(row)].color;
  const grade = tierLabel(row);
  const logo = logos[row.repo];
  return (
    <div role="listitem" data-extra={extra ? "" : undefined}>
      <div className="repo-line">
        <button
          type="button"
          ref={trigger}
          className="grid row"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="identity">
            <span className="logo" aria-hidden="true">
              {logo && !failed ? (
                <img
                  src={"/logos/" + logo + ".webp"}
                  alt=""
                  width="30"
                  height="30"
                  loading="lazy"
                  decoding="async"
                  onError={() => setFailed(true)}
                />
              ) : (
                row.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((s) => s[0])
                  .join("")
                  .toUpperCase()
              )}
            </span>
            <span>
              {row.name}
              <small>{row.repo}</small>
              {row.no_client && (
                <small className="runtime-state">No sending code found</small>
              )}
              {row.runtime_status && (
                <small
                  className="runtime-state"
                  data-runtime={row.runtime_status}
                >
                  {row.source_only
                    ? "Source-only track"
                    : runtimeLabels[row.runtime_status]}
                  {row.untested_label && ` · ${row.untested_label}`}
                </small>
              )}
            </span>
          </span>
          {row.support && (
            <span className="answers">
              {supportColumns.map(({ key, column }) => (
                <span
                  className="answer"
                  data-answer={row.support![key]}
                  key={key}
                >
                  <span className="answer-name">{column}: </span>
                  {row.support![key] === "NOT_APPLICABLE" ? (
                    <span title={answers.NOT_APPLICABLE}>
                      <span aria-hidden="true">–</span>
                      <span className="assistive not-applicable">
                        {answers.NOT_APPLICABLE}
                      </span>
                    </span>
                  ) : (
                    answers[row.support![key]]
                  )}
                </span>
              ))}
            </span>
          )}
          {checksFor(kind).map(({ key, label }, i) => (
            <Badge key={key} status={row.statuses[i]} label={label} />
          ))}
          <span
            style={{ "--c": "var(--" + color + ")" } as React.CSSProperties}
          >
            <span className="score">
              <em>
                {row.score}
                <span>/{maxScore}</span>
              </em>
              {grade}
            </span>
            <span className="bar track">
              <i
                style={{
                  width: (row.score / maxScore) * 100 + "%",
                }}
              />
            </span>
          </span>
          <span aria-hidden="true" className="chev" />
        </button>
        <a
          className="report-link"
          onClick={(event) => markResult(event, row.repo)}
          href={
            reportPath(row.repo) +
            (kind === "constellation" ? "#constellation" : "")
          }
          aria-label={"Audit report for " + row.name}
          title={"Open " + row.name + " audit report"}
        >
          ↗
        </a>
      </div>
      {open && (
        <Details
          row={row}
          onRetry={() => trigger.current?.focus({ preventScroll: true })}
        />
      )}
    </div>
  );
});
