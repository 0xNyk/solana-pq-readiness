"use client";
import { resolutionHref } from "../../lib/retest";
import { useEffect, useMemo, useRef, useState } from "react";
import { releaseOf } from "../../lib/blockerLinks";
import type { Edge } from "../../lib/graph";
import { reportPath, guideLink } from "../../lib/site";
import s from "./blocker.module.css";

export type Point = {
  label: string;
  level: number;
  parent: number;
  x: number;
  y: number;
  z: number;
  release: string;
  edge?: Edge;
};
function layout(edges: Edge[]) {
  const groups = new Map<string, Edge[]>();
  for (const e of edges) {
    const k = releaseOf(e);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(e);
  }
  const points: Point[] = [
    {
      x: 0,
      y: 0,
      z: 0,
      level: 0,
      parent: 0,
      label: edges[0].family,
      release: "",
    },
  ];
  const step = (2 * Math.PI) / (edges.length + groups.size);
  let cursor = 0;
  for (const [release, group] of groups) {
    const angle = step * (cursor + (group.length - 1) / 2) + Math.PI / 2;
    const parent = points.length;
    points.push({
      x: 88 * Math.cos(angle),
      y: 88 * Math.sin(angle),
      z: 23 * Math.cos(angle * 3),
      level: 1,
      parent: 0,
      label: release,
      release,
    });
    group.forEach((edge) => {
      const a = step * cursor++ + Math.PI / 2;
      points.push({
        x: 157 * Math.cos(a),
        y: 157 * Math.sin(a),
        z: 32 * Math.sin(a * 4),
        level: 2,
        parent,
        edge,
        label: edge.repo,
        release,
      });
    });
    cursor++;
  }
  return points;
}

export default function BlockerMap({
  edges,
  release,
  downstream,
  choose,
}: {
  edges: Edge[];
  release: string;
  downstream: string;
  choose: (key: string, repo?: string) => void;
}) {
  const points = useMemo(() => layout(edges), [edges]);
  const [mode, setMode] = useState<"loading" | "flat" | "ready">("loading");
  const [hover, setHover] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ReturnType<typeof import("./blockerScene").mount> | null>(
    null,
  );
  const drag = useRef<[number, number] | null>(null);
  const current =
    points.find((p) => p.label === downstream && p.release === release) ??
    points.find((p) => p.release === release) ??
    points[0];
  useEffect(() => {
    let disposed = false;
    let flat = false;
    const el = canvas.current!;
    const buttons = Array.from(
      el.parentElement!.querySelectorAll<HTMLElement>("[data-level]"),
    );
    function positionFlat() {
      const unit = Math.min(el.clientWidth, el.clientHeight) / 382;
      buttons.forEach((b, i) => {
        b.style.left = el.clientWidth / 2 + points[i].x * unit + "px";
        b.style.top = el.clientHeight / 2 - points[i].y * unit + "px";
      });
    }
    const observer = new ResizeObserver(positionFlat);
    function fallback() {
      flat = true;
      view.current?.dispose();
      view.current = null;
      observer.observe(el);
      positionFlat();
      setMode("flat");
    }
    el.addEventListener("webglcontextlost", fallback);
    if (!el.getContext("webgl2", { alpha: true, antialias: true })) fallback();
    else
      import("./blockerScene")
        .then(({ mount }) => {
          if (disposed || flat) return;
          view.current = mount(el, points, buttons);
          setMode("ready");
        })
        .catch(() => {
          if (!disposed) fallback();
        });
    return () => {
      observer.disconnect();
      disposed = true;
      el.removeEventListener("webglcontextlost", fallback);
      view.current?.dispose();
      view.current = null;
    };
  }, [points]);
  return (
    <div role="group" aria-label="V2 blocker map" className={s.map}>
      <div className={s.space} data-mode={mode}>
        <canvas
          ref={canvas}
          aria-hidden="true"
          onPointerDown={(e) => {
            if (!view.current) return;
            drag.current = [e.clientX, e.clientY];
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const [x, y] = drag.current;
            view.current?.rotate(
              (e.clientX - x) * 0.008,
              (e.clientY - y) * 0.008,
            );
            drag.current = [e.clientX, e.clientY];
          }}
          onLostPointerCapture={() => (drag.current = null)}
        />
        {mode !== "ready" && (
          <svg aria-hidden="true" viewBox="-191 -191 382 382">
            {points.slice(1).map((p) => (
              <line
                key={p.label}
                x1={points[p.parent].x}
                y1={-points[p.parent].y}
                x2={p.x}
                y2={-p.y}
                stroke="#657a9a"
              />
            ))}
          </svg>
        )}
        <span aria-hidden="true" className={s.caption}>
          {hover || current.label}
        </span>
        {points.map((p) => (
          <button
            type="button"
            key={p.label}
            data-level={p.level}
            aria-label={
              ["Family", "Release", "Project"][p.level] + " " + p.label
            }
            aria-current={p === current}
            data-current={p === current}
            data-linked={!!release && p.release === release}
            onMouseEnter={() => setHover(p.label)}
            onMouseLeave={() => setHover("")}
            onFocus={() => setHover(p.label)}
            onBlur={() => setHover("")}
            onClick={() => {
              choose(p.release, p.edge?.repo);
            }}
          />
        ))}
      </div>
      <div className={s.side}>
        <small>
          {mode === "ready"
            ? "3D blocker graph"
            : mode === "flat"
              ? "2D view · WebGL unavailable"
              : "Loading 3D view…"}
        </small>
        <h3>{edges[0].family}</h3>
        <div className={s.legend}>
          <span>SDK family</span>
          <span>{points.length - edges.length - 1} releases</span>
          <span>{edges.length} projects</span>
        </div>
        <p>
          Select a release to filter the retest queue. Select a project to show
          its report and CI links below.
        </p>
        {mode === "ready" && (
          <div className={s.controls}>
            <button
              onClick={() => view.current?.rotate(0.36, 0)}
              aria-label="Rotate left"
            >
              ↶
            </button>
            <button
              onClick={() => view.current?.rotate(-0.36, 0)}
              aria-label="Rotate right"
            >
              ↷
            </button>
            <button onClick={() => view.current?.reset()}>Reset view</button>
            <small>Drag to rotate</small>
          </div>
        )}
        <div className={s.card} aria-live="polite">
          <small>
            {
              ["SDK family", "Tested release", "Downstream project"][
                current.level
              ]
            }
          </small>
          <b>{current.label}</b>
          {current.edge ? (
            <>
              <small>
                {current.release} · {current.edge.passed}/
                {current.edge.fixtures} V2 fixtures
              </small>
              <a href={reportPath(current.label)}>View report →</a> ·{" "}
              <a href={resolutionHref(current.label)}>Retest plan</a> ·{" "}
              <a href={guideLink(current.label, "ci-check")}>Generate CI</a>
            </>
          ) : (
            <small>
              {
                edges.filter(
                  (e) => !current.release || releaseOf(e) === current.release,
                ).length
              }{" "}
              downstream · Dependency test only
            </small>
          )}
        </div>
      </div>
    </div>
  );
}
