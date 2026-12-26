"use client";
import { useSyncLocation } from "./useSyncLocation";
import { useCallback, useState } from "react";
import Flow from "./Flow";
import { evidenceLabels } from "../../lib/evidence-labels";
import type { Registry } from "../../lib/infrastructure";
import { reportPath, guideLink } from "../../lib/site";
import s from "./sync.module.css";
import VisibleList from "./VisibleList";
import ui from "./infra.module.css";

export const projectHref = (repo: string) =>
  "/sync/?project=" + encodeURIComponent(repo) + "#infrastructure";
export default function RegistryGraph({ graph }: { graph: Registry }) {
  const { nodes, declarations, tests } = graph;
  const [project, setProject] = useState("solana-foundation/anchor");
  const [layer, setLayer] = useState("");
  const [query, setQuery] = useState("");
  const [direction, setDirection] = useState("both");
  const layers = [...new Set(nodes.map((n) => n.layer))].sort();
  const filtered = nodes.filter(
    (n) =>
      (!layer || n.layer === layer) &&
      n.repo.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = filtered.find((n) => n.repo === project) ?? filtered[0];
  const repo = selected?.repo;
  const ready = useSyncLocation(
    useCallback(
      (params: URLSearchParams) => {
        const p = params.get("project");
        setLayer("");
        setQuery("");
        setProject(
          p && nodes.some((n) => n.repo === p) ? p : "solana-foundation/anchor",
        );
        setDirection("both");
      },
      [nodes],
    ),
  );
  function choose(next: string) {
    setProject(next);
    setDirection("both");
    setLayer("");
    setQuery("");
    const url = new URL(location.href);
    url.searchParams.set("project", next);
    url.hash = "infrastructure";
    history.pushState(history.state, "", url);
    document.getElementById("infrastructure")?.scrollIntoView();
  }
  const connections = [
    ...tests
      .filter((t) => t.upstream)
      .map((t) => ({
        repo: t.repo,
        upstream: t.upstream!,
        label:
          t.package +
          " " +
          t.version +
          " · " +
          evidenceLabels[t.status] +
          " · " +
          t.passed +
          "/" +
          t.fixtures +
          " V2 fixtures",
        url:
          "/interop/?repo=" +
          encodeURIComponent(t.repo) +
          "#resolved-dependencies",
        source: "Inspect evidence",
      })),
    ...declarations.map((d) => ({
      repo: d.repo,
      upstream: d.upstream,
      label: d.package + " " + d.requirement + " · " + d.scope,
      url: d.evidence,
      source: "Manifest",
    })),
  ];
  const links = connections.filter(
    (d) =>
      (direction !== "in" && d.repo === repo) ||
      (direction !== "out" && d.upstream === repo),
  );
  const neighbors = [
    ...new Set(links.map((l) => (l.repo === repo ? l.upstream : l.repo))),
  ];
  return (
    <section id="infrastructure">
      <div className={s.line}>
        <h2>Infrastructure graph</h2>
        <div className={ui.shortcuts}>
          <a href="/sync/?view=3d#dependency-graph">3D blocker graph ↗</a>
          <a href="/interop/#resolved-dependencies">Resolved dependencies →</a>
          <a href="/infrastructure.json">Infrastructure JSON ↓</a>
        </div>
      </div>
      <p>
        Explore {nodes.length} projects across {layers.length} layers. Select
        any connected project to follow its dependencies.
      </p>
      <div className={s.filters}>
        <label>
          Infrastructure layer
          <select
            disabled={!ready}
            value={layer}
            onChange={(e) => {
              setLayer(e.target.value);
              setQuery("");
              setDirection("both");
            }}
          >
            <option value="">All layers ({nodes.length})</option>
            {layers.map((l) => (
              <option key={l} value={l}>
                {l} ({nodes.filter((n) => n.layer === l).length})
              </option>
            ))}
          </select>
        </label>
        <label>
          Find a project
          <input
            disabled={!ready}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setDirection("both");
            }}
            placeholder="Owner or repository"
          />
        </label>
      </div>
      {selected && (
        <Flow
          disabled={!ready}
          key={repo}
          links={connections}
          selected={selected}
          choose={choose}
        />
      )}
      {selected ? (
        <div className={ui.grid}>
          <VisibleList value={repo} key={layer + query}>
            {filtered.map((n) => (
              <button
                disabled={!ready}
                key={n.repo}
                aria-pressed={n.repo === repo}
                onClick={() => {
                  setProject(n.repo);
                  setDirection("both");
                  const url = new URL(location.href);
                  url.searchParams.set("project", n.repo);
                  url.hash = "infrastructure";
                  history.replaceState(history.state, "", url);
                }}
              >
                {n.repo}
              </button>
            ))}
          </VisibleList>
          <div inert={!ready} className={ui.panel}>
            <small>
              {selected.layer} · {selected.language}
            </small>
            <h3>{repo}</h3>
            <small>
              Root manifest · {selected.manifest} · {neighbors.length} linked
              projects
            </small>
            <div className={ui.actions}>
              {selected.pq !== null ? (
                <a href={reportPath(repo)}>PQ {selected.pq}/100</a>
              ) : (
                <a href={"https://github.com/" + repo}>Unindexed source</a>
              )}
              {selected.constellation !== undefined && (
                <a href={reportPath(repo) + "#constellation"}>
                  Constellation {selected.constellation}/100
                </a>
              )}
              {selected.validator && (
                <a
                  href={
                    "/sync/?client=" +
                    encodeURIComponent(repo) +
                    "#validator-upgrades"
                  }
                >
                  Validator releases
                </a>
              )}
              <a href={guideLink(repo, "ci-check")}>Generate CI</a>
              <a href={projectHref(repo)}>Permalink</a>
            </div>
            <div className={ui.tabs}>
              {[
                ["both", "All links"],
                ["out", "Uses"],
                ["in", "Used by"],
              ].map(([value, label]) => (
                <button
                  disabled={!ready}
                  key={value}
                  aria-pressed={direction === value}
                  onClick={() => setDirection(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div key={repo + direction} className={ui.links}>
              {neighbors.map((other) => (
                <div key={other} className={ui.row}>
                  <button disabled={!ready} onClick={() => choose(other)}>
                    {other} ↗
                  </button>
                  {links
                    .filter((l) => l.repo === other || l.upstream === other)
                    .map((l) => (
                      <small key={l.label + l.url}>
                        {l.repo === repo ? "Uses" : "Used by"} · {l.label} ·{" "}
                        <a href={l.url}>{l.source}</a>
                      </small>
                    ))}
                </div>
              ))}
              {!neighbors.length && (
                <p>
                  No matching links in this snapshot.{" "}
                  {selected.commit && (
                    <a
                      href={
                        "https://github.com/" +
                        repo +
                        "/tree/" +
                        selected.commit
                      }
                    >
                      Inspect the indexed source
                    </a>
                  )}
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <button
          disabled={!ready}
          onClick={() => {
            setLayer("");
            setQuery("");
          }}
        >
          No projects found · Clear filters
        </button>
      )}
      <p>
        Links include tested readers and selected packages in root Cargo and npm
        manifests. Workspace declarations and development dependencies can
        differ from what ships. Missing links mean we lack evidence.
      </p>
    </section>
  );
}
