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
import s from "./SavedReplay.module.css";

const groups = {
  fits: "Fits 8 KiB",
  needs: "Needs 12 KiB",
  over: "Over 12 KiB",
};
type Fit = keyof typeof groups;
const keys = Object.keys(groups) as Fit[];
const bucket = (bytes: number): Fit =>
  bytes <= CAP_8K ? "fits" : bytes <= CAP_12K ? "needs" : "over";
const fmt = (n: number) => n.toLocaleString("en-US");
const scale = Math.max(CAP_12K, ...rows.map((row) => row.sizes.all));
const pct = (bytes: number) => (100 * bytes) / scale + "%";

export default function SavedReplay() {
  const [ready, setReady] = useState(false);
  const [scenario, setScenario] = useState<Scenario>("all");
  const [fit, setFit] = useState<Fit>();
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function restore() {
      const p = new URLSearchParams(location.search);
      setScenario(SCENARIOS.find((k) => k === p.get("scenario")) ?? "all");
      setFit(keys.find((k) => k === p.get("fit")));
    }
    restore();
    setReady(true);
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function change(next: Scenario, key?: Fit) {
    const url = new URL(location.href);
    if (next === "all") url.searchParams.delete("scenario");
    else url.searchParams.set("scenario", next);
    if (key) url.searchParams.set("fit", key);
    else url.searchParams.delete("fit");
    url.hash = "saved-replay";
    history.pushState(history.state, "", url);
    setScenario(next);
    setFit(key);
    if (list.current) list.current.scrollTop = 0;
  }
  const sorted = rows
    .map((row) => ({
      ...row,
      bytes: row.sizes[scenario],
      group: bucket(row.sizes[scenario]),
    }))
    .sort((a, b) => b.bytes - a.bytes);
  const visible = sorted.filter((row) => !fit || row.group === fit);
  return (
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
            Choose a size range, then open a transaction to compare its signer
            scenarios.
          </p>
        </div>
        <label>
          Signer scenario
          <select
            disabled={!ready}
            value={scenario}
            onChange={(event) => change(event.target.value as Scenario)}
          >
            {SCENARIOS.map((k) => (
              <option key={k} value={k}>
                {SCENARIO_LABELS[k]}
              </option>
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
          const count = sorted.filter((row) => row.group === key).length;
          return (
            <button
              key={key}
              type="button"
              data-fit={key}
              aria-pressed={fit === key}
              disabled={!ready || (!count && fit !== key)}
              onClick={() => change(scenario, fit === key ? undefined : key)}
            >
              {groups[key]} <strong>{count}</strong>
              <span aria-hidden="true" className={s.track}>
                <i style={{ width: pctCount(count) }} />
              </span>
            </button>
          );
        })}
      </div>
      <div className={s.meta}>
        <span role="status">
          {visible.length} of {rows.length} · Largest first
        </span>
        {fit ? (
          <button type="button" onClick={() => change(scenario)}>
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
            href={"/transactions/?sig=" + row.signature + "#inspector"}
            data-signature={row.signature}
            data-fit={row.group}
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
              <i style={{ width: pct(row.bytes) }} />
              <em style={{ left: pct(CAP_8K) }} />
              <em style={{ left: pct(CAP_12K) }} />
            </span>
            <span className={s.size}>
              {fmt(row.bytes)} B<small>{groups[row.group]}</small>
            </span>
            <span aria-hidden="true">→</span>
          </a>
        ))}
        {!visible.length && (
          <p>
            No examples match this size. Clear the filter to see all{" "}
            {rows.length}.
          </p>
        )}
      </div>
      <p className="replay-footnote">
        Program names come from account keys and may include programs the
        transaction never called. This sample cannot establish mainnet overflow
        rates.
      </p>
      <div className={s.links}>
        <a href="/replay-rows.json" download>
          Download all rows (JSON) ↓
        </a>
        <a href="#laserstream">Replay locally →</a>
      </div>
    </section>
  );
}
function pctCount(n: number) {
  return (100 * n) / rows.length + "%";
}
