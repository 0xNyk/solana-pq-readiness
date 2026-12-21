"use client";
import { memo, useEffect, useState } from "react";
import { checks, type Repository, type Summary } from "../lib/audit";
import { Badge, Evidence } from "./Evidence";
import { reportPath } from "../lib/site";
import { logos } from "../lib/logos";

const grades: Record<string, [string, string]> = {
  READY: ["Ready", "mint"],
  PARTIAL: ["Partial", "gold"],
  "AT RISK": ["At risk", "orange"],
  BROKEN: ["Broken", "red"],
};
function Details({ row }: { row: Summary }) {
  const [repo, setRepo] = useState<Repository>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/evidence/" + row.head_sha + ".json", {
        signal: controller.signal,
      });
      if (!response.ok) throw Error();
      const data: Repository = await response.json();
      if (data.repo !== row.repo || data.head_sha !== row.head_sha)
        throw Error();
      setRepo(data);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [row]);
  if (!repo)
    return (
      <div role="status" className="details">
        {error
          ? "Evidence unavailable. Reopen this row to retry."
          : "Loading evidence…"}
      </div>
    );
  return <Evidence repo={repo} />;
}
export default memo(function RepositoryRow({ row }: { row: Summary }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [grade, color] = grades[row.grade];
  const logo = logos[row.repo];
  return (
    <>
      <div className="repo-line">
        <button
          className="grid row"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="identity">
            <span className="logo" aria-hidden="true">
              {logo && !failed ? (
                <img
                  src={"/logos/" + logo + ".png"}
                  alt=""
                  width="30"
                  height="30"
                  loading="lazy"
                  decoding="async"
                  onError={() => setFailed(true)}
                />
              ) : (
                row.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((s) => s[0])
                  .join("")
                  .toUpperCase()
              )}
            </span>
            <span>
              {row.name}
              <small>{row.repo}</small>
            </span>
          </span>
          {checks.map(({ key, label }, i) => (
            <Badge key={key} status={row.statuses[i]} label={label} />
          ))}
          <span
            style={{ "--c": "var(--" + color + ")" } as React.CSSProperties}
          >
            <span className="score">
              <em>
                {row.score}
                <span>/100</span>
              </em>
              {grade}
            </span>
            <span className="bar track">
              <i style={{ width: row.score + "%" }} />
            </span>
          </span>
          <span aria-hidden="true" className="chev" />
        </button>
        <a
          className="report-link"
          href={reportPath(row.repo)}
          aria-label={"Audit report for " + row.name}
          title={"Open " + row.name + " audit report"}
        >
          ↗
        </a>
      </div>
      {open && <Details row={row} />}
    </>
  );
});
