import Command from "../CopyCommand";
import TableScroll from "../TableScroll";
import Kpi from "./Kpi";
import { source } from "../../lib/site";
import finalized from "../../replay/edgenet-finalized.json";
import edgenet from "../../replay/edgenet-shapes.json";
import study from "../../replay/blocks.json";
import squadsStudy from "../../replay/squads-v4.json";

type Share = { count: number; pct: number; ci95: number[] };
type Scenario = {
  p50: number;
  max: number;
  over: Record<string, Share>;
  fixed_by_12288: Share;
  over_8192_by_day: (number | null)[];
  largest_payer_share_over_8192: number;
};
type Group = {
  transactions: number;
  succeeded: number;
  fee_payers: number;
  multi_signer: Share;
  structural_limit: Share;
  examples: Record<
    "rescued" | "over",
    { bytes: number; signature: string } | null
  >;
  schemes: Record<
    "ml_dsa_44" | "fn_dsa_512",
    Record<"payer" | "sponsored" | "funded" | "wallets" | "all", Scenario>
  >;
};

// Below this a percentage would say more about the sample than the program.
const MIN_SAMPLE = 100;
const groups = study.groups as unknown as Record<string, Group>;
export const overall = groups["All non-vote transactions"];
const mldsa = overall.schemes.ml_dsa_44;
const falcon = overall.schemes.fn_dsa_512;
export const batch = study.largest_batch;
const [batchProgram] = batch.programs;
const squads = squadsStudy.summary as unknown as Group;
const fits = edgenet.results.filter((r) => r.bytes <= 8192);
const oversized = edgenet.results.filter((r) => r.bytes > 8192);
const accepted = fits.filter((r) => r.refused === null);
const refused = oversized.filter((r) => r.refused !== null);
const missing = accepted.filter(
  (r) => r.simulation === "ProgramAccountNotFound",
);
const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (n: number) => n.toFixed(2) + "%";
// Resampling cannot bound a rate when no transaction was seen.
const range = ({ count, ci95 }: Share) =>
  count
    ? `95% interval ${pct(ci95[0])} to ${pct(ci95[1])}`
    : "no cases in the sample";
const day = (time: number) => new Date(time * 1000).toISOString().slice(0, 10);
const signerLimits = study.signer_limits;
const decimalOver = signerLimits.reduce(
  (sum, row) => sum + row.over["12000"],
  0,
);
const limits = [4096, 8192, 12288, 16384] as const;
const scenarios = [
  { key: "payer", label: "Fee payer only", tone: "is-mint" },
  { key: "sponsored", label: "Sponsored", tone: "is-gold" },
  { key: "funded", label: "Funded wallets", tone: "is-gold" },
  { key: "wallets", label: "Every wallet", tone: "is-gold" },
  { key: "all", label: "Every signer", tone: "is-red" },
] as const;
const kpis = [
  {
    label: "Fee payer only · over 8,192 B",
    share: mldsa.payer.over["8192"],
    note: "",
  },
  {
    label: "Every wallet · over 8,192 B",
    share: mldsa.wallets.over["8192"],
    note: `${pct(batch.without["8192"].pct)} without the largest batch`,
  },
  {
    label: "Every wallet · over 12,288 B",
    share: mldsa.wallets.over["12288"],
    note: `${pct(batch.without["12288"].pct)} without the largest batch`,
  },
];

function Examples({ examples }: Pick<Group, "examples">) {
  const links = [
    { label: "Needs 12 KiB", example: examples.rescued },
    { label: "Over 12 KiB", example: examples.over },
  ].filter((link) => link.example);
  if (!links.length) return "None to show";
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {links.map(({ label, example }) => (
        <a
          key={label}
          href={"/transactions/?sig=" + example!.signature}
          title={example!.signature}
          style={{ margin: 0 }}
        >
          {label}, {fmt(example!.bytes)} B
        </a>
      ))}
    </div>
  );
}

function Rate({ share, good = false }: { share: Share; good?: boolean }) {
  return (
    <>
      <span className={share.count && !good ? "tag-red" : "tag-mint"}>
        {pct(share.pct)}
      </span>{" "}
      {share.count > 0 && (
        <small>
          ({pct(share.ci95[0])} to {pct(share.ci95[1])})
        </small>
      )}
    </>
  );
}

