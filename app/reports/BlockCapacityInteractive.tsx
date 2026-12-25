"use client";
import { useState, type PointerEvent } from "react";
import styles from "../BlockCapacity.module.css";
import TableScroll from "../TableScroll";
import { Choice } from "./feeParts";

export type CapacityScheme = "FN-DSA-512" | "ML-DSA-44" | "SLH-DSA-128s";
export type CapacityLeader = { id: string; label: string; bytes: number };
export type CapacitySchemeData = {
  kept: Record<string, number[]>;
  needP50: Record<string, number>;
};

const schemes: { name: CapacityScheme; color: string; dash?: string }[] = [
  { name: "FN-DSA-512", color: "var(--fn)", dash: "2 5" },
  { name: "ML-DSA-44", color: "var(--ml)" },
  { name: "SLH-DSA-128s", color: "var(--slh)", dash: "9 5" },
];
const mib = (bytes: number) => `${+(bytes / 2 ** 20).toFixed(1)} MiB`;
const pct = (n: number) => `${Math.round(n)}%`;
const box = { width: 860, height: 320, left: 88, right: 36, top: 18, foot: 44 };

function Key({ color, dash }: { color: string; dash?: string }) {
  return (
    <svg className={styles.key} viewBox="0 0 24 4" aria-hidden="true">
      <path d="M0 2h24" stroke={color} strokeWidth="2" strokeDasharray={dash} />
    </svg>
  );
}

export default function BlockCapacityInteractive({
  limits,
  leaders,
  data,
}: {
  limits: number[];
  leaders: CapacityLeader[];
  data: Record<CapacityScheme, CapacitySchemeData>;
}) {
  const [leader, setLeader] = useState(leaders[0].id);
  const [at, setAt] = useState<number | null>(null);
  const last = limits.length - 1;
  const x = (i: number) =>
    box.left + (i * (box.width - box.left - box.right)) / last;
  const y = (v: number) =>
    box.top + (1 - v / 100) * (box.height - box.top - box.foot);
  const leaderLabel = leaders.find((l) => l.id === leader)!.label;

  function point(event: PointerEvent<SVGSVGElement>) {
    const area = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - area.left) / area.width) * box.width;
    const step = (box.width - box.left - box.right) / last;
    setAt(Math.min(last, Math.max(0, Math.round((px - box.left) / step))));
  }

  return (
    <>
      <Choice
        label="Block data limit"
        style={{ margin: "10px 0 14px" }}
        options={leaders.map((l) => ({
          id: l.id,
          name: `${l.label}: ${mib(l.bytes)}`,
        }))}
        value={leader}
        pick={setLeader}
      />
      <ul className={styles.legend}>
        {schemes.map(({ name, color, dash }) => (
          <li key={name}>
            <Key color={color} dash={dash} />
            {name}
          </li>
        ))}
      </ul>
      <div className={styles.plot}>
        <svg
          viewBox={`0 0 ${box.width} ${box.height}`}
          role="img"
          aria-label={`Throughput kept with the ${leaderLabel} block data limit, by compute limit. The table below lists every value.`}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={(e) => e.pointerType !== "touch" && setAt(null)}
        >
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line
                className={styles.grid}
                x1={box.left}
                x2={box.width - box.right}
                y1={y(v)}
                y2={y(v)}
              />
              <text x={box.left - 10} y={y(v) + 4} textAnchor="end">
                {v}%
              </text>
            </g>
          ))}
          {limits.map((limit, i) => (
            <text key={limit} x={x(i)} y={box.height - 12} textAnchor="middle">
              {limit}M
            </text>
          ))}
          {at !== null && (
            <line
              className={styles.cross}
              x1={x(at)}
              x2={x(at)}
              y1={box.top}
              y2={y(0)}
            />
          )}
          {schemes.map(({ name, color, dash }) => {
            const kept = data[name].kept[leader];
            return (
              <g key={name}>
                <polyline
                  points={kept.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
                  fill="none"
                  stroke={color}
                  strokeWidth="2"
                  strokeDasharray={dash}
                  strokeLinejoin="round"
                />
                {kept.map((v, i) => (
                  <circle
                    key={i}
                    cx={x(i)}
                    cy={y(v)}
                    r={i === at ? 5.5 : 4}
                    fill={color}
                    stroke="var(--panel)"
                    strokeWidth="2"
                  />
                ))}
              </g>
            );
          })}
        </svg>
        {at !== null && (
          <div
            className={styles.tip}
            style={
              at > last / 2
                ? { right: `${100 - (x(at) / box.width) * 100 + 2}%` }
                : { left: `${(x(at) / box.width) * 100 + 2}%` }
            }
          >
            {limits[at]}M compute units
            {schemes.map(({ name, color, dash }) => (
              <div key={name}>
                <Key color={color} dash={dash} />
                <strong>{pct(data[name].kept[leader][at])}</strong>
                {name}
              </div>
            ))}
          </div>
        )}
      </div>
      <TableScroll>
        <table
          className="replay-table bench-table"
          aria-label="Throughput kept and block data needed by compute limit"
        >
          <thead>
            <tr>
              <th>Every signer on</th>
              {limits.map((limit) => (
                <th className="num" key={limit}>
                  {limit}M{limit === 50 ? " (today)" : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {schemes.map(({ name }) => (
              <tr key={name}>
                <td className="one-line">
                  <strong>{name}</strong>
                  <span className={styles.need}>Typical data needed</span>
                </td>
                {limits.map((limit, i) => (
                  <td className="num" key={limit}>
                    {pct(data[name].kept[leader][i])}
                    <span className={styles.need}>
                      {data[name].needP50[String(limit)]} MiB
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </>
  );
}
