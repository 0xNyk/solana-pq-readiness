import model from "../../replay/capacity.json";
import { source } from "../../lib/site";
import styles from "../BlockCapacity.module.css";
import BlockCapacityInteractive, {
  type CapacityScheme,
  type CapacitySchemeData,
} from "./BlockCapacityInteractive";
import Kpi from "./Kpi";

const { limits, leaders } = model;
const last = limits.length - 1;
const fmt = (n: number) => n.toLocaleString("en-US");
const mib = (bytes: number) => `${+(bytes / 2 ** 20).toFixed(1)} MiB`;
const pct = (n: number) => `${Math.round(n)}%`;
const need = (scheme: CapacityScheme, limit: number) =>
  model.schemes[scheme].need_mib[String(limit) as "100"];
const shreds = (scheme: CapacityScheme) =>
  model.shreds.find((s) => s.scheme === scheme && s.limit === 100)!;
const ml = model.schemes["ML-DSA-44"];
const over = ml.transactions_over_pct;

const schemeData = (name: CapacityScheme): CapacitySchemeData => {
  const s = model.schemes[name];
  return {
    kept: s.kept,
    needP50: Object.fromEntries(
      limits.map((l) => [String(l), s.need_mib[String(l) as "100"].p50]),
    ),
  };
};

const interactiveData: Record<CapacityScheme, CapacitySchemeData> = {
  "FN-DSA-512": schemeData("FN-DSA-512"),
  "ML-DSA-44": schemeData("ML-DSA-44"),
  "SLH-DSA-128s": schemeData("SLH-DSA-128s"),
};

export default function BlockCapacity() {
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
        <Kpi label="Throughput kept at 100M" value={pct(ml.kept.agave[last])}>
          Modeled for full blocks with ML-DSA-44 and Agave’s limit. Resampling
          by day gives {ml.kept_at_100m_range.map(Math.round).join(" to ")}%.
          Scaling every block gives {pct(ml.kept_all_blocks.agave[last])}
        </Kpi>
        <Kpi
          label="With half switched"
          value={pct(ml.kept_at_100m_half_adopted)}
        >
          Modeled. Same limits, with half of fee payers’ transactions switched
        </Kpi>
        <Kpi
          label="Data needed at 100M"
          value={`${need("ML-DSA-44", 100).p50} MiB`}
        >
          Modeled for a typical full block on ML-DSA-44. The largest needs{" "}
          {need("ML-DSA-44", 100).max} MiB
        </Kpi>
        <Kpi label="Blocks at least 90% full" value={model.full_blocks}>
          Measured, out of {fmt(model.blocks)}. The typical block is{" "}
          {pct(model.fullness_p50)} full
        </Kpi>
      </div>
      <p className={styles.lead}>
        Throughput full blocks keep as the compute limit rises
      </p>
      <BlockCapacityInteractive
        limits={limits}
        leaders={leaders}
        data={interactiveData}
      />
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
