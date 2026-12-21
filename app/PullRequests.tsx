"use client";
import { useState } from "react";
import type { PullRequest } from "../lib/audit";
export default function PullRequests({
  prs,
  date,
}: {
  prs: PullRequest[];
  date: string;
}) {
  const [scope, setScope] = useState("all");
  const scopes = ["all", ...new Set(prs.map((p) => p.scope))];
  const filter = (s: string) =>
    s === "all" ? prs : prs.filter((p) => p.scope === s);
  const visible = filter(scope);
  return (
    <section
      id="open-prs"
      tabIndex={-1}
      className="pr-feed-section"
      aria-labelledby="open-prs-heading"
    >
      <div className="pr-feed-card">
        <div className="pr-feed-head">
          <div>
            <div className="sim-eyebrow">GitHub snapshot</div>
            <h2 id="open-prs-heading">
              Open Ecosystem PQ PRs{" "}
              <span className="count" id="pr-count">
                {visible.length}
              </span>
            </h2>
            <p className="pr-feed-sub">
              These proposals cover post-quantum support and SDK compatibility,
              including token accounts owned by PDAs. Scores use the scanned
              commits and exclude pending changes.
            </p>
          </div>
        </div>
        <div
          className="pr-feed-filters"
          id="pr-scope-filters"
          role="group"
          aria-label="Filter open PQ pull requests by scope"
        >
          {scopes.map((s) => (
            <button
              type="button"
              key={s}
              onClick={() => setScope(s)}
              aria-pressed={scope === s}
              className={"pr-filter-pill" + (s === scope ? " is-active" : "")}
              data-pr-scope={s}
            >
              {s === "all" ? "All" : s}{" "}
              <span className="pr-pill-count">{filter(s).length}</span>
            </button>
          ))}
        </div>
        <div className="pr-feed-meta">
          <span id="pr-summary" role="status">
            Showing {visible.length} of {prs.length} open pull requests
            {scope !== "all" && " in " + scope}
          </span>
          {date && <span id="pr-updated">Verified {date} via GitHub API</span>}
        </div>
        <div
          className="pr-feed-list"
          id="pr-feed-list"
          role="region"
          aria-label="Open post-quantum pull requests"
        >
          {!visible.length && (
            <div className="empty">No open pull requests in this category.</div>
          )}
          {visible.map((p) => (
            <a
              key={p.url}
              className="pr-row"
              href={p.url}
              target="_blank"
              rel="noreferrer"
            >
              <div className="pr-row-main">
                <div className="pr-row-top">
                  <span className={"pr-status is-" + p.status.toLowerCase()}>
                    {p.status}
                  </span>
                  <span className="pr-repo">
                    {p.repo}#{p.number}
                  </span>
                  <span className="pr-scope">{p.scope}</span>
                </div>
                <div className="pr-title">{p.title}</div>
              </div>
              <div className="pr-row-right">
                <div className="pr-row-meta">
                  <span className="pr-author">@{p.author}</span>
                  <span className="pr-date">{p.updated_at}</span>
                </div>
                <span className="pr-ext-arrow" aria-hidden="true">
                  ↗
                </span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
