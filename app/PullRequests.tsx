"use client";
import { useMemo, useState } from "react";
import type { IndexKind, PrSummary, ReviewActivity } from "../lib/audit";

const responses = {
  all: "All PRs",
  reviewed: "Reviewed",
  commented: "Comments only",
  silent: "No response",
};
const states = ["active", "open", "draft", "merged", "closed", "all"] as const;
type ResponseFilter = keyof typeof responses;
type StateFilter = (typeof states)[number];
type FeedRow = PrSummary & { activity: ReviewActivity };

const ranges = [
  { label: "All ages", min: 0, max: Infinity },
  { label: "0-1 days", min: 0, max: 2 },
  { label: "2-6 days", min: 2, max: 7 },
  { label: "7-29 days", min: 7, max: 30 },
  { label: "30-89 days", min: 30, max: 90 },
  { label: "90+ days", min: 90, max: Infinity },
];

function response(pr: FeedRow) {
  if (pr.activity.reviewed) return "reviewed";
  return pr.activity.last_response_at ? "commented" : "silent";
}

function age(pr: FeedRow) {
  return pr.status === "MERGED" || pr.status === "CLOSED"
    ? pr.days_open
    : (pr.activity.days_since_response ?? pr.days_open);
}

function timing(pr: FeedRow, everyone: boolean) {
  const days = age(pr);
  const unit = days === 1 ? "day" : "days";
  if (pr.status === "MERGED") return `Merged in ${days} ${unit}`;
  if (pr.status === "CLOSED") return `Closed after ${days} ${unit}`;
  if (pr.activity.last_response_at) {
    return `${days} ${unit} since last ${everyone ? "response" : "maintainer response"}`;
  }
  return `${days} ${unit} silent`;
}

