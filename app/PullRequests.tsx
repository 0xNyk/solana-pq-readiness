"use client";
import { useState } from "react";
import type { IndexKind, PullRequest, ReviewActivity } from "../lib/audit";

const responses = {
  all: "All PRs",
  reviewed: "Reviewed",
  commented: "Comments only",
  silent: "No response",
};
type ResponseFilter = keyof typeof responses;

type FeedRow = PullRequest & { activity: ReviewActivity };

function response(pr: FeedRow) {
  if (pr.activity.reviewed) return "reviewed";
  return pr.activity.last_response_at ? "commented" : "silent";
}

function age(pr: FeedRow) {
  return pr.activity.days_since_response ?? pr.days_open;
}

const ranges = [
  { label: "All ages", min: 0, max: Infinity },
  { label: "0–1 days", min: 0, max: 2 },
  { label: "2–6 days", min: 2, max: 7 },
  { label: "7–29 days", min: 7, max: 30 },
  { label: "30–89 days", min: 30, max: 90 },
  { label: "90+ days", min: 90, max: Infinity },
];

function timing(pr: FeedRow) {
  const days = age(pr);
  return `${days} ${days === 1 ? "day" : "days"} ${pr.activity.last_response_at ? "since response" : "open"}`;
}

export default function PullRequests({
  prs,
  date,
  kind = "pq",
}: {
  kind?: IndexKind;
  prs: PullRequest[];
  date: string;
}) {
  const [scope, setScope] = useState("all");
  const [activity, setActivity] = useState<ResponseFilter>("all");
  const [range, setRange] = useState(0);
  const [hideDrafts, setHideDrafts] = useState(false);
  const [everyone, setEveryone] = useState(false);
  const index = kind === "pq" ? "PQ" : "Constellation";
  const scopes = ["all", ...new Set(prs.map((p) => p.scope))];
  const eligible = prs
    .filter((p) => !hideDrafts || p.status !== "DRAFT")
    .map((p) => ({
      ...p,
      activity: everyone ? p.all_respondents : p.maintainers,
    }));
  const byScope = (s: string) =>
    s === "all" ? eligible : eligible.filter((p) => p.scope === s);
  const scoped = byScope(scope);
  const byResponse = (key: ResponseFilter) =>
    key === "all" ? scoped : scoped.filter((p) => response(p) === key);
  const matched = byResponse(activity);
  const byAge = (i: number) =>
    matched.filter((p) => age(p) >= ranges[i].min && age(p) < ranges[i].max);
  const visible = byAge(range).sort((a, b) => age(b) - age(a));
  const ageLabel =
    activity === "silent"
      ? "Days open"
      : activity === "all"
        ? "Days since response or opening"
        : "Days since last response";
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
            <h2 id="open-prs-heading">Open {index} pull requests</h2>
            <p className="pr-feed-sub">
              Open PRs add zero points to either index. Both scores use the code
              at each scanned commit.
            </p>
          </div>
          <button
            type="button"
            className="pr-drafts"
            aria-pressed={hideDrafts}
            onClick={() => setHideDrafts(!hideDrafts)}
          >
            Hide drafts
          </button>
        </div>
        {scopes.length > 2 && (
          <div
            className="pr-feed-filters"
            id="pr-scope-filters"
            role="group"
            aria-label="Filter open pull requests by scope"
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
                {s === "all" ? "All scopes" : s}{" "}
                <span className="pr-pill-count">{byScope(s).length}</span>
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
          <summary>What counts as a response?</summary>
          <p>
            Maintainers includes people GitHub identifies as repository owners,
            organization members or collaborators. Those roles can miss a
            maintainer or include other team members. Choose All people to
            include other public contributors. Both views exclude the PR author
            and GitHub bot accounts.
          </p>
          <p>
            Reviewed covers any submitted review, even if later dismissed.
            Comments only covers discussion or inline replies without a review.
            No response means we found neither from the selected group on this
            PR.
          </p>
          <p>
            We count UTC calendar days from the last response, or from opening
            if the selected group has yet to respond, through the snapshot date.
            Drafts are included by default. A new push or comment edit does not
            reset the clock.
          </p>
        </details>
        <div className="pr-feed-meta">
          <span id="pr-summary" role="status">
            Showing {visible.length} of {prs.length} tracked PRs
            {scope !== "all" && " in " + scope}
          </span>
          <span>Longest wait first</span>
        </div>
        <div
          className="pr-feed-list"
          id="pr-feed-list"
          role="region"
          aria-label={`Open ${index} pull requests`}
        >
          {!visible.length && (
            <div className="empty">
              No open pull requests match these filters.
            </div>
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
                    {timing(p)} ·{" "}
                    <time
                      dateTime={p.activity.last_response_at ?? p.created_at}
                    >
                      {(p.activity.last_response_at ?? p.created_at).slice(
                        0,
                        10,
                      )}
                    </time>
                  </span>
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
      </div>
    </section>
  );
}
