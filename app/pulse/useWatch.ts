import { useEffect, useState } from "react";
import type { PulseEvent } from "../../lib/pulse";
import { revision } from "../../lib/pulseHistory";
import { key, load, empty, follows, unread, type Preferences } from "./watch";

export function useWatch(events: PulseEvent[]) {
  const [prefs, setPrefs] = useState(empty);
  const [session, setSession] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    function restore() {
      try {
        setPrefs(load());
      } catch {
        setSession(true);
      }
    }
    restore();
    function storage(e: StorageEvent) {
      if (!e.key || e.key === key) {
        restore();
        setNotice("");
      }
    }
    window.addEventListener("storage", storage);
    return () => window.removeEventListener("storage", storage);
  }, []);
  function save(next: Preferences, message: string) {
    setPrefs(next);
    setNotice(message);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSession(false);
    } catch {
      setSession(true);
    }
  }
  function toggle(subject: string) {
    const remove = prefs.subjects.includes(subject);
    const subjects = remove
      ? prefs.subjects.filter((s) => s !== subject)
      : [...prefs.subjects, subject];
    save(
      {
        subjects,
        read: prefs.read.filter((id) =>
          events.some((e) => revision(e) === id && follows(e, subjects)),
        ),
      },
      remove ? "Unfollowed " + subject : "Following " + subject,
    );
  }
  function mark() {
    save(
      {
        ...prefs,
        read: events.filter((e) => follows(e, prefs.subjects)).map(revision),
      },
      "All watchlist updates marked read",
    );
  }
  return {
    prefs,
    session,
    notice,
    setNotice,
    toggle,
    mark,
    count: unread(events, prefs),
  };
}
