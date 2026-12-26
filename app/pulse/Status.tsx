"use client";
import { useEffect, useState } from "react";
import s from "./pulse.module.css";
type Snapshot = {
  description: string;
  normal: boolean;
  checked: string;
  incidents: string[];
};
function parse(data: unknown): Snapshot {
  if (
    !data ||
    typeof data !== "object" ||
    !("status" in data) ||
    !data.status ||
    typeof data.status !== "object" ||
    !("indicator" in data.status) ||
    typeof data.status.indicator !== "string" ||
    !("description" in data.status) ||
    typeof data.status.description !== "string" ||
    !data.status.description.trim() ||
    !("incidents" in data) ||
    !Array.isArray(data.incidents)
  )
    throw Error("Invalid status");
  const incidents = data.incidents.map((i: unknown) => {
    if (
      !i ||
      typeof i !== "object" ||
      !("name" in i) ||
      typeof i.name !== "string"
    )
      throw Error("Invalid incident");
    return i.name;
  });
  return {
    description: data.status.description,
    normal: data.status.indicator === "none" && !incidents.length,
    checked: new Date().toISOString().slice(11, 19),
    incidents,
  };
}
export default function Status() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>();
  useEffect(() => {
    let controller: AbortController | undefined;
    async function check() {
      controller?.abort();
      controller = undefined;
      if (document.hidden) return;
      const request = new AbortController();
      controller = request;
      const timeout = setTimeout(() => request.abort(), 8000);
      try {
        const response = await fetch(
          "https://status.solana.com/api/v2/summary.json",
          {
            cache: "no-store",
            credentials: "omit",
            referrerPolicy: "no-referrer",
            signal: request.signal,
          },
        );
        if (!response.ok) throw Error("Unavailable");
        const result = parse(await response.json());
        if (controller === request) setSnapshot(result);
      } catch {
        if (controller === request) setSnapshot(null);
      } finally {
        clearTimeout(timeout);
      }
    }
    void check();
    const timer = setInterval(check, 120000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      const current = controller;
      controller = undefined;
      current?.abort();
    };
  }, []);
  return (
    <div className={s.status}>
      <a href="https://status.solana.com/">Solana Status ↗</a>
      <strong aria-live="polite" data-ok={snapshot?.normal}>
        {snapshot?.description ??
          (snapshot === null ? "Status unavailable" : "Checking network…")}
      </strong>
      {snapshot?.incidents.map((i, n) => (
        <p key={n}>{i}</p>
      ))}
      <small>
        {snapshot
          ? "Checked " + snapshot.checked + " UTC"
          : "Checks every 2 minutes while visible"}
      </small>
    </div>
  );
}