export default function Replay() {
  const blocks = study.blocks;
  const over = mldsa.wallets.over["8192"];
  const fixed = mldsa.wallets.fixed_by_12288;
  const others = batch.without;
  const byDay = mldsa.wallets.over_8192_by_day.filter((n) => n !== null);
  return (
    <section
      id="replay"
      className="replay-section"
      aria-labelledby="replay-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            Modeled from mainnet blocks · {day(blocks[0].time)} to{" "}
            {day(blocks[blocks.length - 1].time)} UTC
          </div>
          <h2 id="replay-heading">
            Which mainnet transactions fit TxV2 with ML-DSA-44?
          </h2>
          <p className="sim-sub">
            We drew {fmt(blocks.length)} finalized blocks at random across{" "}
            {study.days} days and counted all {fmt(overall.transactions)}{" "}
            non-vote transactions in them, including{" "}
            {fmt(overall.transactions - overall.succeeded)} that failed. Each
            one is rebuilt as a V2 message, with lookup table addresses moved
            into the account list. Signature sizes come from SIMD-0759 and the
            8,192 B limit from SIMD-0742, which is live on Edgenet. We did not
            run the rebuilt transactions on mainnet.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/tree/main/replay"}
          target="_blank"
          rel="noreferrer"
        >
          Script and dataset
        </a>
      </div>
      <div
        className="replay-kpis"
        style={{
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 135px), 1fr))",
        }}
      >
        {kpis.map(({ label, share, note }) => (
          <Kpi
            key={label}
            style={{ padding: 12 }}
            label={label}
            value={pct(share.pct)}
            tone={share.count ? "is-red" : "is-mint"}
          >
            {share.count > 0 && fmt(share.count) + " transactions · "}
            {range(share)}
            {note && " · " + note}
          </Kpi>
        ))}
        <Kpi
          style={{ padding: 12 }}
          label="Fit the 12,288 B model"
          value={
            over.count
              ? ((100 * fixed.count) / over.count).toFixed(0) + "%"
              : "None"
          }
        >
          {fmt(fixed.count)} of the {fmt(over.count)} every-wallet transactions
          over 8,192 B. Without the largest batch,{" "}
          {(100 * (1 - others["12288"].count / others["8192"].count)).toFixed(
            0,
          )}
          %.
        </Kpi>
      </div>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>One repeated batch shifts these results</h3>
          <span className="replay-meta-note">Every wallet scenario</span>
        </div>
        <p className="sim-sub">
          {fmt(batch.over_12288)} of the{" "}
          {fmt(mldsa.wallets.over["12288"].count)} transactions over 12,288 B
          share one shape and call{" "}
          <a
            href={"https://explorer.solana.com/address/" + batchProgram}
            target="_blank"
            rel="noreferrer"
          >
            the same program
          </a>
          . Each has {batch.signers} signers, {batch.accounts} accounts and{" "}
          {batch.instructions} instructions, and models at {fmt(batch.min)} to{" "}
          {fmt(batch.max)} B. Most of its co-signers never hold SOL, so they may
          be services rather than people. The margin over 12,288 B is small
          enough to depend on which compute budget fields a transaction sets.
          They fall in {batch.blocks} of the {blocks.length} blocks, on{" "}
          {batch.days} {batch.days === 1 ? "day" : "days"}. By day, the share
          over 8,192 B runs from {pct(Math.min(...byDay))} to{" "}
          {pct(Math.max(...byDay))}.
        </p>
      </div>
      <figure className="replay-chart-card">
        <div className="replay-block-head">
          <h3>Share of transactions above each size limit</h3>
          <span className="replay-meta-note">ML-DSA-44 signatures</span>
        </div>
        {limits.map((cap) => (
          <div key={cap} style={{ marginBlock: 16 }}>
            {scenarios.map(({ key, label, tone }) => {
              const rate = mldsa[key].over[cap].pct;
              return (
                <div
                  key={key}
                  className="qd-bar-row"
                  style={{
                    gridTemplateColumns: "min(46%, 150px) minmax(0, 1fr) 62px",
                  }}
                >
                  <span className="qd-bar-label">
                    {fmt(cap)} B · {label}
                  </span>
                  <div className="qd-bar-track" aria-hidden="true">
                    <span
                      className={"qd-bar " + tone}
                      style={{ width: rate + "%" }}
                    />
                  </div>
                  <span
                    className="qd-bar-val"
                    style={{ textAlign: "right", gridColumn: "auto" }}
                  >
                    {pct(rate)}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
        <figcaption>
          “Sponsored” keeps the fee payer on Ed25519 when another wallet signs.
          “Every wallet” means every signer except keys that only sign to create
          their own account. Some of those signers never hold SOL and may be
          services rather than people. The “Funded wallets” scenario leaves them
          on Ed25519 too and gives {pct(mldsa.funded.over["8192"].pct)} over
          8,192 B. Signers that stay on Ed25519 take 65 B each.{" "}
          {fmt(overall.structural_limit.count)} transactions exceed 64 accounts,
          64 instructions or 12 signatures. Intervals resample {study.days}{" "}
          days, so treat them as rough.
        </figcaption>
      </figure>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>Which signer counts benefit from 12 KiB?</h3>
          <span className="replay-meta-note">
            Every signer uses ML-DSA-44 · modeled wire sizes
          </span>
        </div>
        <p className="sim-sub">
          Moving from 8 to 12 KiB brings{" "}
          {fmt(mldsa.all.over["8192"].count - mldsa.all.over["12288"].count)}{" "}
          more transactions within the byte cap. Two signers leave 724 B for the
          message at 8 KiB. Three leave 1,086 B at 12 KiB. Four signatures alone
          take 14,936 B.
        </p>
        <TableScroll>
          <table
            className="replay-table"
            aria-label="Modeled transaction counts by signer count"
          >
            <thead>
              <tr>
                {[
                  "Signers",
                  "Sample",
                  "Over 8 KiB",
                  "Newly fit at 12 KiB",
                  "Over 12 KiB",
                  "Over 16 KiB",
                ].map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {signerLimits.map(({ signers, total, over }) => (
                <tr key={signers}>
                  <th scope="row">{signers}</th>
                  {[
                    total,
                    over["8192"],
                    over["8192"] - over["12288"],
                    over["12288"],
                    over["16384"],
                  ].map((n, i) => (
                    <td key={i} className="num">
                      {fmt(n)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
        <p className="replay-footnote">
          A decimal 12 KB limit (12,000 B) leaves {fmt(decimalOver)} over the
          limit, compared with {fmt(mldsa.all.over["12288"].count)} at 12 KiB
          (12,288 B). At 16 KiB, {fmt(mldsa.all.over["16384"].count)} still
          exceed the limit. These counts measure byte fit only. Neither larger
          limit was tested on a validator here.{" "}
          <a href={source + "/blob/main/PQ_PERFORMANCE.md"}>
            See the performance test plan for PQ and Constellation
          </a>
          .
        </p>
      </div>
      <div className="replay-block" id="by-program">
        <div className="replay-block-head">
          <h3>Results by program</h3>
          <span className="replay-meta-note">
            Every wallet uses ML-DSA-44 · 95% intervals in parentheses
          </span>
        </div>
        <TableScroll>
          <table
            className="replay-table"
            aria-label="Modeled transaction sizes by program"
          >
            <thead>
              <tr>
                <th>Transactions that reference</th>
                <th className="num">Over 8 KiB</th>
                <th className="num">Rescued by 12 KiB</th>
                <th className="num">Still over 12 KiB</th>
                <th className="num">Sampled</th>
                <th className="num">Fee payers</th>
                <th>Check a real one</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(groups).map(([name, group]) => {
                const size = group.schemes.ml_dsa_44.wallets;
                return (
                  <tr
                    key={name}
                    className={group === overall ? "is-overall" : undefined}
                  >
                    <td>
                      <strong>{name}</strong>
                    </td>
                    {[
                      size.over["8192"],
                      size.fixed_by_12288,
                      size.over["12288"],
                    ].map((share, i) => (
                      <td className="num" key={i}>
                        {group.transactions < MIN_SAMPLE ? (
                          `${share.count} of ${group.transactions}`
                        ) : (
                          <Rate share={share} good={i === 1} />
                        )}
                      </td>
                    ))}
                    <td className="num">{fmt(group.transactions)}</td>
                    <td className="num">{fmt(group.fee_payers)}</td>
                    <td className="tx-links">
                      <Examples examples={group.examples} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableScroll>
        <p className="replay-footnote">
          Programs with fewer than {MIN_SAMPLE} sampled transactions show counts
          only. A transaction counts for every program it lists. “Jito tips”
          means the transaction lists a Jito tip account, which does not prove
          it landed in a bundle. One fee payer sent{" "}
          {groups[
            "Jupiter v6"
          ].schemes.ml_dsa_44.wallets.largest_payer_share_over_8192.toFixed(0)}
          % of the Jupiter transactions over 8,192 B.
        </p>
      </div>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>Squads multisig</h3>
          <span className="replay-meta-note">
            Separate sample · {fmt(squads.transactions)} of{" "}
            {fmt(squadsStudy.listed)} transactions in {squadsStudy.days} days
          </span>
        </div>
        <p className="sim-sub">
          Random blocks held only {groups["Squads v4"].transactions} Squads
          transactions, so we drew these from every transaction that mentions
          the program. {pct(squads.multi_signer.pct)} have more than one signer.
          With ML-DSA-44, {pct(squads.schemes.ml_dsa_44.payer.over["8192"].pct)}{" "}
          exceed 8,192 B when only the fee payer switches,{" "}
          {pct(squads.schemes.ml_dsa_44.sponsored.over["8192"].pct)} when a
          sponsor pays with Ed25519 and{" "}
          {pct(squads.schemes.ml_dsa_44.wallets.over["8192"].pct)} when every
          wallet switches.{" "}
          {squads.schemes.ml_dsa_44.wallets.over["12288"].count} exceed 12,288
          B.
        </p>
        <div className="replay-footnote">
          <Examples examples={squads.examples} />
        </div>
      </div>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>If signatures were smaller</h3>
          <span className="replay-meta-note">
            FN-DSA-512 · hypothetical {fmt(study.slot_bytes.fn_dsa_512)} B per
            signer
          </span>
        </div>
        <p className="sim-sub">
          With FN-DSA-512 keys and signatures in the same typed format,{" "}
          {pct(falcon.wallets.over["8192"].pct)} of transactions would exceed
          8,192 B when every wallet uses it (
          {range(falcon.wallets.over["8192"])}
          ). At 12,288 B, {fmt(falcon.wallets.over["12288"].count)} would still
          exceed the limit ({pct(falcon.wallets.over["12288"].pct)}). SIMD-0759
          does not define this signature type.
        </p>
      </div>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3 id="laserstream" style={{ scrollMarginTop: "8rem" }}>
            Run a Helius LaserStream benchmark
          </h3>
          <span className="replay-meta-note">
            Modeled sizes · 8 KiB and 12 KiB
          </span>
        </div>
        <p className="sim-sub">
          From the SolPQ repository root, run these commands with Node.js 20 or
          newer. After installation, the replay runs offline without a Helius
          key.
        </p>
        <Command
          label="offline TxV2 replay"
          text={
            "cd replay/laserstream &&\nnpm ci --ignore-scripts &&\nnpm run bench:offline -- --rows"
          }
        />
        <p className="sim-sub">
          Open the Markdown report in <code>replay/laserstream/out/</code> to
          compare five signer scenarios across 20 saved transactions. These
          examples illustrate size limits. They cannot establish mainnet
          overflow rates or validator acceptance.
        </p>
        <p className="replay-footnote replay-files">
          <a href={source + "/tree/main/replay/laserstream"}>
            Sample blocks with Helius RPC or LaserStream ↗
          </a>
          <a href="#saved-replay">Browse saved examples ↑</a>
          <a href="/pulse/?category=project">SolPQ updates →</a>
        </p>
      </div>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>What we confirmed on Edgenet</h3>
          <span className="replay-meta-note">
            Live test · December 23, 2026 UTC
          </span>
        </div>
        <p className="sim-sub">
          We drew {fits.length} rebuilt mainnet transactions that fit in 8,192 B
          and {oversized.length} larger ones at random from 8 of the blocks,
          replaced their signers, blockhash and compute limits, signed them with
          real ML-DSA-44 keys and simulated them on Edgenet. It accepted the
          format and signatures of {accepted.length} of the {fits.length} that
          fit, and refused {refused.length} of the {oversized.length} larger
          ones for their size. It also refused a copy with a changed signature.{" "}
          {missing.length} of the accepted ones then stopped because the mainnet
          program is not on Edgenet, so this tests size and signing, not the
          outcome of each trade. Only {fits.filter((r) => r.signers > 1).length}{" "}
          of those that fit have more than one signer.
        </p>
        <p className="sim-sub">
          An 8,192 B ML-DSA-44 transaction padded to size also finalized without
          errors, in slot {fmt(finalized.slot)}.
        </p>
        <p className="replay-footnote">
          Edgenet transaction{" "}
          <code style={{ overflowWrap: "anywhere" }}>
            {finalized.transaction}
          </code>
        </p>
        <p className="replay-footnote replay-files">
          {[
            "blocks.py",
            "blocks.json",
            "blocks.csv.gz",
            "squads-v4.json",
            "edgenet-shapes.json",
          ].map((file) => (
            <a
              key={file}
              href={source + "/blob/main/replay/" + file}
              target="_blank"
              rel="noreferrer"
            >
              {file}
            </a>
          ))}
        </p>
      </div>
    </section>
  );
}
