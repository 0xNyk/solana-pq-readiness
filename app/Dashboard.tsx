"use client";
import { useEffect, useMemo, useRef, useState } from "react";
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
import {
  SHARED_UPSTREAM_KEYS,
  UPSTREAM_FILTER_LABELS,
  upstreamFamilyKey,
} from "../lib/upstream";
import { Badge } from "./Evidence";
import RepositoryRow from "./RepositoryRow";
import Icon from "./Icon";
import { CopyResults, useRestoreResult } from "./ResultsNavigation";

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

const trackNotes: Record<"" | "tx" | "source", string> = {
  "": "Transaction-handling repos (50/20/10/20) are ranked first, followed by source-only programs & tools.",
  tx: "Track 1 · Transaction-handling repos scored out of 100 (50 source · 20 V2 8 KiB · 10 12 KiB · 20 PQ signing).",
  source:
    "Track 2 · Source-only programs, IDLs & frameworks scored out of 100 (excluded from Track 1 average).",
};

const validSorts = new Set(["high", "low", "name"]);

const managedParams = [
  "track",
  "upstream",
  "search",
  "category",
  "runtime",
  "signal",
  "coverage",
  "sort",
] as const;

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
  const [upstream, setUpstream] = useState("");
  const [category, setCategory] = useState("");
  const [runtime, setRuntime] = useState("");
  const [signal, setSignal] = useState("");
  const [coverage, setCoverage] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [full, setFull] = useState(false);
  const [urlReady, setUrlReady] = useState(false);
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
      rows.map((row) => {
        const isBlockedReader =
          row.runtime_status === "FAILED" || row.runtime_status === "LIBRARY";
        return {
          row,
          upstreamKey: isBlockedReader
            ? upstreamFamilyKey(
                row.runtime_evidence?.package ??
                  row.library_package ??
                  row.repo,
              )
            : null,
          fields: [
            row.name.toLowerCase(),
            row.repo.toLowerCase(),
            row.category.toLowerCase(),
            row.language.toLowerCase(),
            row.runtime_evidence?.package.toLowerCase() ?? "",
            row.library_package?.toLowerCase() ?? "",
          ].filter(Boolean),
        };
      }),
    [rows],
  );
  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.category))),
    [rows],
  );
  const validCategories = useMemo(() => new Set(categories), [categories]);
  const validSignals = useMemo(
    () => new Set<string>(columns.map((c) => c.key)),
    [columns],
  );
  const validCoverages = useMemo(
    () =>
      new Set(
        isCon ? ["UNOBSERVED", "PARTIAL", "PASS"] : ["FAIL", "PARTIAL", "PASS"],
      ),
    [isCon],
  );
  const runtimeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of rows) {
      if (r.runtime_status)
        counts[r.runtime_status] = (counts[r.runtime_status] ?? 0) + 1;
    }
    return counts;
  }, [rows]);

  useEffect(() => {
    function applyFromUrl(onlyIfManagedPresent: boolean) {
      const params = new URLSearchParams(window.location.search);
      if (
        onlyIfManagedPresent &&
        !managedParams.some((key) => params.has(key))
      ) {
        setUrlReady(true);
        return;
      }
      const rawTrack = params.get("track");
      const nextTrack: "" | "tx" | "source" =
        !isCon && (rawTrack === "runtime" || rawTrack === "tx")
          ? "tx"
          : !isCon && rawTrack === "source"
            ? "source"
            : "";
      const rawUpstream = params.get("upstream") ?? "";
      const nextUpstream =
        !isCon &&
        nextTrack !== "source" &&
        Object.hasOwn(UPSTREAM_FILTER_LABELS, rawUpstream)
          ? rawUpstream
          : "";
      const rawSearch = (params.get("search") ?? "").slice(0, 200);
      const rawCategory = params.get("category") ?? "";
      const nextCategory = validCategories.has(rawCategory) ? rawCategory : "";
      const rawRuntime = params.get("runtime") ?? "";
      const nextRuntime =
        !isCon &&
        nextTrack !== "source" &&
        Object.hasOwn(runtimeLabels, rawRuntime)
          ? rawRuntime
          : "";
      const rawSignal = params.get("signal") ?? "";
      const nextSignal = validSignals.has(rawSignal) ? rawSignal : "";
      const rawCoverage = params.get("coverage") ?? "";
      const nextCoverage =
        nextSignal && validCoverages.has(rawCoverage) ? rawCoverage : "";
      const rawSort = params.get("sort") ?? "";
      const nextSort = validSorts.has(rawSort) ? rawSort : initialSort;

      setTrack(nextTrack);
      setUpstream(nextUpstream);
      setSearch(rawSearch);
      setCategory(nextCategory);
      setRuntime(nextRuntime);
      setSignal(nextSignal);
      setCoverage(nextCoverage);
      setSort(nextSort);
      setUrlReady(true);
    }

    applyFromUrl(true);
    const onPopState = () => applyFromUrl(false);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [isCon, validCategories, validSignals, validCoverages]);

  const resultsQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (!isCon && track) {
      params.set("track", track === "tx" ? "runtime" : "source");
    }
    if (!isCon && upstream && track !== "source") {
      params.set("upstream", upstream);
    }
    const trimmedSearch = search.trim();
    if (trimmedSearch) params.set("search", trimmedSearch);
    if (category) params.set("category", category);
    if (!isCon && runtime && track !== "source") params.set("runtime", runtime);
    if (signal) {
      params.set("signal", signal);
      if (coverage) params.set("coverage", coverage);
    }
    if (sort !== initialSort) params.set("sort", sort);
    return params.toString();
  }, [
    isCon,
    track,
    upstream,
    search,
    category,
    runtime,
    signal,
    coverage,
    sort,
  ]);

  useEffect(() => {
    if (!urlReady) return;
    const params = new URLSearchParams(window.location.search);
    for (const key of managedParams) params.delete(key);
    new URLSearchParams(resultsQuery).forEach((value, key) =>
      params.set(key, value),
    );
    const qs = params.toString();
    const nextUrl =
      window.location.pathname + (qs ? "?" + qs : "") + window.location.hash;
    const currentUrl =
      window.location.pathname + window.location.search + window.location.hash;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [urlReady, resultsQuery]);

  const visible = useMemo(
    () =>
      indexed
        .filter(
          ({ row: r, upstreamKey, fields }) =>
            (!track ||
              (track === "source" ? Boolean(r.source_only) : !r.source_only)) &&
            (!upstream ||
              (upstreamKey !== null &&
                (upstream === "all"
                  ? true
                  : upstream === "standalone"
                    ? !SHARED_UPSTREAM_KEYS.has(upstreamKey)
                    : upstreamKey === upstream))) &&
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
      upstream,
      signal,
      coverage,
      signalIndex,
      runtime,
      category,
      query,
      sort,
    ],
  );
  const firstTrack2Index =
    !isCon && track === "" && sort !== "name"
      ? visible.findIndex((r) => Boolean(r.source_only))
      : -1;
  const showTrackDivider = firstTrack2Index > 0;
  useRestoreResult(urlReady, list, full, setFull);
  const short = !full && visible.length > shortList;
  const hasFilters = Boolean(
    search.trim() ||
    track ||
    upstream ||
    category ||
    runtime ||
    signal ||
    sort !== initialSort,
  );

  function selectTrack(next: "" | "tx" | "source") {
    setTrack(next);
    if (next === "source") {
      if (runtime) setRuntime("");
      if (upstream) setUpstream("");
    }
  }

  function resetFilters(focusSearch = true) {
    setSearch("");
    setTrack("");
    setUpstream("");
    setCategory("");
    setRuntime("");
    setSignal("");
    setCoverage("");
    setSort(initialSort);
    if (focusSearch) input.current?.focus();
  }

  function showAll() {
    flushSync(() => setFull(true));
    list.current
      ?.querySelectorAll<HTMLElement>('[role="listitem"]')
      [shortList]?.querySelector<HTMLElement>("button")
      ?.focus({ preventScroll: true });
  }

  const coverageLabels: Record<string, string> = {
    FAIL: "Failed",
    UNOBSERVED: "Unobserved",
    PARTIAL: "Partial",
    PASS: "Full match",
  };
  const chips: Array<{ key: string; label: string; remove: () => void }> = [];
  if (!isCon && track) {
    chips.push({
      key: "track",
      label: `Track: ${track === "tx" ? "Transaction-handling" : "Programs & tools"}`,
      remove: () => setTrack(""),
    });
  }
  if (!isCon && upstream) {
    chips.push({
      key: "upstream",
      label: `Upstream: ${UPSTREAM_FILTER_LABELS[upstream] ?? upstream}`,
      remove: () => setUpstream(""),
    });
  }
  if (search.trim()) {
    chips.push({
      key: "search",
      label: `Search: ${search.trim()}`,
      remove: () => setSearch(""),
    });
  }
  if (category) {
    chips.push({
      key: "category",
      label: `Category: ${category}`,
      remove: () => setCategory(""),
    });
  }
  if (!isCon && runtime) {
    chips.push({
      key: "runtime",
      label: `V2: ${runtimeLabels[runtime] ?? runtime}`,
      remove: () => setRuntime(""),
    });
  }
  if (signal) {
    const signalLabel = columns[signalIndex]?.column ?? signal;
    const covLabel = coverage
      ? ` (${coverageLabels[coverage] ?? coverage})`
      : "";
    chips.push({
      key: "signal",
      label: `Check: ${signalLabel}${covLabel}`,
      remove: () => {
        setSignal("");
        setCoverage("");
      },
    });
  }
  if (sort !== initialSort) {
    chips.push({
      key: "sort",
      label: `Sort: ${sort === "low" ? "Lowest score" : "Name A-Z"}`,
      remove: () => setSort(initialSort),
    });
  }

  return (
    <main id="content" tabIndex={-1}>
      {intro}
      <section id="repositories" aria-labelledby="repo-title" tabIndex={-1}>
        <div className="repo-header">
          <h2 id="repo-title">
            Repositories{" "}
            <span className="count" id="repo-count">
              {visible.length}
            </span>
          </h2>
          <div className="repo-actions flex">
            {hasFilters && (
              <button
                id="reset-repositories"
                type="button"
                onClick={() => resetFilters(true)}
              >
                Reset
              </button>
            )}
            <CopyResults
              ready={urlReady}
              key={resultsQuery}
              query={resultsQuery}
            />
            <button
              type="button"
              id="export"
              disabled={!urlReady || !visible.length}
              onClick={() => download(visible, kind)}
              aria-label="Export CSV"
              title="Export visible repositories as CSV"
            >
              <Icon path="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
        {!isCon && (
          <div className="track-bar">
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
                  disabled={!urlReady}
                  aria-pressed={track === value}
                  onClick={() => selectTrack(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="track-note">{trackNotes[track]}</p>
          </div>
        )}
        <div className="toolbar">
          <label className="search-box">
            <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6" />
            <input
              ref={input}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="search-input"
              disabled={!urlReady}
              type="search"
              placeholder="Search repositories or packages"
              aria-label="Search repositories"
              autoComplete="off"
            />
          </label>
          <select
            id="category"
            disabled={!urlReady}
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
            disabled={!urlReady}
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
                upstream ? UPSTREAM_FILTER_LABELS[upstream] : "",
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
            disabled={!urlReady}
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
              value={track === "source" ? "" : runtime}
              disabled={!urlReady || track === "source"}
              title={
                track === "source"
                  ? "V2 runtime tests do not apply to Track 2 source-only repositories"
                  : undefined
              }
              onChange={(e) => setRuntime(e.target.value)}
            >
              <option value="">
                {track === "source"
                  ? "V2 runtime: N/A (source-only)"
                  : "All V2 results"}
              </option>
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
        {chips.length > 0 && (
          <div
            className="active-filters"
            role="region"
            aria-label="Active filters"
          >
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className="filter-chip"
                onClick={chip.remove}
                aria-label={`Remove ${chip.label} filter`}
              >
                <span>{chip.label}</span>
                <span className="filter-chip-x" aria-hidden="true">
                  ×
                </span>
              </button>
            ))}
            <button
              type="button"
              className="filter-chip-reset"
              onClick={() => resetFilters(true)}
            >
              Reset all
            </button>
          </div>
        )}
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
            data-query={resultsQuery}
            ref={list}
            data-short={short || undefined}
          >
            {visible.length ? (
              showTrackDivider ? (
                <>
                  <div
                    role="list"
                    aria-label="Transaction-handling repositories"
                  >
                    {visible.slice(0, firstTrack2Index).map((row, index) => (
                      <RepositoryRow
                        key={row.repo}
                        row={row}
                        extra={index >= shortList}
                      />
                    ))}
                  </div>
                  <div
                    className="track-divider"
                    data-after-short={
                      firstTrack2Index >= shortList || undefined
                    }
                  >
                    <span>
                      Track 2 · Programs, IDLs &amp; frameworks (source-only,
                      excluded from Track 1 avg)
                    </span>
                    <a href="#scoring">Scoring rules</a>
                  </div>
                  <div
                    role="list"
                    aria-label="Programs, IDLs, and frameworks (source-only)"
                  >
                    {visible.slice(firstTrack2Index).map((row, offset) => (
                      <RepositoryRow
                        key={row.repo}
                        row={row}
                        extra={firstTrack2Index + offset >= shortList}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div role="list" aria-label="Repositories">
                  {visible.map((row, index) => (
                    <RepositoryRow
                      key={row.repo}
                      row={row}
                      extra={index >= shortList}
                    />
                  ))}
                </div>
              )
            ) : (
              <div className="details empty-state" role="status">
                <strong>No matching repositories</strong>
                <p>
                  No audited repositories match your current filters. Change
                  your search or reset the filters to see all {rows.length}{" "}
                  repositories.
                </p>
                <button
                  type="button"
                  className="empty-reset-btn"
                  onClick={() => resetFilters(true)}
                >
                  Reset all filters
                </button>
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
