"use client";
import { useEffect, useState, useRef } from "react";
import type { PulseEvent } from "../../lib/pulse";
import s from "./pulse.module.css";
const categories = ["all", "readiness", "validators", "protocol"] as const;
const labels = {
  all: "All",
  readiness: "Readiness",
  validators: "Validators",
  protocol: "Protocol",
};
const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export default function Timeline({ events }: { events: PulseEvent[] }) {
  const [category, setCategory] = useState("all");
  const [q, setQ] = useState("");
  const [ready, setReady] = useState(false);
  const editing = useRef(false);
  useEffect(() => {
    function read() {
      const params = new URLSearchParams(location.search);
      setCategory(
        categories.find((k) => k === params.get("category")) ?? "all",
      );
      setQ(params.get("q") ?? "");
      editing.current = false;
      setReady(true);
    }
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  function change(key: string, query: string, typing = false) {
    setCategory(key);
    setQ(query);
    const url = new URL(location.href);
    if (url.hash.startsWith("#update-")) url.hash = "";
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
  const found = events.filter(
    (e) =>
      (category === "all" || category === e.category) &&
      [e.title, e.detail, e.action, e.category]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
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
      <div className={s.count}>
        <span role="status">
          {found.length} of {events.length} updates · UTC
        </span>
        {(category !== "all" || q) && (
          <button onClick={() => change("all", "")}>Clear filters</button>
        )}
      </div>
      {!found.length && <h3>No matching updates</h3>}
      {found.map((e, i) => (
        <div key={e.id}>
          {(i === 0 || found[i - 1].at.slice(0, 10) !== e.at.slice(0, 10)) && (
            <h3 className={s.day}>{dateLabel.format(new Date(e.at))}</h3>
          )}
          <article
            id={e.id.split("#")[1]}
            className={s.item}
            data-kind={e.category}
          >
            <div className={s.stamp}>
              <a
                className={s.timestamp}
                href={"#" + e.id.split("#")[1]}
                aria-label={"Permalink for " + e.title}
              >
                <time dateTime={e.at}>{e.at.slice(11, 16)}</time>
              </a>
              <span>{labels[e.category]}</span>
            </div>
            <div>
              <h4>{e.title}</h4>
              <p>{e.detail}</p>
              <div className={s.actions}>
                <a href={e.href}>{e.action} →</a>
                {e.related && <a href={e.related.href}>{e.related.label}</a>}
              </div>
            </div>
          </article>
        </div>
      ))}
    </div>
  );
}
