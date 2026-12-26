"use client";
import { useEffect, useState } from "react";
import { load, key, unread } from "./watch";
import s from "./pulse.module.css";

// Only fetch the public feed on the index when this browser has a watchlist.
export default function Badge() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let request: AbortController | undefined;
    async function check() {
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const prefs = load();
        if (!prefs.subjects.length) {
          setCount(0);
          return;
        }
        const response = await fetch("/pulse.json", { signal: current.signal });
        if (!response.ok) throw Error();
        const feed = await response.json();
        if (!current.signal.aborted) setCount(unread(feed.events, prefs));
      } catch {
        if (!current.signal.aborted) setCount(0);
      }
    }
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === key) void check();
    };
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) void check();
    };
    void check();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onShow);
    return () => {
      request?.abort();
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);
  return count ? (
    <a className={s.badge} href="/pulse/?watch=1">
      {count} unread on your watchlist →
    </a>
  ) : null;
}
