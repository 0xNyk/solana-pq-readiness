"use client";
import { useState, type CSSProperties } from "react";
import styles from "../Fees.module.css";
import TableScroll from "../TableScroll";
import { Choice, kinds, type Kind } from "./feeParts";

export type FeeScheme = "FN-DSA-512" | "ML-DSA-44" | "SLH-DSA-128s";
type Limit = "50" | "100";

export type FeeSchemeData = {
  "50": Record<Kind, { times: number[]; extra: number[] }>;
  "100": Record<Kind, { times: number[]; extra: number[] }>;
  rank_drop: Record<Kind, number[]>;
};

const colors: Record<FeeScheme, string> = {
  "FN-DSA-512": "#338ced",
  "ML-DSA-44": "#e76624",
  "SLH-DSA-128s": "#00a888",
};
const fmt = (n: number) => n.toLocaleString("en-US");
const times = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)}x`;
const pct = (n: number) => `${Math.round(n)}%`;
const ticks = [1, 2, 4, 8, 16];
const top = 32;
const at = (n: number) => `${(100 * Math.log2(n)) / Math.log2(top)}%`;

export function FeesInteractive({
  schemes,
  sharePct,
}: {
  schemes: Record<FeeScheme, FeeSchemeData>;
  sharePct: Record<Kind, number>;
}) {
  const schemeNames = Object.keys(schemes) as FeeScheme[];
  const [scheme, setScheme] = useState<FeeScheme>("ML-DSA-44");
  const [limit, setLimit] = useState<Limit>("50");
  const shown = schemes[scheme];
  const rows = shown[limit];

  return (
    <div style={{ "--scheme": colors[scheme] } as CSSProperties}>
      <div className={styles.controls}>
        <Choice
          label="Signature scheme"
          options={schemeNames.map((id) => ({ id, name: id }))}
          value={scheme}
          pick={setScheme}
        />
        <Choice
          label="Block compute limit"
          options={[
            { id: "50" as Limit, name: "50M block (today)" },
            { id: "100" as Limit, name: "100M block (proposed)" },
          ]}
          value={limit}
          pick={setLimit}
        />
      </div>
      <div className={styles.plot} aria-hidden="true">
        {kinds.map(({ id, name }) => {
          const [typical, , high] = rows[id].times;
          return (
            <div className={styles.row} key={id}>
              <span>{name}</span>
              <div className={styles.track}>
                {ticks.map((t) => (
                  <i key={t} style={{ left: at(t) }} />
                ))}
                <b
                  style={{
                    left: at(typical),
                    right: `calc(100% - ${at(high)})`,
                  }}
                />
                <em style={{ left: at(typical) }} />
                <s style={{ left: at(high) }} />
              </div>
            </div>
          );
        })}
        <div className={styles.row}>
          <span />
          <div className={styles.axis}>
            {ticks.map((t) => (
              <span key={t} style={{ left: at(t) }}>
                {t}x
              </span>
            ))}
          </div>
        </div>
        <p className={styles.legend}>
          <em /> Typical <s /> One in ten needs this much or more
        </p>
      </div>
      <TableScroll>
        <table
          className="replay-table bench-table"
          aria-label="Payment needed for the same rank by transaction type"
        >
          <thead>
            <tr>
              <th>Transaction</th>
              <th className="num">Share</th>
              <th className="num">Typical</th>
              <th className="num">One in ten</th>
              <th className="num">Typical extra</th>
              <th className="num">Rank lost at 50M</th>
            </tr>
          </thead>
          <tbody>
            {kinds.map(({ id, name }) => (
              <tr key={id}>
                <td className="one-line">
                  <strong>{name}</strong>
                </td>
                <td className="num">{Math.round(sharePct[id])}%</td>
                <td className="num">{times(rows[id].times[0])}</td>
                <td className="num">{times(rows[id].times[2])} or more</td>
                <td className="num">{fmt(rows[id].extra[0])} lamports</td>
                <td className="num">
                  {Math.round(shown.rank_drop[id][0])} points
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </div>
  );
}

export type OverfullCell = {
  new_rule: Record<Kind, number[]>;
  less_compute: Record<Kind, number[]>;
  less_compute_today: Record<Kind, number[]>;
};

export function OverfullInteractive({
  demands,
  shares,
  results,
}: {
  demands: number[];
  shares: number[];
  results: Record<string, Record<string, OverfullCell>>;
}) {
  const [demand, setDemand] = useState("2");
  const [share, setShare] = useState("10");
  const {
    new_rule: same,
    less_compute: less,
    less_compute_today: lessToday,
  } = results[demand][share];

  return (
    <>
      <div className={styles.controls}>
        <Choice
          label="Transactions waiting"
          options={demands.map((d) => ({
            id: String(d),
            name: `${d}x a full block`,
          }))}
          value={demand}
          pick={setDemand}
        />
        <Choice
          label="Accounts that switch"
          options={shares.map((s) => ({
            id: String(s),
            name: s === 100 ? "Everyone switches" : `${s}% switch`,
          }))}
          value={share}
          pick={setShare}
        />
      </div>
      <p className={styles.legend}>
        <span>
          <s /> Current signatures
        </span>
        <span>
          <s className={styles.less} /> Current, less compute
        </span>
        <span>
          <em /> ML-DSA-44
        </span>
        <span>
          <em className={styles.less} /> ML-DSA-44, less compute
        </span>
      </p>
      <div className={styles.plot} aria-hidden="true">
        {kinds.map(({ id, name }) => {
          const [before, after] = same[id];
          const best = less[id][1];
          const bestToday = lessToday[id][1];
          const all = [before, after, best, bestToday];
          return (
            <div className={styles.row} key={id}>
              <span>{name}</span>
              <div className={styles.track}>
                {[0, 25, 50, 75, 100].map((t) => (
                  <i key={t} style={{ left: `${t}%` }} />
                ))}
                <b
                  style={{
                    left: `${Math.min(...all)}%`,
                    right: `${100 - Math.max(...all)}%`,
                  }}
                />
                <s className={styles.less} style={{ left: `${bestToday}%` }} />
                <em className={styles.less} style={{ left: `${best}%` }} />
                <s style={{ left: `${before}%` }} />
                <em style={{ left: `${after}%` }} />
              </div>
            </div>
          );
        })}
        <div className={styles.row}>
          <span />
          <div className={styles.axis}>
            {[0, 25, 50, 75, 100].map((t) => (
              <span key={t} style={{ left: `${t}%` }}>
                {t}%
              </span>
            ))}
          </div>
        </div>
      </div>
      <TableScroll>
        <table
          className="replay-table bench-table"
          aria-label="Share of switched transactions that get into the block"
        >
          <thead>
            <tr>
              <th>Transaction</th>
              <th className="num">Current signatures</th>
              <th className="num">Current, less compute</th>
              <th className="num">ML-DSA-44</th>
              <th className="num">ML-DSA-44, less compute</th>
            </tr>
          </thead>
          <tbody>
            {kinds.map(({ id, name }) => (
              <tr key={id}>
                <td className="one-line">
                  <strong>{name}</strong>
                </td>
                <td className="num">{pct(same[id][0])}</td>
                <td className="num">{pct(lessToday[id][1])}</td>
                <td className="num">{pct(same[id][1])}</td>
                <td className="num">{pct(less[id][1])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </>
  );
}
