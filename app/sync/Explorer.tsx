"use client";
import { resolutionHref } from "../../lib/retest";
import { useSyncLocation } from "./useSyncLocation";
import { blockerHref, releaseOf } from "../../lib/blockerLinks";
import BlockerMap from "./BlockerMap";
import { useCallback, useMemo, useState } from "react";
import type { releaseActivity } from "../../lib/infrastructure";
import type { Edge } from "../../lib/graph";
import type { syncFeed } from "../../lib/sync";
import { guideLink, reportPath, source } from "../../lib/site";
import s from "./sync.module.css";

function ranked(edges: Edge[], key: (e: Edge) => string) {
  const counts = new Map<string, number>();
  for (const e of edges) counts.set(key(e), (counts.get(key(e)) ?? 0) + 1);
  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
}
const stamp = (time: string) => time.slice(0, 16).replace("T", " ");

export default function Explorer({
  feed,
  releases: publications,
  edges,
}: {
  feed: typeof syncFeed;
  releases: typeof releaseActivity;
  edges: Edge[];
}) {
  const families = useMemo(() => ranked(edges, (e) => e.family), [edges]);
  const [downstream, setDownstream] = useState("");
  const [family, setFamily] = useState(families[0]?.[0] ?? "");
  const [release, setRelease] = useState("");
  const [kind, setKind] = useState("");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const changes = feed.changes.filter(
    (c) =>
      (!kind || c.kind === kind) &&
      c.repo.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const [spatial, setSpatial] = useState(false);
  const selected = useMemo(
    () => edges.filter((e) => e.family === family),
    [edges, family],
  );
  const releases = ranked(selected, releaseOf);
  const targets = selected.filter((e) => !release || releaseOf(e) === release);
  const ready = useSyncLocation(
    useCallback(
      (params: URLSearchParams) => {
        const f = families.find(([name]) => name === params.get("family"))?.[0];
        const r = params.get("release");
        const matches = edges.filter(
          (e) => e.family === f && releaseOf(e) === r,
        );
        const open = params.get("view") === "3d";
        setFamily(f ?? families[0]?.[0] ?? "");
        setRelease(matches.length && r ? r : "");
        setSpatial(open);
        setDownstream(
          open
            ? (matches.find((e) => e.repo === params.get("downstream"))?.repo ??
                "")
            : "",
        );
      },
      [edges, families],
    ),
  );

  function choose(f: string, r = "", repo = "", open = spatial) {
    setFamily(f);
    setRelease(r);
    setSpatial(open);
    setDownstream(repo);
    const url = new URL(location.href);
    url.searchParams.set("family", f);
    if (r) url.searchParams.set("release", r);
    else url.searchParams.delete("release");
    if (repo) url.searchParams.set("downstream", repo);
    else url.searchParams.delete("downstream");
    if (open) url.searchParams.set("view", "3d");
    else if (url.searchParams.get("view") === "3d")
      url.searchParams.delete("view");
    url.hash = "dependency-graph";
    if (url.href !== location.href) history.pushState(history.state, "", url);
  }
  return (
    <>
      <section id="sync-changes">
        <div className={s.line}>
          <h2>What changed</h2>
          <a href="/pulse/">Browse Pulse →</a>
          <a href="/sync.json">Download Sync JSON ↓</a>
        </div>
        <h3>Recent validator releases</h3>
        {publications.slice(0, 4).map((r) => (
          <div className={s.event} key={r.evidence}>
            <a href={r.href}>{r.repo}</a>
            <a href={r.evidence}>
              {r.tag}
              {r.prerelease ? " · Prerelease" : ""}
            </a>
            <small>{stamp(r.publishedAt)} UTC</small>
          </div>
        ))}
        <h3>Repository updates</h3>
        <p>
          <a
            href={source + "/blob/" + feed.baseCommit + "/data/scoreboard.json"}
          >
            {stamp(feed.baseAt)}
          </a>{" "}
          → <a href="/data.json">{stamp(feed.generatedAt)}</a> UTC. These
          snapshots track commits and test results. A retest can leave the
          outcome unchanged.
        </p>
        <div className={s.stats}>
          <div>
            <b>{feed.changes.length}</b>updates
          </div>
          <a href="#dependency-graph">
            <b>{ranked(edges, releaseOf).length}</b>tested releases
          </a>
          <a href="#dependency-graph">
            <b>{edges.length}</b>projects to retest
          </a>
        </div>
        <div className={s.filters}>
          <label>
            Repository
            <input
              disabled={!ready}
              type="search"
              placeholder="Search owner or project"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setExpanded(false);
              }}
            />
          </label>
          <label>
            Change type
            <select
              disabled={!ready}
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setExpanded(false);
              }}
            >
              <option value="">All updates</option>
              {[...new Set(feed.changes.map((c) => c.kind))].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        <div aria-live="polite">
          {!changes.length && (
            <p>
              No matching updates.{" "}
              <button
                disabled={!ready}
                onClick={() => {
                  setKind("");
                  setQuery("");
                }}
              >
                Clear filters
              </button>
            </p>
          )}
        </div>
        {changes.slice(0, expanded ? undefined : 4).map((c) => {
          const edge = edges.find((e) => e.repo === c.repo);
          return (
            <div key={c.repo + c.kind + c.after} className={s.event}>
              <div>
                <a href={reportPath(c.repo)}>{c.repo}</a>
                <small>{c.kind}</small>
              </div>
              <div>
                {c.kind === "retested without change" ? (
                  c.after
                ) : c.before === c.after ? (
                  c.detail
                ) : (
                  <>
                    {c.before} → {c.after}
                  </>
                )}
              </div>
              {edge && (
                <a
                  href={`/sync/?family=${encodeURIComponent(edge.family)}&release=${encodeURIComponent(releaseOf(edge))}#dependency-graph`}
                  onClick={(event) => {
                    if (
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.altKey
                    )
                      return;
                    event.preventDefault();
                    choose(edge.family, releaseOf(edge));
                    document
                      .getElementById("dependency-graph")
                      ?.scrollIntoView();
                  }}
                >
                  Trace release ↓
                </a>
              )}
            </div>
          );
        })}
        {changes.length > 4 && (
          <button
            disabled={!ready}
            className={s.more}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? "Show fewer updates"
              : "Show all " + changes.length + " updates"}
          </button>
        )}
      </section>
      <section id="dependency-graph">
        <div className={s.line}>
          <h2>V2 blocker graph</h2>
          <button
            disabled={!ready}
            className={s.spatial}
            aria-expanded={spatial}
            onClick={() => choose(family, release, "", !spatial)}
          >
            {spatial ? "Close 3D graph" : "3D blocker graph"}
          </button>
        </div>
        <p>
          Each release below read none of the V2 fixtures. Follow a library to
          the projects that use it. Their own builds still need testing.{" "}
          <a href="/developers/#runtime-tests">Run the fixtures</a>
        </p>
        {!!edges.length ? (
          <>
            <div className={s.filters}>
              <label>
                SDK family
                <select
                  disabled={!ready}
                  value={family}
                  onChange={(e) => choose(e.target.value)}
                >
                  {families.map(([key, n]) => (
                    <option key={key} value={key}>
                      {key} ({n})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Package release
                <select
                  disabled={!ready}
                  value={release}
                  onChange={(e) => choose(family, e.target.value)}
                >
                  <option value="">All releases ({releases.length})</option>
                  {releases.map(([key, n]) => (
                    <option key={key} value={key}>
                      {key} ({n})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {spatial && (
              <BlockerMap
                key={family}
                edges={selected}
                release={release}
                downstream={downstream}
                choose={(r, repo) => choose(family, r, repo)}
              />
            )}
            <div inert={!ready} className={s.graph}>
              <div>
                <h3>01 · SDK family</h3>
                {families.map(([key, n]) => (
                  <button
                    disabled={!ready}
                    key={key}
                    aria-pressed={key === family}
                    onClick={() => choose(key)}
                  >
                    <span>{key}</span>
                    <b>{n}</b>
                    <i style={{ width: (n / families[0][1]) * 100 + "%" }} />
                  </button>
                ))}
              </div>
              <div>
                <h3>02 · Tested release</h3>
                {releases.map(([key, n]) => (
                  <button
                    disabled={!ready}
                    key={key}
                    aria-pressed={key === release}
                    onClick={() => choose(family, release === key ? "" : key)}
                  >
                    <span>{key}</span>
                    <b>{n}</b>
                  </button>
                ))}
              </div>
              <div>
                <h3 aria-live="polite">Retest queue ({targets.length})</h3>
                {targets.map((e) => (
                  <div
                    key={e.repo}
                    className={s.target}
                    data-selected={e.repo === downstream}
                  >
                    <a href={reportPath(e.repo)}>{e.repo}</a>
                    <small>
                      {releaseOf(e)} · {e.passed}/{e.fixtures} ·{" "}
                      {e.tested_at.slice(0, 10)}
                    </small>
                    <a
                      href={blockerHref(e)}
                      aria-current={e.repo === downstream ? "true" : undefined}
                      onClick={(event) => {
                        if (
                          event.metaKey ||
                          event.ctrlKey ||
                          event.shiftKey ||
                          event.altKey
                        )
                          return;
                        event.preventDefault();
                        choose(e.family, releaseOf(e), e.repo, true);
                        requestAnimationFrame(() => {
                          const node =
                            document.querySelector<HTMLButtonElement>(
                              '#dependency-graph button[data-level="2"][aria-current="true"]',
                            );
                          node?.focus({ preventScroll: true });
                          node?.parentElement?.scrollIntoView({
                            block: "center",
                          });
                        });
                      }}
                    >
                      Show in graph
                    </a>{" "}
                    · <a href={resolutionHref(e.repo)}>Retest plan</a> ·{" "}
                    <a href={guideLink(e.repo, "ci-check")}>Generate CI</a> ·{" "}
                    <a
                      href={
                        "https://github.com/" + e.repo + "/tree/" + e.commit
                      }
                    >
                      Source ↗
                    </a>
                  </div>
                ))}
              </div>
            </div>
            <p>
              Counts show downstream repositories. Generated CI checks source
              regressions. Confirm V2 support with a runtime test before closing
              a blocker.
            </p>
          </>
        ) : (
          <p>No downstream retests pending.</p>
        )}
      </section>
    </>
  );
}
