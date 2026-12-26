"use client";
import { useEffect, useRef, useState } from "react";
import rows from "../../public/replay-rows.json";
import {
  SCENARIOS,
  SCENARIO_LABELS,
  SCENARIO_TEXT,
  CAP_8K,
  CAP_12K,
  type Scenario,
} from "../../replay/laserstream/src/scenarios";
import { officialOrigin } from "../../lib/site";
import Inspector from "../Inspector";
import {
  groups,
  keys,
  programs,
  bucket,
  readFilters,
  replayHref,
  type ReplayFilters,
} from "../../lib/replayLinks";
import s from "./SavedReplay.module.css";

const fmt = (n: number) => n.toLocaleString("en-US");
const scale = Math.max(CAP_12K, ...rows.map((row) => row.sizes.all));
const pct = (bytes: number) => (100 * bytes) / scale + "%";

export default function ReplayTools({ sample }: { sample: string }) {
  const [ready, setReady] = useState(false);
  const [filters, setFilters] = useState<ReplayFilters>({
    scenario: "all",
    program: "",
  });
  const { scenario, program, fit } = filters;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function restore() {
      setFilters(readFilters(new URLSearchParams(location.search)));
      if (list.current) list.current.scrollTop = 0;
    }
    restore();
    setReady(true);
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function change(next: ReplayFilters) {
    history.pushState(
      history.state,
      "",
      replayHref(next, undefined, location.search),
    );
    setFilters(next);
    if (list.current) list.current.scrollTop = 0;
  }
  const sorted = rows
    .filter((row) => !program || row.programs.some((name) => name === program))
    .map((row) => ({
      ...row,
      modeledBytes: row.sizes[scenario],
      sizeBand: bucket(row.sizes[scenario]),
    }))
    .sort((a, b) => b.modeledBytes - a.modeledBytes);
  const visible = sorted.filter((row) => !fit || row.sizeBand === fit);
  function exportView() {
    const view = {
      filters,
      replayUrl: officialOrigin + replayHref(filters),
      rows: visible.map((row) => ({
        ...row,
        inspectorUrl: officialOrigin + replayHref(filters, row.signature),
      })),
    };
    const blob = new Blob([JSON.stringify(view, null, 2) + "\n"], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `solpq-replay-${scenario}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <>
      <Inspector sample={sample} filters={filters} />
      <section
        id="saved-replay"
        className={"sim-section " + s.section}
        aria-labelledby="saved-title"
      >
        <div className={s.head}>
          <div>
            <h2 id="saved-title">Saved transaction replay</h2>
            <p className="sim-sub">
              Compare ML-DSA-44 sizes for {rows.length} selected transactions.
              Filter by program account key or size, then open a transaction to
              compare signer scenarios.
            </p>
          </div>
          <label>
            Signer scenario
            <select
              disabled={!ready}
              value={scenario}
              onChange={(event) =>
                change({ scenario: event.target.value as Scenario, program })
              }
            >
              {SCENARIOS.map((k) => (
                <option key={k} value={k}>
                  {SCENARIO_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Program
            <select
              disabled={!ready}
              value={program}
              onChange={(event) =>
                change({ scenario, program: event.target.value })
              }
            >
              <option value="">All programs</option>
              {programs.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        </div>
        <div
          role="group"
          aria-label="Filter by modeled size"
          className={s.filters}
        >
          {keys.map((key) => {
            const count = sorted.filter((row) => row.sizeBand === key).length;
            return (
              <button
                key={key}
                type="button"
                data-fit={key}
                aria-pressed={fit === key}
                disabled={!ready || (!count && fit !== key)}
                onClick={() =>
                  change({
                    scenario,
                    program,
                    fit: fit === key ? undefined : key,
                  })
                }
              >
                {groups[key]} <strong>{count}</strong>
                <span aria-hidden="true" className={s.track}>
                  <i style={{ width: (100 * count) / sorted.length + "%" }} />
                </span>
              </button>
            );
          })}
        </div>
        <div className={s.meta}>
          <span role="status">
            {visible.length} of {sorted.length} · Largest first
          </span>
          {fit ? (
            <button type="button" onClick={() => change({ scenario, program })}>
              Clear filter ×
            </button>
          ) : (
            <span>{SCENARIO_TEXT[scenario]}.</span>
          )}
        </div>
        <div
          className={s.list}
          ref={list}
          role="region"
          aria-label="Saved transactions"
          tabIndex={0}
        >
          {visible.map((row) => (
            <a
              key={row.signature}
              href={replayHref(filters, row.signature)}
              data-signature={row.signature}
              data-fit={row.sizeBand}
            >
              <span className={s.identity}>
                <b>{row.programs.join(" · ") || "Slot " + fmt(row.slot)}</b>
                <small>
                  {row.signature.slice(0, 8)}…{row.signature.slice(-4)} ·{" "}
                  {row.version === "legacy" ? "Legacy" : "V" + row.version} ·{" "}
                  {row.signers} signers
                </small>
              </span>
              <span className={s.meter} aria-hidden="true">
                <i style={{ width: pct(row.modeledBytes) }} />
                <em style={{ left: pct(CAP_8K) }} />
                <em style={{ left: pct(CAP_12K) }} />
              </span>
              <span className={s.size}>
                {fmt(row.modeledBytes)} B<small>{groups[row.sizeBand]}</small>
              </span>
              <span aria-hidden="true">→</span>
            </a>
          ))}
          {!visible.length && (
            <p>
              No examples match this size{program ? " for " + program : ""}.
              Clear the size filter to see the other examples.
            </p>
          )}
        </div>
        <p className="replay-footnote">
          Program names come from account keys and may include programs the
          transaction never called. This sample cannot establish mainnet
          overflow rates.
        </p>
        <div className={s.links}>
          <button
            type="button"
            disabled={!ready || !visible.length}
            onClick={exportView}
          >
            Export view (JSON) <span aria-hidden="true">↓</span>
          </button>
          <a href="/replay-rows.json" download>
            Download all rows (JSON) ↓
          </a>
          <a href="#laserstream">Replay locally →</a>
        </div>
      </section>
    </>
  );
}
