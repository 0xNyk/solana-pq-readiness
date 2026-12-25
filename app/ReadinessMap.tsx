"use client";

import { type PointerEvent, useState } from "react";
import { checksFor, tierOf, tiers, type Summary } from "../lib/audit";
import { reportPath } from "../lib/site";
import Icon from "./Icon";
import styles from "./ReadinessMap.module.css";

const pqLayers = {
  off_curve: "Off-curve ATA",
  wire_limit: "Wire size",
  crypto_assumptions: "Signatures",
  txv2_config: "Fee config",
  sdk_readiness: "SDK / Kit",
};
const labels: Record<string, string> = {
  PASSED: "Passed",
  FAILED: "Failed",
  UNTESTED: "Not tested",
  LIBRARY: "Library failed",
  NO_READER: "No reader",
  PARTIAL: "Partial",
  PASS: "Pass",
  FAIL: "Fail",
  ...Object.fromEntries(
    Object.entries(tiers).map(([key, { label }]) => [key, label]),
  ),
};

export default function ReadinessMap({ rows: all }: { rows: Summary[] }) {
  const [layer, setLayer] = useState("overall");
  const [repo, setRepo] = useState(all[0]?.repo ?? "");
  if (!all.length) return null;
  const kind = all[0].kind ?? "pq";
  const isCon = kind === "constellation";
  const checks = checksFor(kind);
  const mapId = kind + "-map";
  const check = checks.findIndex(({ key }) => key === layer);
  const overall = check === -1;
  const runtime = layer === "runtime";
  const stateOf = (row: Summary): string =>
    runtime
      ? (row.runtime_status ?? "UNTESTED")
      : overall
        ? tierOf(row)
        : row.statuses[check];
  const legend: string[] = runtime
    ? ["PASSED", "PARTIAL", "LIBRARY", "FAILED", "UNTESTED", "NO_READER"]
    : overall
      ? Object.keys(tiers).filter((key) =>
          isCon ? !/SOURCE|MINIMAL/.test(key) : key !== "UNOBSERVED",
        )
      : ["PASS", "PARTIAL", isCon ? "UNOBSERVED" : "FAIL"];
  // Group equal colors. Rows arrive sorted by score, and the sort is stable.
  const rows = [...all].sort(
    (a, b) => legend.indexOf(stateOf(a)) - legend.indexOf(stateOf(b)),
  );
  const states = rows.map(stateOf);
  const index = Math.max(
    0,
    rows.findIndex((row) => row.repo === repo),
  );
  const selected = rows[index];
  const value =
    labels[states[index]] +
    (overall ? ` · ${selected.score}/${selected.max_score ?? 100}` : "");
  const description = selected.name + " " + value;
  const last = rows.length - 1;
  const step = (direction: number) =>
    setRepo(rows[Math.max(0, Math.min(last, index + direction))].repo);

  // Touch browsers can redirect clicks to a neighboring slanted strip.
  // Hit-test the original pointer coordinates before the synthetic click.
  function selectAt(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    const strip = document.elementFromPoint(event.clientX, event.clientY);
    if (!strip || !event.currentTarget.contains(strip)) return;
    const next = strip.getAttribute("data-repo");
    if (next) setRepo(next);
  }

  return (
    <section
      className={styles.map}
      id={mapId}
      aria-label={isCon ? "Constellation readiness map" : "PQ readiness map"}
    >
      <div
        className={styles.mark}
        role="slider"
        tabIndex={0}
        aria-label="Repository"
        aria-valuemin={1}
        aria-valuemax={rows.length}
        aria-valuenow={index + 1}
        aria-valuetext={description}
        aria-describedby={mapId + "-hint"}
        onPointerDown={(event) => {
          if (event.button === 0)
            event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (
            event.buttons === 1 &&
            event.currentTarget.hasPointerCapture(event.pointerId)
          )
            selectAt(event);
        }}
        onPointerUp={(event) => {
          if (
            event.button === 0 &&
            event.currentTarget.hasPointerCapture(event.pointerId)
          )
            selectAt(event);
        }}
        onKeyDown={(event) => {
          switch (event.key) {
            case "Home":
              setRepo(rows[0].repo);
              break;
            case "End":
              setRepo(rows[last].repo);
              break;
            case "ArrowRight":
            case "ArrowUp":
              step(1);
              break;
            case "ArrowLeft":
            case "ArrowDown":
              step(-1);
              break;
            default:
              return;
          }
          event.preventDefault();
        }}
      >
        {[0, 1, 2].map((band) => {
          const start = Math.round((rows.length * band) / 3);
          const end = Math.round((rows.length * (band + 1)) / 3);
          return (
            <div key={band} className={styles.band}>
              {rows.slice(start, end).map((row, offset) => {
                const i = start + offset;
                return (
                  <span
                    key={row.repo}
                    data-repo={row.repo}
                    data-state={states[i]}
                    data-selected={i === index || undefined}
                    title={
                      row.name +
                      " · " +
                      labels[states[i]] +
                      " · " +
                      row.score +
                      "/" +
                      (row.max_score ?? 100)
                    }
                  />
                );
              })}
            </div>
          );
        })}
      </div>
      <div className={styles.key}>
        <div className={styles.mode}>
          <span>Color by</span>
          <select
            aria-label="Color by"
            value={layer}
            onChange={(event) => setLayer(event.target.value)}
          >
            <option value="overall">Overall grade</option>
            {!isCon && <option value="runtime">V2 runtime</option>}
            {checks.map((item) => (
              <option key={item.key} value={item.key}>
                {"column" in item ? item.column : pqLayers[item.key]}
              </option>
            ))}
          </select>
        </div>
        <dl className={overall ? styles.coverage : undefined}>
          {legend.map((state) => (
            <div key={state} data-state={state}>
              <dt>{labels[state]}</dt>
              <dd>{states.filter((s) => s === state).length}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className={styles.readout}>
        <div>
          <span id={mapId + "-hint"}>
            Select a strip · Repo {index + 1} of {rows.length}
          </span>
          <a
            href={reportPath(selected.repo) + (isCon ? "#constellation" : "")}
            data-state={states[index]}
            title={"View report for " + selected.name}
          >
            <b>{selected.name}</b> <span>{value}</span>
            <Icon path="M6 18 18 6M6 6h12v12" size={15} />
          </a>
        </div>
        <button
          type="button"
          aria-label="Previous repository"
          disabled={index === 0}
          onClick={() => step(-1)}
        >
          <Icon path="m15 6-6 6 6 6" size={20} />
        </button>
        <button
          type="button"
          aria-label="Next repository"
          disabled={index === last}
          onClick={() => step(1)}
        >
          <Icon path="m9 6 6 6-6 6" size={20} />
        </button>
      </div>
    </section>
  );
}
