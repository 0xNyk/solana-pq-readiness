"use client";
import { useState } from "react";
import model from "../../replay/capacity.json";
import { source } from "../../lib/site";
import styles from "../BlockCapacity.module.css";
import TableScroll from "../TableScroll";

type Scheme = keyof typeof model.schemes;
type Leader = keyof (typeof model.schemes)[Scheme]["kept"];
const schemes: { name: Scheme; color: string; dash?: string }[] = [
  { name: "FN-DSA-512", color: "var(--fn)", dash: "2 5" },
  { name: "ML-DSA-44", color: "var(--ml)" },
  { name: "SLH-DSA-128s", color: "var(--slh)", dash: "9 5" },
];
const { limits, leaders } = model;
const last = limits.length - 1;
const fmt = (n: number) => n.toLocaleString("en-US");
const mib = (bytes: number) => `${+(bytes / 2 ** 20).toFixed(1)} MiB`;
const pct = (n: number) => `${Math.round(n)}%`;
const need = (scheme: Scheme, limit: number) =>
  model.schemes[scheme].need_mib[String(limit) as "100"];
const shreds = (scheme: Scheme) =>
  model.shreds.find((s) => s.scheme === scheme && s.limit === 100)!;
const ml = model.schemes["ML-DSA-44"];
const over = ml.transactions_over_pct;

const box = { width: 860, height: 320, left: 88, right: 36, top: 18, foot: 44 };
const x = (i: number) =>
  box.left + (i * (box.width - box.left - box.right)) / last;
const y = (v: number) =>
  box.top + (1 - v / 100) * (box.height - box.top - box.foot);

function Key({ color, dash }: { color: string; dash?: string }) {
  return (
    <svg className={styles.key} viewBox="0 0 24 4" aria-hidden="true">
      <path d="M0 2h24" stroke={color} strokeWidth="2" strokeDasharray={dash} />
    </svg>
  );
}