function formatHours(hours: number) {
  if (hours < 1) return "<1h";
  return hours < 48
    ? `${Math.round(hours)}h`
    : `${Math.round(hours / 24)} days`;
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function impactDelta(pr: PrSummary) {
  return pr.impact ? pr.impact.after - pr.impact.before : null;
}

function matchesSearch(pr: PrSummary, query: string) {
  if (!query) return true;
  if (/^#?\d+$/.test(query))
    return String(pr.number) === query.replace(/^#/, "");
  if (query.startsWith("@"))
    return pr.author.toLowerCase().startsWith(query.slice(1));
  const repo = pr.repo.toLowerCase();
  if (/^[^\s#]+#\d+$/.test(query)) return query === `${repo}#${pr.number}`;
  return (
    repo.includes(query) ||
    pr.title.toLowerCase().includes(query) ||
    pr.author.toLowerCase().includes(query)
  );
}

function matchesImpact(pr: PrSummary, filter: string) {
  const change = impactDelta(pr);
  switch (filter) {
    case "high":
      return change !== null && change >= 20;
    case "positive":
      return change !== null && change > 0;
    case "zero":
      return change === 0;
    case "unmeasured":
      return change === null;
    default:
      return true;
  }
}

function stateMatches(pr: PrSummary, state: StateFilter) {
  if (state === "all") return true;
  if (state === "active") return pr.status === "OPEN" || pr.status === "DRAFT";
  return pr.status === state.toUpperCase();
}

export default function PullRequests({
  prs,
  history = [],
  date,
  kind = "pq",
  scores = [],
}: {
  kind?: IndexKind;
  prs: PrSummary[];
  history?: PrSummary[];
  date: string;
  scores?: number[];
}) {
  const [scope, setScope] = useState("all");
  const [activity, setActivity] = useState<ResponseFilter>("all");
  const [range, setRange] = useState(0);
  const [hideDrafts, setHideDrafts] = useState(false);
  const [everyone, setEveryone] = useState(false);
  const [state, setState] = useState<StateFilter>("active");
  const [search, setSearch] = useState("");
  const [impact, setImpact] = useState("all");
  const query = search.trim().toLowerCase();
  function selectState(next: StateFilter) {
    setState(next);
    setHideDrafts(false);
    setScope("all");
    setActivity("all");
    setRange(0);
  }
  const index = kind === "pq" ? "PQ" : "Constellation";
  const allPrs = useMemo(() => [...prs, ...history], [prs, history]);
  const statePrs = allPrs.filter((p) => stateMatches(p, state));
  const available = hideDrafts
    ? statePrs.filter((p) => p.status !== "DRAFT")
    : statePrs;
  const eligible = available
    .filter((p) => matchesImpact(p, impact) && matchesSearch(p, query))
    .map((p) => ({
      ...p,
      activity: everyone ? p.all_respondents : p.maintainers,
    }));
  const scopes = ["all", ...new Set(available.map((p) => p.scope))];
  const byScope = (value: string) =>
    value === "all" ? eligible : eligible.filter((p) => p.scope === value);
  const scoped = byScope(scope);
  const byResponse = (key: ResponseFilter) =>
    key === "all" ? scoped : scoped.filter((p) => response(p) === key);
  const reviewedCount = byResponse("reviewed").length;
  const commentedCount = byResponse("commented").length;
  const silentCount = byResponse("silent").length;
  const pct = (count: number) =>
    scoped.length ? Math.round((count / scoped.length) * 1000) / 10 : 0;
  const showOpenSplit =
    (state === "active" || state === "open" || state === "draft") &&
    scoped.length > 0;
  const matched = byResponse(activity);
  const byAge = (i: number) =>
    matched.filter((p) => age(p) >= ranges[i].min && age(p) < ranges[i].max);
  const visible = byAge(range).sort((a, b) => age(b) - age(a));
  const ageLabel =
    state === "merged" || state === "closed"
      ? "Days from opening to outcome"
      : state === "all"
        ? "Days waiting or time to closure"
        : activity === "silent"
          ? "Days open"
          : activity === "all"
            ? "Days since response or opening"
            : "Days since last response";
  const resolved = history.filter(
    (p) => p.status === "MERGED" || p.status === "CLOSED",
  );
  const merged = history.filter((p) => p.status === "MERGED");
  const mergedHours = merged
    .filter((p) => p.merged_at)
    .map(
      (p) => (Date.parse(p.merged_at!) - Date.parse(p.created_at)) / 3_600_000,
    );
  const mergedImpacts = new Map<string, number>();
  for (const p of merged) {
    const delta = impactDelta(p);
    if (delta !== null)
      mergedImpacts.set(`${p.repo}:${p.impact?.result_sha}`, delta);
  }
  const mergedPoints = [...mergedImpacts.values()].reduce(
    (sum, value) => sum + value,
    0,
  );
  const pendingByRepo = new Map<string, number>();
  for (const p of prs) {
    const delta = impactDelta(p);
    if (delta !== null && delta > 0)
      pendingByRepo.set(
        p.repo,
        Math.max(pendingByRepo.get(p.repo) ?? 0, delta),
      );
  }
  const pendingPoints = [...pendingByRepo.values()].reduce(
    (sum, value) => sum + value,
    0,
  );
  const measuredMerged = merged.filter((p) => p.impact).length;
  const measuredActive = prs.filter((p) => p.impact).length;
  const medianHours = median(mergedHours);
  const repoActivity = useMemo(() => {
    const grouped = new Map<string, PrSummary[]>();
    for (const p of allPrs)
      grouped.set(p.repo, [...(grouped.get(p.repo) ?? []), p]);
    return [...grouped.entries()]
      .map(([repo, rows]) => {
        const replied = rows.filter((p) => p.maintainers.first_response_at);
        const firstHours = replied.map(
          (p) =>
            (Date.parse(p.maintainers.first_response_at!) -
              Date.parse(p.created_at)) /
            3_600_000,
        );
        return {
          repo,
          rows,
          replied: replied.length,
          first: median(firstHours),
        };
      })
      .sort(
        (a, b) =>
          b.replied / b.rows.length - a.replied / a.rows.length ||
          (a.first ?? Infinity) - (b.first ?? Infinity) ||
          a.repo.localeCompare(b.repo, "en"),
      );
  }, [allPrs]);
  const counts = (filter: StateFilter) =>
    allPrs.filter((p) => stateMatches(p, filter)).length;
  const projected = scores.length
    ? (scores.reduce((sum, score) => sum + score, 0) + pendingPoints) /
      scores.length
    : null;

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
            <div className="sim-eyebrow">GitHub snapshot · {date} UTC</div>
            <h2 id="open-prs-heading">{index} contribution history</h2>
            <p className="pr-feed-sub">
              Open PRs add zero points to either index. Scores reflect the
              scanned commits. This history covers selected public PRs from
              multiple authors.
            </p>
          </div>
          {state === "active" && (
            <button
              type="button"
              className="pr-drafts"
              aria-pressed={hideDrafts}
              onClick={() => {
                if (
                  !hideDrafts &&
                  !statePrs.some(
                    (p) => p.status !== "DRAFT" && p.scope === scope,
                  )
                )
                  setScope("all");
                setHideDrafts(!hideDrafts);
              }}
            >
              Hide drafts
            </button>
          )}
        </div>
        <div
          className="pr-state-filters"
          role="group"
          aria-label="Filter contribution history by status"
        >
          {states.map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={state === value}
              onClick={() => selectState(value)}
            >
              {value === "active"
                ? "Active"
                : value[0].toUpperCase() + value.slice(1)}{" "}
              <strong>{counts(value)}</strong>
            </button>
          ))}
        </div>
        <div
          className="pr-history-stats"
          aria-label="Contribution history summary"
        >
          <div>
            <span>Merge rate</span>
            <strong>
              {resolved.length
                ? `${Math.round((merged.length / resolved.length) * 100)}%`
                : "n/a"}
            </strong>
            <small>
              {merged.length} merged of {resolved.length} resolved
            </small>
          </div>
          <div>
            <span>Median time to merge</span>
            <strong>
              {medianHours === null ? "n/a" : formatHours(medianHours)}
            </strong>
            <small>From opening to merge</small>
          </div>
          <div>
            <span>Merged repo points</span>
            <strong>
              {measuredMerged
                ? mergedPoints > 0
                  ? `+${mergedPoints}`
                  : mergedPoints
                : "n/a"}
            </strong>
            <small>
              {measuredMerged} of {merged.length} merged PRs measured
              {measuredMerged !== mergedImpacts.size &&
                ` · ${mergedImpacts.size} distinct merges`}
            </small>
          </div>
          <div>
            <span>Potential repo points</span>
            <strong>
              {measuredActive
                ? pendingPoints > 0
                  ? `+${pendingPoints}`
                  : pendingPoints
                : "n/a"}
            </strong>
            <small>
              {measuredActive} of {prs.length} active PRs measured
            </small>
          </div>
        </div>
        <p className="pr-measurement-note">
          {projected !== null && pendingByRepo.size > 0 ? (
            <>
              If the highest-scoring proposal in each of {pendingByRepo.size}{" "}
              repositories merged, the {index} average would reach{" "}
              <strong>{projected.toFixed(1)}/100</strong>. Only measured gains
              count toward this projection. Drafts are included.
            </>
          ) : measuredActive ? (
            "No measured proposal increases this score."
          ) : (
            "No pending proposals have been measured."
          )}
        </p>
        <div className="pr-discovery">
          <label className="search-box">
            <input
              type="search"
              aria-label="Search pull requests"
              placeholder="Repo, title, @author or #PR"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <select
            aria-label="Repository point change"
            value={impact}
            onChange={(event) => setImpact(event.target.value)}
          >
            <option value="all">All point changes</option>
            <option value="high">+20 repo points or more</option>
            <option value="positive">Any gain</option>
            <option value="zero">No change (0 points)</option>
            <option value="unmeasured">Unmeasured</option>
          </select>
          <button
            type="button"
            onClick={() => {
              selectState("active");
              setSearch("");
              setImpact("all");
              setEveryone(false);
            }}
          >
            Reset filters
          </button>
        </div>
        {(query || impact !== "all") && (
          <div className="pr-jump">
            {visible.length ? (
              <a href="#pr-feed-list">
                View {visible.length} matching{" "}
                {visible.length === 1 ? "PR" : "PRs"} ↓
              </a>
            ) : (
              "No matches. Try a different status or reset filters."
            )}
          </div>
        )}
        {scopes.length > 2 && (
          <div
            className="pr-feed-filters"
            id="pr-scope-filters"
            role="group"
            aria-label="Filter pull requests by scope"
          >
            {scopes.map((value) => (
              <button
                type="button"
                key={value}
                onClick={() => setScope(value)}
                aria-pressed={scope === value}
                className={
                  "pr-filter-pill" + (value === scope ? " is-active" : "")
                }
                data-pr-scope={value}
              >
                {value === "all" ? "All scopes" : value}{" "}
                <span className="pr-pill-count">{byScope(value).length}</span>
              </button>
            ))}
          </div>
        )}
        <div className="pr-response-heading">
          <h3>Responses</h3>
          <div role="group" aria-label="Count responses from">
            {["Maintainers", "All people"].map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={everyone === (i === 1)}
                onClick={() => setEveryone(i === 1)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {showOpenSplit && (
          <div
            className="pr-response-split"
            aria-label="Open pull request review versus silence split"
          >
            <div className="pr-split-labels">
              <span className="pr-split-item is-reviewed">
                <span className="pr-split-dot" aria-hidden="true" />
                <strong>{reviewedCount}</strong> open with review (
                {pct(reviewedCount)}%)
              </span>
              <span className="pr-split-item is-commented">
                <span className="pr-split-dot" aria-hidden="true" />
                <strong>{commentedCount}</strong> comments only (
                {pct(commentedCount)}%)
              </span>
              <span className="pr-split-item is-silent">
                <span className="pr-split-dot" aria-hidden="true" />
                <strong>{silentCount}</strong> open with silence (
                {pct(silentCount)}%)
              </span>
            </div>
            <div className="pr-split-bar" aria-hidden="true">
              {reviewedCount > 0 && (
                <span
                  className="pr-split-seg is-reviewed"
                  style={{ width: `${(reviewedCount / scoped.length) * 100}%` }}
                />
              )}
              {commentedCount > 0 && (
                <span
                  className="pr-split-seg is-commented"
                  style={{
                    width: `${(commentedCount / scoped.length) * 100}%`,
                  }}
                />
              )}
              {silentCount > 0 && (
                <span
                  className="pr-split-seg is-silent"
                  style={{ width: `${(silentCount / scoped.length) * 100}%` }}
                />
              )}
            </div>
          </div>
        )}
        <div className="pr-responses" role="group" aria-label="Response status">
          {(Object.keys(responses) as ResponseFilter[]).map((key) => (
            <button
              type="button"
              key={key}
              data-response={key}
              aria-pressed={key === activity}
              onClick={() => {
                setActivity(key);
                setRange(0);
              }}
            >
              <span>{responses[key]}</span>
              <strong>{byResponse(key).length}</strong>
            </button>
          ))}
        </div>
        <div className="pr-age">
          <span id="pr-age-label">{ageLabel}</span>
          <div role="group" aria-labelledby="pr-age-label">
            {ranges.map(({ label }, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={i === range}
                onClick={() => setRange(i)}
              >
                {label} <span>{byAge(i).length}</span>
              </button>
            ))}
          </div>
        </div>
        <details className="pr-method">
          <summary>How contribution data is counted</summary>
          <p>
            Maintainers are people GitHub identifies as repository owners,
            organization members or collaborators. Both views exclude the PR
            author and GitHub bots. A review counts even when it is later
            dismissed.
          </p>
          <p>
            The summary covers all tracked PRs. Merge rate divides merges by all
            resolved PRs. Merged points compare each distinct merge with its
            first parent. Pending points compare GitHub’s merge preview with the
            scanned commit. Each repository contributes at most one gain to the
            projection.
          </p>
          <p>
            We count UTC calendar days since the last reply or, for unanswered
            PRs, since opening. Resolved PRs show days from opening to closure
            and exclude later replies. The repository breakdown uses the first
            maintainer reply on each PR that received one.
          </p>
        </details>
        <details className="pr-method pr-repo-responses">
          <summary>Maintainer response by repository</summary>
          <div className="pr-repo-response-list">
            {repoActivity.map(({ repo, rows, replied, first }) => (
              <div key={repo}>
                <code>{repo}</code>
                <span>
                  {replied}/{rows.length} PRs answered
                </span>
                <span>
                  {first === null
                    ? "No recorded reply"
                    : `First reply in ${formatHours(first)} (median)`}
                </span>
              </div>
            ))}
          </div>
        </details>
        <div className="pr-feed-meta">
          <span id="pr-summary" role="status">
            Showing {visible.length} of {statePrs.length}{" "}
            {state === "all" ? "tracked" : state} PRs
            {scope !== "all" && " in " + scope}
          </span>
          <span>
            {state === "closed" || state === "merged"
              ? "Longest duration first"
              : state === "all"
                ? "Most days first"
                : "Longest wait first"}
          </span>
        </div>
        {visible.length > 0 && (
          <a className="skip-results" href="#after-prs">
            Skip pull request results
          </a>
        )}
        <div
          className="pr-feed-list"
          id="pr-feed-list"
          tabIndex={-1}
          role="region"
          aria-label={`${state === "active" ? "Open" : state} ${index} pull requests`}
        >
          {!visible.length && (
            <div className="empty">No pull requests match these filters.</div>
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
                <div className="pr-activity">
                  <span data-response={response(p)}>
                    {response(p) === "silent" && !everyone
                      ? "No maintainer response"
                      : responses[response(p)]}
                  </span>
                  {!everyone &&
                    !p.maintainers.last_response_at &&
                    p.all_respondents.last_response_at && (
                      <span>
                        {p.all_respondents.reviewed
                          ? "Community review"
                          : "Community comment"}
                      </span>
                    )}
                  <span>
                    {timing(p, everyone)} ·{" "}
                    <time
                      dateTime={
                        p.closed_at ??
                        p.activity.last_response_at ??
                        p.created_at
                      }
                    >
                      {(
                        p.closed_at ??
                        p.activity.last_response_at ??
                        p.created_at
                      ).slice(0, 10)}
                    </time>
                  </span>
                  {p.impact && (
                    <span className="pr-impact">
                      {p.status === "MERGED" ? "Merged" : "Potential"}{" "}
                      {p.impact.before} → {p.impact.after} ·{" "}
                      {p.impact.after > p.impact.before ? "+" : ""}
                      {p.impact.after - p.impact.before} repo points
                    </span>
                  )}
                  {!p.impact && p.status !== "CLOSED" && (
                    <span className="pr-impact">
                      {p.impact_reason ?? "Impact pending measurement"}
                    </span>
                  )}
                </div>
              </div>
              <div className="pr-row-right">
                <div className="pr-row-meta">
                  <span className="pr-author">@{p.author}</span>
                </div>
                <span className="pr-ext-arrow" aria-hidden="true">
                  ↗
                </span>
              </div>
            </a>
          ))}
        </div>
        {visible.length > 0 && (
          <a className="pr-return" id="after-prs" href="#open-prs">
            Back to PR filters ↑
          </a>
        )}
      </div>
    </section>
  );
}
