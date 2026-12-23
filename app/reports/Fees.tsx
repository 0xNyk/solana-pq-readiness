"use client";
import { useState } from "react";
import clients from "../../data/clients.json";
import estimates from "../../replay/fee-estimates.json";
import model from "../../replay/fees.json";
import { source } from "../../lib/site";
import styles from "../Fees.module.css";
import TableScroll from "../TableScroll";

type Scheme = keyof typeof model.schemes;
type Limit = "50" | "100";
type Kind = keyof typeof model.kinds;
const schemes = Object.keys(model.schemes) as Scheme[];
const colors: Record<Scheme, string> = {
  "FN-DSA-512": "#338ced",
  "ML-DSA-44": "#e76624",
  "SLH-DSA-128s": "#00a888",
};
const fmt = (n: number) => n.toLocaleString("en-US");
const kinds: { id: Kind; name: string }[] = [
  { id: "all", name: "All transactions" },
  { id: "small", name: "Small program calls" },
  { id: "sol", name: "SOL transfers" },
  { id: "swap", name: "Swaps and trades" },
  { id: "token", name: "Token transfers and accounts" },
  { id: "other", name: "Everything else" },
];
const times = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)}x`;
const ml = model.schemes["ML-DSA-44"];
const gap = Math.max(
  ...estimates.pairs.map(
    ([small, large]) => 100 * Math.abs(large.medium / small.medium - 1),
  ),
);
const ticks = [1, 2, 4, 8, 16];
const top = 32;
const at = (n: number) => `${(100 * Math.log2(n)) / Math.log2(top)}%`;

const file = (repo: string, commit: string, path: string) =>
  `https://github.com/${repo}/blob/${commit}/${path}`;
const agave = "core/src/transaction_priority.rs#L61";
const pack = "src/disco/pack/fd_pack.c#L";
// The newest stable release of each client. The linked rule ranks by what the leader earns per cost unit.
const rules: {
  name: string;
  ids: number[];
  release: string;
  href: string;
  note: string;
  counts?: string;
}[] = [
  {
    name: "Jito, with BAM",
    ids: [6, 1],
    release: "4.5.1",
    href: file(
      "jito-foundation/jito-solana",
      "b88353afd8a41000e634e486c06f7c733fa4a266",
      agave,
    ),
    note: "With BAM, ordering happens outside the validator, in code that is not public",
  },
  {
    name: "Harmonic on Agave",
    ids: [10],
    release: "4.5.2",
    href: file(
      "harmonic/salsa",
      "76eab104b146e66a5683636e754c954338640fa2",
      "harmonic-scheduler/src/scheduler/storage.rs#L508",
    ),
    note: "This rule is the fallback. The external block builder is not public",
  },
  {
    name: "Harmonic on Firedancer",
    ids: [9],
    release: "26.11.5",
    href: file(
      "harmonic/samba",
      "8c49d3d0e6a383f83d70adaddf593c848e56ef43",
      pack + "234",
    ),
    note: "The external block builder is not public",
  },
  {
    name: "Firedancer",
    ids: [5],
    release: "26.11.5",
    href: file(
      "firedancer-io/firedancer",
      "7494543f23f9ec307441fddc3eb5d98a00fd1366",
      pack + "232",
    ),
    note: "",
  },
  {
    name: "FireBAM",
    ids: [12],
    release: "26.12.0",
    href: file(
      "jito-foundation/firebam",
      "8e7fdfdb36eda0687b3fe6410d70ef52d99425c0",
      pack + "245",
    ),
    note: "With BAM, ordering happens outside the validator, in code that is not public",
  },
  {
    name: "Agave",
    ids: [3],
    release: "4.5.2",
    href: file(
      "anza-xyz/agave",
      "cc3309b573fc46ea7e5beece3bcfb2b455cf3599",
      agave,
    ),
    note: "Size counts from 5.0, which is in beta",
  },
  {
    name: "Rakurai",
    ids: [8],
    release: "4.5.1",
    href: file(
      "rakurai-io/rakurai-validator",
      "89cdb02193c70c342968d8f61da398d9819d8052",
      agave,
    ),
    counts: "Unknown",
    note: "We read only the public Agave part. Its own scheduler is not public",
  },
];
const stake = (ids: number[]) =>
  clients.clients
    .filter((c) => ids.includes(c.id))
    .reduce((sum, c) => sum + c.stake_pct, 0);