function Chart({ leader }: { leader: Leader }) {
  const [at, setAt] = useState<number | null>(null);
  const name = leaders.find((l) => l.id === leader)!.label;
  function point(event: React.PointerEvent<SVGSVGElement>) {
    const area = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - area.left) / area.width) * box.width;
    const step = (box.width - box.left - box.right) / last;
    setAt(Math.min(last, Math.max(0, Math.round((px - box.left) / step))));
  }
  return (
    <div className={styles.plot}>
      <svg
        viewBox={`0 0 ${box.width} ${box.height}`}
        role="img"
        aria-label={`Throughput kept with the ${name} block data limit, by compute limit. The table below lists every value.`}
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
          const kept = model.schemes[name].kept[leader];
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
              <strong>{pct(model.schemes[name].kept[leader][at])}</strong>
              {name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BlockCapacity() {
  const [leader, setLeader] = useState<Leader>("agave");
  const lost = 100 - Math.round(ml.kept.agave[last]);
  return (
    <section
      id="block-capacity"
      className={`replay-section bench-section ${styles.root}`}
      aria-labelledby="block-capacity-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            {fmt(model.blocks)} mainnet blocks · {fmt(model.transactions)}{" "}
            transactions · {model.collected_at}
          </div>
          <h2 id="block-capacity-heading">
            Can full blocks carry post-quantum signatures?
          </h2>
          <p className="sim-sub">
            At today’s 50M compute limit, full blocks have room for ML-DSA-44 on
            every signer, once Solana allows the larger transactions it needs. A{" "}
            <a href="https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0698-raise-block-limits-to-100M.md">
              draft proposal
            </a>{" "}
            would raise that limit to 100M in five steps and leave shred limits
            alone. If Agave leaders still stop at {mib(leaders[0].bytes)} of
            data per block then, full blocks would lose about {lost}% of their
            throughput. Firedancer’s default setting would lose about{" "}
            {100 - Math.round(ml.kept.firedancer[last])}%.{" "}
            <a href="https://github.com/anza-xyz/agave/pull/17390">
              A change proposed for Agave
            </a>{" "}
            would allow up to {mib(leaders[3].bytes)} before padding. In this
            model, full blocks would then keep{" "}
            {pct(ml.kept["agave-proposed"][last])}.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/blob/main/replay/capacity.py"}
          target="_blank"
          rel="noreferrer"
        >
          Method and data
        </a>
      </div>
      <div className="replay-kpis">
        <div className="replay-kpi">
          <span className="replay-kpi-label">Throughput kept at 100M</span>
          <strong className="replay-kpi-val">{pct(ml.kept.agave[last])}</strong>
          <small>
            Modeled for full blocks with ML-DSA-44 and Agave’s limit. Resampling
            by day gives {ml.kept_at_100m_range.map(Math.round).join(" to ")}%.
            Scaling every block gives {pct(ml.kept_all_blocks.agave[last])}
          </small>
        </div>
        <div className="replay-kpi">
          <span className="replay-kpi-label">With half switched</span>
          <strong className="replay-kpi-val">
            {pct(ml.kept_at_100m_half_adopted)}
          </strong>
          <small>
            Modeled. Same limits, with half of fee payers’ transactions switched
          </small>
        </div>
        <div className="replay-kpi">
          <span className="replay-kpi-label">Data needed at 100M</span>
          <strong className="replay-kpi-val">
            {need("ML-DSA-44", 100).p50} MiB
          </strong>
          <small>
            Modeled for a typical full block on ML-DSA-44. The largest needs{" "}
            {need("ML-DSA-44", 100).max} MiB
          </small>
        </div>
        <div className="replay-kpi">
          <span className="replay-kpi-label">Blocks at least 90% full</span>
          <strong className="replay-kpi-val">{model.full_blocks}</strong>
          <small>
            Measured, out of {fmt(model.blocks)}. The typical block is{" "}
            {pct(model.fullness_p50)} full
          </small>
        </div>
      </div>
      <p className={styles.lead}>
        Throughput full blocks keep as the compute limit rises
      </p>
      <div
        className="sim-presets"
        style={{ margin: "10px 0 14px" }}
        role="group"
        aria-label="Block data limit"
      >
        {leaders.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`sim-preset${l.id === leader ? " is-active" : ""}`}
            aria-pressed={l.id === leader}
            onClick={() => setLeader(l.id as Leader)}
          >
            {l.label}: {mib(l.bytes)}
          </button>
        ))}
      </div>
      <ul className={styles.legend}>
        {schemes.map(({ name, color, dash }) => (
          <li key={name}>
            <Key color={color} dash={dash} />
            {name}
          </li>
        ))}
      </ul>
      <Chart leader={leader} />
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
                    {pct(model.schemes[name].kept[leader][i])}
                    <span className={styles.need}>
                      {need(name, limit).p50} MiB
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="replay-footnote">
        <strong>Measured:</strong> the size, signers and compute cost of every
        non-vote transaction in {fmt(model.blocks)} random blocks over seven
        days. <strong>Modeled:</strong> the same transactions with post-quantum
        signature sizes, and each nearly full block scaled to a higher limit
        with its own mix. Agave 5.0 will{" "}
        <a href="#post-quantum-fees">rank smaller transactions higher</a>, which
        could lower the loss. Compute stays the same because{" "}
        <a href="https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0759-typed-transaction-signers.md">
          SIMD-0759
        </a>{" "}
        charges every signature alike. That proposal only covers ML-DSA-44. The
        other two are comparisons.
      </p>
      <p className="replay-footnote">
        The model counts every transaction, even if its new size is not allowed
        yet. With ML-DSA-44, {pct(over["4096"])} of transactions in full blocks
        would exceed today’s 4,096 B limit and {pct(over["8192"])} would exceed
        the proposed 8,192 B. Leaving out those over 8,192 B still gives{" "}
        {pct(ml.kept_at_100m_within_8192)} at 100M. With SLH-DSA-128s,{" "}
        {pct(model.schemes["SLH-DSA-128s"].transactions_over_pct["8192"])} would
        exceed 8,192 B.
      </p>
      <p className="replay-footnote">
        The data limit is a setting in the software that builds blocks.{" "}
        <a href="https://github.com/anza-xyz/agave/pull/17419">
          Agave halved its limit
        </a>{" "}
        on December 14, 2026. We found no check for it when other validators
        replay a block, so a normal release could raise it. Firedancer sets{" "}
        <a href="https://github.com/firedancer-io/firedancer/blob/50dbd2ea6c4c036340a8f4c1070ff25ed7c20a65/src/app/firedancer/config/default.toml#L1774">
          8,000 KiB of shreds by default
        </a>
        . With 8,192 B transactions, that leaves about {mib(leaders[2].bytes)}{" "}
        for them. Operators can raise it to about{" "}
        {mib(model.firedancer_ceiling_bytes)}, where the network’s cap of{" "}
        {fmt(model.shred_cap)} data shreds takes over.
      </p>
      <p className="replay-footnote">
        The{" "}
        <a href="https://github.com/anza-xyz/agave/pull/17390">
          proposed Agave change
        </a>{" "}
        drops the byte limit and counts sets of 32 data shreds instead. A 200 ms
        block could use {fmt(model.shred_cap / 32 - 4)} sets, or{" "}
        {mib(leaders[3].bytes)} before padding. That is more than Firedancer’s{" "}
        {mib(model.firedancer_ceiling_bytes)} because that figure already
        subtracts the worst-case padding. The change was not merged when we
        checked on December 24, 2026. We have not tested whether the network can
        send and replay blocks that large in time.
      </p>
      <p className="replay-footnote">
        We also refilled the full blocks to 100M with their own transactions and
        ran them through Agave’s shredder. The largest ML-DSA-44 block came to{" "}
        {fmt(shreds("ML-DSA-44").max)} shreds. With SLH-DSA-128s,{" "}
        {shreds("SLH-DSA-128s").over_cap} of {model.full_blocks} went over the
        cap. Real leaders also send partly filled batches, so they use more.
      </p>
      <p className="replay-footnote">
        Only {model.full_blocks} blocks were nearly full, on six days, and{" "}
        {Math.max(...model.full_blocks_by_day)} of them fell on one day. The
        range covers that sampling only, not the model’s assumptions. Quieter
        blocks need more data for the same compute, which is why scaling every
        block gives a lower figure. Blocks at 100M do not exist yet, and their
        mix may differ.
      </p>
    </section>
  );
}
