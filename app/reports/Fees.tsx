import clients from "../../data/clients.json";
import rules from "../../data/size-rules.json";
import estimates from "../../replay/fee-estimates.json";
import model from "../../replay/fees.json";
import inclusion from "../../replay/inclusion.json";
import { source } from "../../lib/site";
import styles from "../Fees.module.css";
import TableScroll from "../TableScroll";
import type { Kind } from "./feeParts";
import {
  FeesInteractive,
  type FeeScheme,
  type FeeSchemeData,
} from "./FeesInteractive";
import Kpi from "./Kpi";
import OverfullBlocks from "./OverfullBlocks";

const fmt = (n: number) => n.toLocaleString("en-US");
const ml = model.schemes["ML-DSA-44"];
const [getIn, getInAfter] = inclusion.results["2"]["10"].new_rule.all.map(
  Math.round,
);
const gap = Math.max(
  ...estimates.pairs.map(
    ([small, large]) => 100 * Math.abs(large.medium / small.medium - 1),
  ),
);

const file = (repo: string, commit: string, path: string) =>
  `https://github.com/${repo}/blob/${commit}/${path}`;
const stake = (ids: number[]) =>
  clients.clients
    .filter((c) => ids.includes(c.id))
    .reduce((sum, c) => sum + c.stake_pct, 0);

const schemeNames = Object.keys(model.schemes) as FeeScheme[];
const interactiveSchemes = Object.fromEntries(
  schemeNames.map((name) => {
    const s = model.schemes[name];
    const slimLimit = (limit: "50" | "100") =>
      Object.fromEntries(
        (Object.keys(s[limit]) as Kind[]).map((k) => [
          k,
          { times: s[limit][k].times, extra: s[limit][k].extra },
        ]),
      );
    return [
      name,
      {
        "50": slimLimit("50"),
        "100": slimLimit("100"),
        rank_drop: s.rank_drop,
      },
    ];
  }),
) as Record<FeeScheme, FeeSchemeData>;

const sharePct = Object.fromEntries(
  (Object.keys(model.kinds) as Kind[]).map((k) => [
    k,
    model.kinds[k].share_pct,
  ]),
) as Record<Kind, number>;

export default function Fees() {
  return (
    <section
      id="post-quantum-fees"
      className={`replay-section bench-section ${styles.root}`}
      aria-labelledby="post-quantum-fees-heading"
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
            When twice as much is waiting as fits in a block and 10% of accounts
            switch at the same fee, the share of their transactions that get in
            falls from {getIn}% to {getInAfter}%. We found no other client whose
            public code counts size this way yet.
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
        <Kpi
          label="Typical payment for same rank"
          value={`${ml["50"].all.times[0].toFixed(2)}x`}
        >
          Modeled with ML-DSA-44, about {fmt(ml["50"].all.extra[0])} lamports
          more. The user’s whole fee rises {ml["50"].all.user_fee_times[0]}x
        </Kpi>
        <Kpi
          label="Small program calls"
          value={`${ml["50"].small.times[0].toFixed(1)}x`}
        >
          Modeled. They ask for {fmt(model.small_limit)} compute units or fewer.
          At the same fee, about as many still get into an overfull block when
          10% of accounts switch, because they already pay well above the median
        </Kpi>
        <Kpi
          label="Could avoid paying more"
          value={`${Math.round(ml.no_worse_with_tight_compute_pct)}%`}
        >
          Modeled, if they pay the same total but ask for only 10% more compute
          than they use. Today the typical one uses{" "}
          {Math.round(model.compute_used_pct)}% of its limit
        </Kpi>
        <Kpi
          label="Chance to get in at the same fee"
          value={`${getIn}% to ${getInAfter}%`}
        >
          Modeled when twice as much is waiting as fits in the block and 10% of
          accounts switch
        </Kpi>
      </div>
      <p className={styles.lead}>
        Payment to the block producer needed for the same rank, compared with
        today
      </p>
      <FeesInteractive schemes={interactiveSchemes} sharePct={sharePct} />
      <p className="replay-footnote">
        <strong>Rank lost</strong> is for a transaction that switches alone at
        the same fee, in the {model.full_blocks} nearly full blocks. A loss of{" "}
        {Math.round(ml.rank_drop.all[0])} points means another{" "}
        {Math.round(ml.rank_drop.all[0])}% of its block ranks ahead of it.
      </p>
      <OverfullBlocks />
      <h3>Does size count toward rank today?</h3>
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
                <td className="one-line">
                  <strong>{rule.name}</strong>
                </td>
                <td className="num">{stake(rule.ids).toFixed(1)}%</td>
                <td>{rule.counts_size}</td>
                <td>
                  <a href={file(rule.repo, rule.commit, rule.path)}>
                    {rule.release}
                    {rule.revision != null &&
                      `${rule.tag_suffix}.${rule.revision}`}
                  </a>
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
        A lower rank matters only when a block fills up. Most have room to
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