function Choice<T extends string>({
  label,
  options,
  value,
  pick,
}: {
  label: string;
  options: { id: T; name: string }[];
  value: T;
  pick: (id: T) => void;
}) {
  return (
    <div className="sim-presets" role="group" aria-label={label}>
      {options.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          className={`sim-preset${id === value ? " is-active" : ""}`}
          aria-pressed={id === value}
          onClick={() => pick(id)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export default function Fees() {
  const [scheme, setScheme] = useState<Scheme>("ML-DSA-44");
  const [limit, setLimit] = useState<Limit>("50");
  const shown = model.schemes[scheme];
  const rows = shown[limit];
  return (
    <section
      id="post-quantum-fees"
      className={`replay-section bench-section ${styles.root}`}
      aria-labelledby="post-quantum-fees-heading"
      style={{ "--scheme": colors[scheme] } as React.CSSProperties}
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            {fmt(model.transactions)} mainnet transactions · {model.blocks}{" "}
            random blocks · {model.collected_at}
          </div>
          <h2 id="post-quantum-fees-heading">
            What will post-quantum transactions pay to keep their rank?
          </h2>
          <p className="sim-sub">
            <a href="https://github.com/anza-xyz/agave/pull/17561">
              Agave 5.0 will count size
            </a>{" "}
            when it ranks transactions. With ML-DSA-44 on every signer, the
            typical one would have to pay the block producer{" "}
            {ml["50"].all.times[0].toFixed(2)} times as much to keep its rank.
            Small program calls would need about{" "}
            {ml["50"].small.times[0].toFixed(1)} times as much, because the
            signature outweighs the compute they ask for. We found no other
            client whose public code counts size this way yet.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/blob/main/replay/fees.py"}
          target="_blank"
          rel="noreferrer"
        >
          Method and data
        </a>
      </div>
      <div className="replay-kpis">
        <div className="replay-kpi">
          <span className="replay-kpi-label">
            Typical payment for same rank
          </span>
          <strong className="replay-kpi-val">
            {ml["50"].all.times[0].toFixed(2)}x
          </strong>
          <small>
            Modeled with ML-DSA-44, about {fmt(ml["50"].all.extra[0])} lamports
            more. The user’s whole fee rises {ml["50"].all.user_fee_times[0]}x
          </small>
        </div>
        <div className="replay-kpi">
          <span className="replay-kpi-label">Small program calls</span>
          <strong className="replay-kpi-val">
            {ml["50"].small.times[0].toFixed(1)}x
          </strong>
          <small>
            Modeled. They ask for {fmt(model.small_limit)} compute units or
            fewer and make up {Math.round(model.kinds.small.share_pct)}% of
            transactions
          </small>
        </div>
        <div className="replay-kpi">
          <span className="replay-kpi-label">Could avoid paying more</span>
          <strong className="replay-kpi-val">
            {Math.round(ml.no_worse_with_tight_compute_pct)}%
          </strong>
          <small>
            Modeled, if they pay the same total but ask for only 10% more
            compute than they use. Today the typical one uses{" "}
            {Math.round(model.compute_used_pct)}% of its limit
          </small>
        </div>
        <div className="replay-kpi">
          <span className="replay-kpi-label">Rank lost at the same fee</span>
          <strong className="replay-kpi-val">
            {Math.round(ml.rank_drop.all[0])} points
          </strong>
          <small>
            Modeled for {model.full_blocks} nearly full blocks. If one typical
            transaction switches alone, another{" "}
            {Math.round(ml.rank_drop.all[0])}% of its block ranks ahead of it
          </small>
        </div>
      </div>
      <p className={styles.lead}>
        Payment to the block producer needed for the same rank, compared with
        today
      </p>
      <div className={styles.controls}>
        <Choice
          label="Signature scheme"
          options={schemes.map((id) => ({ id, name: id }))}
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
                <td style={{ whiteSpace: "nowrap" }}>
                  <strong>{name}</strong>
                </td>
                <td className="num">
                  {Math.round(model.kinds[id].share_pct)}%
                </td>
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
      <p className={styles.lead}>Does size count toward rank today?</p>
      <TableScroll>
        <table
          className="replay-table bench-table"
          aria-label="Whether each validator client ranks by size"
        >
          <thead>
            <tr>
              <th>Client</th>
              <th className="num">Stake</th>
              <th>Counts size</th>
              <th>Release read</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => (
              <tr key={rule.name}>
                <td style={{ whiteSpace: "nowrap" }}>
                  <strong>{rule.name}</strong>
                </td>
                <td className="num">{stake(rule.ids).toFixed(1)}%</td>
                <td>{rule.counts ?? "No"}</td>
                <td>
                  <a href={rule.href}>{rule.release}</a>
                </td>
                <td className={styles.note}>{rule.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="replay-footnote">
        <strong>Measured:</strong> the fee, compute limit and size of every
        non-vote transaction in the sampled blocks. <strong>Modeled:</strong>{" "}
        the same transactions with post-quantum signatures, ranked by{" "}
        <a
          href={file(
            "anza-xyz/agave",
            "d6d7e8d861529692915afa6b4d6fecbdd6cbeded",
            "core/src/transaction_priority.rs#L43-L74",
          )}
        >
          the rule in 5.0.0-beta.0
        </a>
        . It divides what the block producer earns, which is the priority fee
        and half the base fee, by the transaction’s cost. At 50M, each byte adds
        about 9.5 compute units to that cost, so switching a signer to ML-DSA-44
        adds about {fmt(35_000)}. The model keeps the fee and compute charge per
        signature the same, as{" "}
        <a href="https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0759-typed-transaction-signers.md">
          SIMD-0759
        </a>{" "}
        proposes.
      </p>
      <p className="replay-footnote">
        Rank is not the same as getting into a block. Most blocks have room to
        spare, and in the {model.full_blocks} nearly full ones the order of
        transactions without a Jito tip barely follows fees (typical correlation{" "}
        {model.order_correlation_p50}). Blocks do not show which transactions
        were left out. Jito tips are not part of this rank.
      </p>
      <p className="replay-footnote">
        If Agave doubled its block data limit to 10 MiB, the typical ML-DSA-44
        payment would be {ml.times_10_mib[0]}x. Resampling the blocks moves the{" "}
        {ml["50"].all.times[0].toFixed(2)}x figure between{" "}
        {model.times_p50_range[0]}x and {model.times_p50_range[1]}x. Some
        transactions here would exceed the proposed 8,192 B limit.
      </p>
      <p className="replay-footnote">
        Fee estimates may miss this. The standard{" "}
        <a href="https://solana.com/docs/rpc/http/getrecentprioritizationfees">
          getRecentPrioritizationFees
        </a>{" "}
        call takes accounts, not a transaction. On December 23, 2026,{" "}
        <a href={source + "/blob/main/replay/fee-estimates.json"}>
          Helius gave the same estimate
        </a>{" "}
        for a {fmt(estimates.bytes[0])} B and a {fmt(estimates.bytes[1])} B
        transaction with equal accounts and compute, in {estimates.equal_pairs}{" "}
        of {estimates.pairs.length} pairs. The other pair differed by{" "}
        {gap.toFixed(1)}%, less than the estimate moved between pairs. That is
        right for today’s clients, but would set fees too low under Agave 5.0.
      </p>
    </section>
  );
}
