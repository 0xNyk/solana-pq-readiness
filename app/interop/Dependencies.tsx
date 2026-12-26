"use client";
import reader from "../../data/allbridge-reader.json";
import { useState, useCallback } from "react";
import type { Resolved } from "../../lib/resolved";
import { evidenceLabels } from "../../lib/evidence-labels";
import { retestPlan } from "../../lib/retest";
import Command from "../CopyCommand";
import { useSyncLocation } from "../sync/useSyncLocation";
import s from "./interop.module.css";
const empty = { repo: "", family: "", evidence: "", q: "" };
export default function Dependencies({ rows }: { rows: Resolved[] }) {
  const [state, set] = useState(empty);
  const ready = useSyncLocation(
    useCallback(
      (p) =>
        set({
          repo: p.get("repo") ?? "",
          family: p.get("family") ?? "",
          evidence: p.get("evidence") ?? "",
          q: p.get("q") ?? "",
        }),
      [],
    ),
  );
  const update = (next: typeof empty) => {
    set(next);
    const url = new URL(location.href);
    for (const [k, v] of Object.entries(next))
      if (v) url.searchParams.set(k, v);
      else url.searchParams.delete(k);
    url.hash = "resolved-dependencies";
    history.replaceState(history.state, "", url);
  };
  const matches = rows.filter(
    (r) =>
      (!state.family || r.family === state.family) &&
      (!state.evidence || r.status === state.evidence) &&
      (r.repo + " " + r.package + " " + r.versions.join(" "))
        .toLowerCase()
        .includes(state.q.trim().toLowerCase()),
  );
  const row = state.repo
    ? matches.find((r) => r.repo === state.repo)
    : matches[0];
  const plan = row ? retestPlan(row) : null;
  return (
    <section className={s.block} id="resolved-dependencies">
      <div className={s.head}>
        <h2>Resolved dependencies</h2>
        <a href="/sync/#infrastructure">Infrastructure graph →</a>
      </div>
      <p>
        Trace a library test to a project at a specific commit. Multiple
        versions can coexist in a lockfile. A Go requirement can change during
        version selection. Each application still needs its own test.
      </p>
      <div className={s.filters}>
        <label>
          Search projects
          <input
            type="search"
            disabled={!ready}
            value={state.q}
            placeholder="Repository, package or version"
            onChange={(e) => update({ ...state, repo: "", q: e.target.value })}
          />
        </label>
        <label>
          Package family
          <select
            disabled={!ready}
            value={state.family}
            onChange={(e) =>
              update({ ...state, repo: "", family: e.target.value })
            }
          >
            <option value="">All families</option>
            {[...new Set(rows.map((r) => r.family))].sort().map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Evidence
          <select
            disabled={!ready}
            value={state.evidence}
            onChange={(e) =>
              update({ ...state, repo: "", evidence: e.target.value })
            }
          >
            <option value="">All evidence</option>
            {Object.entries(evidenceLabels).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button disabled={!ready} onClick={() => update(empty)}>
          Reset filters
        </button>
      </div>
      <div className={s.graph}>
        <div className={s.list}>
          <strong aria-live="polite">
            {matches.length} of {rows.length} projects
          </strong>
          <div key={state.family + ":" + state.evidence + ":" + state.q}>
            {matches.map((r) => (
              <button
                key={r.repo}
                disabled={!ready}
                aria-pressed={row === r}
                ref={(el) => {
                  if (
                    el &&
                    r.repo === state.repo &&
                    el.parentElement &&
                    document.activeElement !== el
                  )
                    el.parentElement.scrollTop = el.offsetTop;
                }}
                onClick={() => update({ ...state, repo: r.repo })}
              >
                {r.repo}
              </button>
            ))}
          </div>
        </div>
        {row && plan ? (
          <div id="retest-plan" className={s.detail} key={row.repo}>
            <div className={s.flow}>
              <div>
                <small>Library test</small>
                <h3>{row.package}</h3>
                <code>
                  {row.version} · {row.passed}/{row.fixtures} V2
                </code>
              </div>
              <div>
                <small>{evidenceLabels[row.status]}</small>
                <h3>{row.versions.join(", ") || "Unknown"}</h3>
                {row.source && <a href={row.source}>{row.path} ↗</a>}
              </div>
              <div>
                <small>Application untested</small>
                <h3>{row.repo}</h3>
                <a
                  href={
                    "https://github.com/" + row.repo + "/tree/" + row.commit
                  }
                >
                  {row.commit.slice(0, 10)} ↗
                </a>
              </div>
            </div>
            <p>{row.uses}</p>
            {row.repo === reader.repo && row.commit === reader.commit && (
              <a href="#allbridge-reader">
                Inspect the isolated Jupiter reader replay ↑
              </a>
            )}
            {row.versions.length > 0 && !row.versions.includes(row.version) && (
              <p>The version tested differs from the versions listed here.</p>
            )}
            {row.importers.length > 0 && (
              <details>
                <summary>
                  Workspace requirements ({row.importers.length})
                </summary>
                {row.importers.map((item, i) => (
                  <code key={i}>
                    {item.workspace} · {item.requirement}
                  </code>
                ))}
              </details>
            )}
            <div className={s.next}>
              <h3>Retest the application</h3>
              <p>
                {plan.next} Run the{" "}
                <a href={plan.links.fixtures}>saved wires ↗</a> through the
                application before changing its verdict.
              </p>
              <details>
                <summary>Review and copy the agent prompt</summary>
                <Command block label="Retest prompt" text={plan.prompt} />
              </details>
            </div>
            <div className={s.links}>
              <a href={plan.links.local}>Check locally →</a>
              <a href={plan.links.agent}>Set up agent →</a>
              <a href={plan.links.ci}>Generate CI →</a>
              <a href={plan.links.report}>Project report →</a>
              <a href={plan.links.graph}>View in blocker graph →</a>
              <a
                href={
                  "/sync/?project=" +
                  encodeURIComponent(row.repo) +
                  "#infrastructure"
                }
              >
                View in Sync →
              </a>
            </div>
          </div>
        ) : (
          <p>
            No matching project. Reset filters or select another repository.
          </p>
        )}
      </div>
    </section>
  );
}
