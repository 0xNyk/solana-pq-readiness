"use client";
import { useState } from "react";
import type { Registry } from "../../lib/infrastructure";
import { reportPath } from "../../lib/site";
import s from "./flow.module.css";

type Node = Registry["nodes"][number];
type Link = { repo: string; upstream: string; label: string };

function Glyph({ name }: { name: string }) {
  const seed = Array.from(name).reduce(
    (n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619),
    2166136261,
  );
  return (
    <svg viewBox="0 0 25 25" width="25" height="25" aria-hidden="true">
      {Array.from({ length: 25 }, (_, i) => {
        const x = i % 5,
          y = Math.floor(i / 5);
        const on = seed & (1 << (y * 3 + Math.min(x, 4 - x)));
        return (
          <rect
            key={i}
            x={x * 5 + 0.5}
            y={y * 5 + 0.5}
            width="4"
            height="4"
            rx="1"
            opacity={on ? 1 : 0.17}
            fill="currentColor"
          />
        );
      })}
    </svg>
  );
}

function Branch({
  links,
  side,
  choose,
  disabled,
}: {
  disabled: boolean;
  links: Link[];
  side: "left" | "right";
  choose: (repo: string) => void;
}) {
  const incoming = side === "left";
  const repos = [
    ...new Set(links.map((l) => (incoming ? l.upstream : l.repo))),
  ];
  const [start, setStart] = useState(0);
  const visible = repos.slice(start, start + 3);
  const [hover, setHover] = useState(-1);
  return (
    <div className={s.branch} data-side={side}>
      <div className={s.caption}>
        {incoming ? "Dependencies" : "Downstream"} <b>{repos.length}</b>
        {repos.length > 3 && (
          <button
            disabled={disabled}
            aria-label={
              "Show next " + (incoming ? "dependencies" : "downstream projects")
            }
            onClick={() => setStart(start + 3 >= repos.length ? 0 : start + 3)}
          >
            Next ↻
          </button>
        )}
      </div>
      <div className={s.stations}>
        {!repos.length && <small>No links recorded</small>}
        {visible.map((name, i) => {
          const [owner, repo] = name.split("/");
          return (
            <button
              disabled={disabled}
              key={name}
              title={name}
              aria-label={"Explore " + name}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(-1)}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(-1)}
              onClick={() => choose(name)}
            >
              <Glyph name={name} />
              <span>
                <b>{repo}</b>
                <small>{owner}</small>
              </span>
            </button>
          );
        })}
      </div>
      <svg
        className={s.wires}
        viewBox="0 0 160 240"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {visible.map((name, i) => {
          const y = 120 + 80 * (i - (visible.length - 1) / 2);
          const path = incoming
            ? `M0 ${y} C88 ${y} 72 120 160 120`
            : `M0 120 C88 120 72 ${y} 160 ${y}`;
          return (
            <g key={name} opacity={hover < 0 || hover === i ? 1 : 0.26}>
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                opacity=".09"
              />
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth={hover === i ? 2.5 : 1.35}
              />
              <path
                className={s.signal}
                d={path}
                pathLength="100"
                fill="none"
                stroke="#fff"
                strokeWidth="2.4"
                strokeDasharray="4 96"
                style={{ animationDelay: i * 120 + "ms" }}
              />
              <circle
                cx={incoming ? 3 : 157}
                cy={y}
                r="3"
                fill="currentColor"
              />
              <path
                d={`M151 ${(incoming ? 120 : y) - 4}l5 4-5 4`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Flow({
  selected,
  links,
  choose,
  disabled,
}: {
  disabled: boolean;
  selected: Node;
  links: Link[];
  choose: (repo: string) => void;
}) {
  const repo = selected.repo;
  return (
    <div className={s.flow} role="group" aria-label="Project dependency flow">
      <span className={s.flowLabel}>Dependency route</span>
      <Branch
        disabled={disabled}
        side="left"
        links={links.filter((l) => l.repo === repo)}
        choose={choose}
      />
      <div inert={disabled} className={s.hub}>
        <Glyph name={repo} />
        <div>
          <small>{repo.split("/")[0]}</small>
          <b>{repo.split("/")[1]}</b>
        </div>
        {selected.pq !== null ? (
          <a href={reportPath(repo)}>Open report · {selected.pq}/100 →</a>
        ) : (
          <a href={"https://github.com/" + repo}>View source ↗</a>
        )}
      </div>
      <Branch
        disabled={disabled}
        side="right"
        links={links.filter((l) => l.upstream === repo)}
        choose={choose}
      />
    </div>
  );
}
