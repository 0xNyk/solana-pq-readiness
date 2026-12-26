"use client";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  csv,
  runtimeLabels,
  constellationChecks,
  checks,
  supportColumns,
  type IndexKind,
  type Summary,
} from "../lib/audit";
import { Badge } from "./Evidence";
import RepositoryRow from "./RepositoryRow";
import Icon from "./Icon";

const pqChecks = checks.map((check, index) => ({
  key: check.key,
  column: [
    "Off-curve ATA",
    "Size limit",
    "PQ crypto",
    "TxV2 config",
    "SDK / Kit",
  ][index],
}));

function download(rows: Summary[], kind: IndexKind) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([csv(rows, kind)], { type: "text/csv;charset=utf-8" }),
  );
  link.download = `solana-${kind}-readiness.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
/** Phones start with this many rows. Wider screens show them all. */
const shortList = 20;
const nameCollator = new Intl.Collator("en");

export default function Dashboard({
  rows,
  kind = "pq",
  intro,
  children,
}: {
  rows: Summary[];
  kind?: IndexKind;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  const isCon = kind === "constellation";
  const input = useRef<HTMLInputElement>(null);
  const initialSort = "high";
  const [search, setSearch] = useState("");
  const [track, setTrack] = useState<"" | "tx" | "source">("");
  const [category, setCategory] = useState("");
  const [runtime, setRuntime] = useState("");
  const [signal, setSignal] = useState("");
  const [coverage, setCoverage] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [full, setFull] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const columns = isCon ? constellationChecks : pqChecks;
  const signalIndex = columns.findIndex((c) => c.key === signal);
  const query = search.trim().toLowerCase();
  const trackCounts = useMemo(() => {
    let source = 0;
    for (const r of rows) {
      if (r.source_only) source += 1;
    }
    return { tx: rows.length - source, source };
  }, [rows]);
  const indexed = useMemo(
    () =>
      rows.map((row) => ({
        row,
        fields: [
          row.name.toLowerCase(),
          row.repo.toLowerCase(),
          row.category.toLowerCase(),
          row.language.toLowerCase(),
        ],
      })),
    [rows],
  );
  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.category))),
    [rows],
  );
  const runtimeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of rows) {
      if (r.runtime_status)
        counts[r.runtime_status] = (counts[r.runtime_status] ?? 0) + 1;
    }
    return counts;
  }, [rows]);
  const visible = useMemo(
    () =>
      indexed
        .filter(
          ({ row: r, fields }) =>
            (!track ||
              (track === "source" ? Boolean(r.source_only) : !r.source_only)) &&
            (!signal ||
              (coverage
                ? r.statuses[signalIndex] === coverage
                : r.statuses[signalIndex] !== "PASS")) &&
            (!runtime || runtime === r.runtime_status) &&
            (!category || category === r.category) &&
            (!query || fields.some((s) => s.includes(query))),
        )
        .map(({ row }) => row)
        .sort((a, b) => {
          const byName = nameCollator.compare(a.name, b.name);
          if (sort === "name") return byName;
          const byTrack = Number(!!a.source_only) - Number(!!b.source_only);
          if (byTrack) return byTrack;
          return (
            (sort === "high" ? b.score - a.score : a.score - b.score) || byName
          );
        }),
    [
      indexed,
      track,
      signal,
      coverage,
      signalIndex,
      runtime,
      category,
      query,
      sort,
    ],
  );
  const short = !full && visible.length > shortList;
  function showAll() {
    flushSync(() => setFull(true));
    list.current?.children[shortList]
      ?.querySelector<HTMLElement>("button")
      ?.focus({ preventScroll: true });
  }
  return (
    <main id="content" tabIndex={-1}>
      {intro}
      <section id="repositories" aria-labelledby="repo-title" tabIndex={-1}>
        {!isCon && (
          <div className="track-tabs" role="group" aria-label="Scoring track">
            {(
              [
                ["", `All (${rows.length})`],
                ["tx", `Transaction-handling (${trackCounts.tx})`],
                ["source", `Programs & tools (${trackCounts.source})`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value || "all"}
                type="button"
                data-track={value || "all"}
                aria-pressed={track === value}
                onClick={() => setTrack(value)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="toolbar">
          <h2 id="repo-title">
            Repositories{" "}
            <span className="count" id="repo-count">
              {visible.length}
            </span>
          </h2>
          <div className="repo-actions flex">
            {(search ||
              track ||
              category ||
              runtime ||
              signal ||
              sort !== initialSort) && (
              <button
                id="reset-repositories"
                type="button"
                onClick={() => {
                  setSearch("");
                  setTrack("");
                  setCategory("");
                  setRuntime("");
                  setSignal("");
                  setCoverage("");
                  setSort(initialSort);
                  input.current?.focus();
                }}
              >
                Reset
              </button>
            )}
            <button
              type="button"
              id="export"
              disabled={!visible.length}
              onClick={() => download(visible, kind)}
              aria-label="Export CSV"
              title="Export visible repositories as CSV"
            >
              <Icon path="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
              <span>Export CSV</span>
            </button>
          </div>
          <label className="search-box">
            <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6" />
            <input
              ref={input}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="search-input"
              type="search"
              placeholder="Search repositories"
              aria-label="Search repositories"
              autoComplete="off"
            />
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Category"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            id="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort"
          >
            <option value="low">Lowest score</option>
            <option value="high">Highest score</option>
            <option value="name">Name A-Z</option>
          </select>
        </div>
        <div className="legend flex" id="legend">
          <span id="legend-summary" role="status">
            {visible.length} of {rows.length} audited repositories
            <span className="assistive">
              {[
                track === "tx"
                  ? "Transaction-handling"
                  : track === "source"
                    ? "Programs & tools"
                    : "",
                category,
                runtimeLabels[runtime],
                columns[signalIndex]?.column,
                signal &&
                  (coverage ||
                    (isCon ? "partial or unobserved" : "partial or failed")),
              ]
                .filter(Boolean)
                .join(", ")}
            </span>
          </span>
          <select
            aria-label={isCon ? "Constellation check" : "PQ source check"}
            value={signal}
            onChange={(e) => {
              setSignal(e.target.value);
              setCoverage("");
            }}
          >
            <option value="">All checks</option>
            {columns.map((c) => (
              <option key={c.key} value={c.key}>
                {c.column}
              </option>
            ))}
          </select>
          {signal && (
            <select
              aria-label="Evidence level"
              value={coverage}
              onChange={(e) => setCoverage(e.target.value)}
            >
              <option value="">
                {isCon ? "Partial or unobserved" : "Partial or failed"}
              </option>
              {isCon ? (
                <option value="UNOBSERVED">Unobserved</option>
              ) : (
                <option value="FAIL">Failed</option>
              )}
              <option value="PARTIAL">Partial</option>
              <option value="PASS">Full match</option>
            </select>
          )}
          {!isCon && (
            <select
              aria-label="V2 runtime status"
              value={runtime}
              onChange={(e) => setRuntime(e.target.value)}
            >
              <option value="">All V2 results</option>
              {Object.entries(runtimeLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label} ({runtimeCounts[key] ?? 0})
                </option>
              ))}
            </select>
          )}
          {["Pass", "Partial", isCon ? "Unobserved" : "Fail"].map((s) => (
            <div className="flex" key={s}>
              <Badge status={s.toUpperCase()} />
              {s}
            </div>
          ))}
          {!isCon && (
            <div className="flex">
              <span aria-hidden="true">–</span>
              Doesn’t apply
            </div>
          )}
        </div>
        {visible.map((row) =>
          row.source_note ? (
            <p className="source-note" key={row.repo}>
              <strong>{row.name}</strong> · {row.source_note}
            </p>
          ) : null,
        )}
        <a
          id="skip-repos"
          className="skip-results"
          href={isCon ? "#scoring" : "#mainnet-elf-layer"}
        >
          Skip repository results
        </a>
        <div
          className="table"
          data-index={kind}
          role="region"
          aria-label="Audited repositories"
        >
          <div className="grid head">
            <span className="head-label">
              <span>Repository</span>
              <a href="#repositories" aria-label="Back to repository filters">
                Filters ↑
              </a>
            </span>
            {!isCon &&
              supportColumns.map((c) => (
                <span className="head-answer" key={c.key}>
                  {c.column}
                </span>
              ))}
            {columns.map((c) => (
              <span
                className="head-check"
                key={c.key}
                data-filtered={c.key === signal}
              >
                {c.column}
              </span>
            ))}
            <span className="head-score">Score</span>
            <span aria-hidden="true" />
          </div>
          <div
            id="rows"
            ref={list}
            data-short={short || undefined}
            role={visible.length ? "list" : undefined}
          >
            {visible.length ? (
              visible.map((row) => <RepositoryRow key={row.repo} row={row} />)
            ) : (
              <div className="details">
                No matching repositories. Change your search or reset the
                filters to see all {rows.length} repositories.
              </div>
            )}
          </div>
          {short && (
            <button type="button" className="show-all" onClick={showAll}>
              Show all {visible.length} repositories
            </button>
          )}
        </div>
      </section>
      {children}
    </main>
  );
}
