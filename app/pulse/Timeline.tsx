"use client";
import { useEffect, useState, useRef } from "react";
import type { PulseEvent } from "../../lib/pulse";
import { useWatch } from "./useWatch";
import { useArchive } from "./useArchive";
import { follows } from "./watch";
import { revision } from "../../lib/pulseHistory";
import s from "./pulse.module.css";
const categories = [
  "all",
  "readiness",
  "interop",
  "validators",
  "protocol",
  "project",
] as const;
const labels = {
  all: "All",
  readiness: "Readiness",
  interop: "Interop",
  validators: "Validators",
  protocol: "Protocol",
  project: "SolPQ",
};
const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export default function Timeline({
  events,
  subjects,
}: {
  events: PulseEvent[];
  subjects: string[];
}) {
  const [category, setCategory] = useState("all");
  const [q, setQ] = useState("");
  const [ready, setReady] = useState(false);
  const watch = useWatch(events);
  const [watching, setWatching] = useState(false);
  const [archive, setArchive] = useState(false);
  const [subject, setSubject] = useState("");
  const [target, setTarget] = useState("");
  const [limit, setLimit] = useState(40);
  const { saved, failed } = useArchive(archive);
  const editing = useRef(false);
  useEffect(() => {
    function read() {
      const params = new URLSearchParams(location.search);
      setCategory(
        categories.find((k) => k === params.get("category")) ?? "all",
      );
      setQ(params.get("q") ?? "");
      const fragment = location.hash.slice(1);
      setTarget(fragment);
      setSubject(subjects.find((name) => name === params.get("subject")) ?? "");
      const old =
        fragment.startsWith("update-") &&
        !events.some((e) => e.id.endsWith("#" + fragment));
      setArchive(params.get("archive") === "1" || old);
      setWatching(
        params.get("watch") === "1" && !fragment.startsWith("update-"),
      );
      setLimit(40);
      editing.current = false;
      setReady(true);
    }
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [events, subjects]);
  function change(
    key: string,
    query: string,
    typing = false,
    only = watching,
    past = archive,
  ) {
    setWatching(only);
    setArchive(past);
    setLimit(40);
    setCategory(key);
    setQ(query);
    const url = new URL(location.href);
    if (url.hash.startsWith("#update-")) {
      url.hash = "";
      setTarget("");
    }
    if (only) url.searchParams.set("watch", "1");
    else url.searchParams.delete("watch");
    if (past) url.searchParams.set("archive", "1");
    else url.searchParams.delete("archive");
    if (key === "all") url.searchParams.delete("category");
    else url.searchParams.set("category", key);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    if (url.href !== location.href) {
      if (typing && editing.current)
        history.replaceState(history.state, "", url);
      else history.pushState(history.state, "", url);
    }
    editing.current = typing;
  }
  const term = q.trim().toLowerCase();
  const rows = archive ? (saved ?? []) : events;
  const found = rows.filter(
    (e) =>
      (!watching || follows(e, watch.prefs.subjects)) &&
      (category === "all" || category === e.category) &&
      [
        e.title,
        e.detail,
        e.action,
        e.category,
        e.subject,
        e.related?.label,
        e.mergeUrl?.split("/").at(-1),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
  const fragment = (e: PulseEvent) =>
    e.id.split("#")[1] + (archive ? "-" + Date.parse(e.at) : "");
  useEffect(() => {
    if (!archive || !saved || !target.startsWith("update-")) return;
    const hash = target;
    const idx = found.findIndex(
      (e) => fragment(e) === hash || e.id.endsWith("#" + hash),
    );
    if (idx < 0) return;
    if (idx >= limit) {
      setLimit(idx + 1);
      return;
    }
    document.getElementById(fragment(found[idx]))?.scrollIntoView();
  }, [archive, saved, limit, target]);
  return (
    <div className={s.stream} aria-busy={!ready}>
      <div className={s.tools}>
        <div className={s.filters} role="group" aria-label="Update categories">
          {categories.map((k) => (
            <button
              key={k}
              disabled={!ready}
              aria-pressed={category === k}
              onClick={() => change(k, q)}
            >
              {labels[k]}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Search updates"
          placeholder="Search updates"
          disabled={!ready}
          value={q}
          onBlur={() => (editing.current = false)}
          onChange={(e) => change(category, e.target.value, true)}
        />
      </div>
      <div className={s.watchbar}>
        <button
          disabled={!ready}
          aria-label="Watchlist"
          aria-description={watch.count + " unread current updates"}
          aria-pressed={watching}
          onClick={() => change(category, q, false, !watching)}
        >
          Watchlist {watch.count > 0 && <b>{watch.count} unread</b>}
        </button>
        <button
          disabled={!ready}
          aria-pressed={archive}
          onClick={() => change(category, q, false, watching, !archive)}
        >
          Archive
        </button>
        {watch.session && <small>Session only</small>}
      </div>
      <form
        className={s.follow}
        onSubmit={(event) => {
          event.preventDefault();
          const match = subjects.find(
            (name) => name.toLowerCase() === subject.trim().toLowerCase(),
          );
          if (!match) {
            watch.setNotice("Choose a listed project or SIMD.");
            return;
          }
          if (watch.prefs.subjects.includes(match)) {
            watch.setNotice("Already following " + match);
            return;
          }
          watch.toggle(match);
          const url = new URL(location.href);
          if (url.searchParams.has("subject")) {
            url.searchParams.delete("subject");
            history.replaceState(history.state, "", url);
          }
          setSubject("");
        }}
      >
        <input
          disabled={!ready}
          list="pulse-subjects"
          aria-label="Watch a project or SIMD"
          placeholder="Watch a project or SIMD"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
        <datalist id="pulse-subjects">
          {subjects.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <button disabled={!ready} type="submit" aria-label="Add to watchlist">
          + Watch
        </button>
      </form>
      {watch.prefs.subjects.length > 0 && (
        <div className={s.chips}>
          {watch.prefs.subjects.map((name) => (
            <button
              key={name}
              aria-label={"Unfollow " + name}
              onClick={() => watch.toggle(name)}
            >
              {name} ×
            </button>
          ))}
          {watching && !archive && watch.count > 0 && (
            <button onClick={watch.mark}>Mark all read</button>
          )}
        </div>
      )}
      <div role="status" className={s.notice}>
        {watch.notice}
      </div>
      {archive && (
        <p className={s.archive}>
          Saved revisions ·{" "}
          {failed
            ? "Archive unavailable. Return to the current feed or retry."
            : saved
              ? "Each source link opens the reviewed snapshot."
              : "Loading archive…"}
        </p>
      )}
      <div className={s.count}>
        <span role="status">
          {found.length} of {rows.length} updates · UTC
        </span>
        {(watching || category !== "all" || q) && (
          <button onClick={() => change("all", "", false, false)}>
            Clear filters
          </button>
        )}
      </div>
      {!found.length && (!archive || saved) && (
        <h3>
          {watching && !watch.prefs.subjects.length
            ? "Follow a project or SIMD to start your watchlist"
            : "No matching updates"}
        </h3>
      )}
      {(archive ? found.slice(0, limit) : found).map((e, i) => (
        <div key={revision(e)}>
          {(i === 0 || found[i - 1].at.slice(0, 10) !== e.at.slice(0, 10)) && (
            <h3 className={s.day}>{dateLabel.format(new Date(e.at))}</h3>
          )}
          <article
            data-target={
              archive && (target === fragment(e) || e.id.endsWith("#" + target))
            }
            id={fragment(e)}
            className={s.item}
            data-kind={e.category}
          >
            <div className={s.stamp}>
              <a
                className={s.timestamp}
                href={
                  (archive ? "/pulse/?archive=1" : "/pulse/") +
                  "#" +
                  fragment(e)
                }
                aria-label={"Permalink for " + e.title}
              >
                <time dateTime={e.at}>{e.at.slice(11, 16)}</time>
              </a>
              <span>{labels[e.category]}</span>
            </div>
            <div>
              <h4>{e.title}</h4>
              {!archive &&
                follows(e, watch.prefs.subjects) &&
                !watch.prefs.read.includes(revision(e)) && (
                  <span className={s.unread}>Unread</span>
                )}
              {e.downstream
                .filter((repo) => watch.prefs.subjects.includes(repo))
                .map((repo) =>
                  e.category === "interop" ? (
                    <p className={s.impact} key={repo}>
                      <a
                        href={
                          "/interop/?repo=" +
                          encodeURIComponent(repo) +
                          "#retest-plan"
                        }
                      >
                        {repo}
                      </a>{" "}
                      · Lockfile match, active import unconfirmed
                    </p>
                  ) : (
                    <p key={repo} className={s.impact}>
                      <a
                        href={
                          "/sync/?project=" +
                          encodeURIComponent(repo) +
                          "#infrastructure"
                        }
                      >
                        Upstream of {repo}
                      </a>{" "}
                      · Declared dependency, version unconfirmed
                    </p>
                  ),
                )}
              <p>{e.detail}</p>
              <div className={s.actions}>
                {e.mergeUrl ? (
                  <a href={e.mergeUrl}>View commit ↗</a>
                ) : (
                  <a href={e.href}>{e.action} →</a>
                )}
                {e.related && <a href={e.related.href}>{e.related.label}</a>}
                {!watch.prefs.subjects.includes(e.subject) && (
                  <button
                    disabled={!ready}
                    aria-label={"Follow " + e.subject}
                    onClick={() => watch.toggle(e.subject)}
                  >
                    + Follow
                  </button>
                )}
              </div>
            </div>
          </article>
        </div>
      ))}
      {archive && found.length > limit && (
        <button onClick={() => setLimit(limit + 40)}>
          Show older revisions
        </button>
      )}
    </div>
  );
}
