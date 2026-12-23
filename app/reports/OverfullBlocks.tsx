"use client";
import { useState } from "react";
import data from "../../replay/inclusion.json";
import { source } from "../../lib/site";
import styles from "../Fees.module.css";
import TableScroll from "../TableScroll";
import { Choice, kinds } from "./feeParts";

type Demand = keyof typeof data.results;
type Share = keyof (typeof data.results)[Demand];
const pct = (n: number) => `${Math.round(n)}%`;
const main = data.results["2"]["10"];
const everyone = data.results["2"]["100"];
const big = data.variants["100M block"]["100"];
const bigger = data.variants["100M block with 10 MiB of data"]["100"];
const range = data.ranges_at_2x["10"].new_rule.map(Math.abs);
const timing = [
  "5 ms steps" as const,
  "budget released over the whole slot" as const,
  "all waiting at the start" as const,
].map((v) => {
  const [before, after] = data.variants[v]["10"].new_rule;
  return before - after;
});

export default function OverfullBlocks() {
  const [demand, setDemand] = useState<Demand>("2");
  const [share, setShare] = useState<Share>("10");
  const {
    new_rule: same,
    less_compute: less,
    less_compute_today: lessToday,
  } = data.results[demand][share];
  return (
    <div className={styles.overfull}>
      <h3 id="overfull-blocks">Who gets into an overfull block?</h3>
      <p className="sim-sub">
        Suppose twice as much is waiting as fits, and 10% of accounts switch to
        ML-DSA-44 at the same fee. Under the Agave 5.0 rule, the share of their
        transactions that get in falls from {pct(main.new_rule.all[0])} to{" "}
        {pct(main.new_rule.all[1])}. The compute they ask for matters more:
        asking for only 10% more than they use would get{" "}
        {pct(main.less_compute.all[1])} in after switching, and{" "}
        {pct(main.less_compute_today.all[1])} with current signatures. Small
        program calls lose the most rank, but about as many still get in. They
        already pay about {Math.round(data.small_pay_times_median)} times the
        median per unit of cost.
      </p>
      <div className={styles.controls}>
        <Choice
          label="Transactions waiting"
          options={data.demands.map((d) => ({
            id: String(d) as Demand,
            name: `${d}x a full block`,
          }))}
          value={demand}
          pick={setDemand}
        />
        <Choice
          label="Accounts that switch"
          options={data.shares.map((s) => ({
            id: String(s) as Share,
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
                <td style={{ whiteSpace: "nowrap" }}>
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
      <p className="replay-footnote">
        <strong>Modeled:</strong> we mix real transactions from the{" "}
        {data.blocks} nearly full blocks until they need more compute than one
        50M block has. Then{" "}
        <a href={source + "/blob/main/replay/inclusion.py"}>
          a simplified copy of the 5.0 scheduler
        </a>{" "}
        fills the block in rank order. A chosen share of fee payers switches,
        and the figures follow only their transactions. “Less compute” means
        those accounts ask for 10% more than they use. Every column uses the 5.0
        rule.
      </p>
      <p className="replay-footnote">
        <strong>How sure is the drop?</strong> At 2x with 10% switching it is{" "}
        {(main.new_rule.all[0] - main.new_rule.all[1]).toFixed(1)} points.
        Redrawing the blocks moves it between {range[1]} and {range[0]}. Other
        assumptions about timing, such as every transaction waiting before the
        block starts, give a larger drop, from {Math.min(...timing).toFixed(1)}{" "}
        to {Math.max(...timing).toFixed(1)}.
      </p>
      <p className="replay-footnote">
        At 2x and 3x, asking for less compute gets more of these transactions in
        overall. At lower demand, or for small calls, it can get fewer in. The
        gain also shrinks as more accounts do it. When everyone switches and
        does it at 2x, {pct(everyone.less_compute.all[1])} get in, close to{" "}
        {pct(everyone.less_compute.all[0])} with current signatures and
        requests. In a 100M block the 5 MiB data limit fills first: if everyone
        switches, only {pct(big.new_rule[1])} get in, down from{" "}
        {pct(big.new_rule[0])}, and asking for less compute does not help. With
        a 10 MiB limit, {pct(bigger.new_rule[1])} would get in.
      </p>
      <p className="replay-footnote">
        Blocks show only the transactions that got in, so the ones left out may
        have paid less than these. The model covers one block, with transactions
        arriving evenly, so late ones can miss it at any fee. It leaves out
        later blocks, lock conflicts between threads, Jito bundles and tips.
        Many SOL transfers pay by tip, so that row is the least certain. If the
        block producer does not count size, as in the releases below that we
        could read, switching changes almost nothing here until the block runs
        short of data space.
      </p>
    </div>
  );
}
