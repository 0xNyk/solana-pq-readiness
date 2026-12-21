import { source } from "../../lib/site";
import { metadata, summary, transactions } from "../../replay/results.json";

const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (n: number) => n.toFixed(1) + "%";
const overall = summary[summary.length - 1];
const groups = summary.slice(0, -1);
const largest = [...transactions]
  .sort((a, b) => b.wire_b - a.wire_b)
  .slice(0, 5);
const single = transactions
  .filter((row) => row.num_signers === 1)
  .sort((a, b) => b.wire_a - a.wire_a)[0];
const successes = transactions.filter((row) => row.succeeded).length;
const failedGroups = groups.filter(
  ({ group }) =>
    !transactions.some((row) => row.protocol === group && row.succeeded),
);
const limits = [4096, 8192, 12288, 16384] as const;

function Sources({ signature }: { signature: string }) {
  return (
    <>
      <a
        href={"https://solscan.io/tx/" + signature}
        target="_blank"
        rel="noreferrer"
      >
        Solscan
      </a>{" "}
      <a
        href={"https://explorer.solana.com/tx/" + signature}
        target="_blank"
        rel="noreferrer"
      >
        Explorer
      </a>
    </>
  );
}
function Rate({ value }: { value: number }) {
  return (
    <span
      className={value === 0 ? "tag-mint" : value < 1 ? "tag-gold" : "tag-red"}
    >
      {pct(value)}
    </span>
  );
}

function SizeChart() {
  return (
    <figure className="replay-chart-card">
      <div className="replay-block-head">
        <h3>Share of transactions above each wire limit</h3>
        <span className="replay-meta-note">
          A · Fee payer only &nbsp; B · All signers
        </span>
      </div>
      {limits.map((cap) => (
        <div key={cap} style={{ marginBlock: 16 }}>
          {(["A", "B"] as const).map((scenario) => {
            const rates =
              scenario === "A" ? overall.wire_a_breaks : overall.wire_b_breaks;
            const rate = rates[cap].pct;
            return (
              <div
                key={scenario}
                className="qd-bar-row"
                style={{ gridTemplateColumns: "85px minmax(0, 1fr) 58px" }}
              >
                <span className="qd-bar-label">
                  {cap / 1024} KiB · {scenario}
                </span>
                <div className="qd-bar-track" aria-hidden="true">
                  <span
                    className={
                      "qd-bar " + (scenario === "A" ? "is-mint" : "is-gold")
                    }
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
        In A, only the fee payer uses ML-DSA-44. Other signers keep Ed25519. In
        B, every signer uses ML-DSA-44. Both scenarios inline address lookup
        table (ALT) entries and move compute budget settings into the
        transaction header. {overall.exceeds_64_accts_count} transactions exceed
        64 accounts and {overall.exceeds_64_ixs_count} exceed 64 instructions.
      </figcaption>
    </figure>
  );
}

export default function Replay() {
  const a8 = overall.wire_a_breaks["8192"];
  const b8 = overall.wire_b_breaks["8192"];
  const b12 = overall.wire_b_breaks["12288"];
  return (
    <section
      id="replay"
      className="replay-section"
      aria-labelledby="replay-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            Mainnet DeFi replay · {metadata.generated_at_utc.slice(0, 10)} UTC
          </div>
          <h2 id="replay-heading">
            {fmt(metadata.total_transactions)} mainnet transactions under TxV2
            and ML-DSA-44
          </h2>
          <p className="sim-sub">
            We decoded {fmt(metadata.distinct_signatures)} distinct confirmed
            transactions from slots {fmt(metadata.slot_range[0])} to{" "}
            {fmt(metadata.slot_range[1])} and modeled their wire sizes under{" "}
            {metadata.edgenet_version}. The sample includes {fmt(successes)}{" "}
            successful and {fmt(transactions.length - successes)} failed
            transactions.{" "}
            {failedGroups.map(({ group, count }) => (
              <span key={group}>
                All {fmt(count)} sampled {group} transactions failed
                on-chain.{" "}
              </span>
            ))}
            The percentages below measure size limits only.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/tree/main/replay"}
          target="_blank"
          rel="noreferrer"
        >
          Replay script and dataset
        </a>
      </div>
      <div
        className="replay-kpis"
        style={{
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 135px), 1fr))",
        }}
      >
        <div className="replay-kpi" style={{ padding: 12 }}>
          <span className="replay-kpi-label">Mainnet transactions</span>
          <strong className="replay-kpi-val">{fmt(overall.count)}</strong>
          <small>
            {groups[0].count} per protocol · {pct(overall.v1_pct)} TxV1
          </small>
        </div>
        <div className="replay-kpi" style={{ padding: 12 }}>
          <span className="replay-kpi-label">Fee payer only · over 8 KiB</span>
          <strong
            className={"replay-kpi-val " + (a8.count ? "is-red" : "is-mint")}
          >
            {pct(a8.pct)}
          </strong>
          <small>
            Median {fmt(overall.wire_a.p50)} B · max {fmt(overall.wire_a.max)} B
          </small>
        </div>
        {[
          { cap: 8, data: b8 },
          { cap: 12, data: b12 },
        ].map(({ cap, data }) => (
          <div className="replay-kpi" style={{ padding: 12 }} key={cap}>
            <span className="replay-kpi-label">
              All signers · over {cap} KiB
            </span>
            <strong
              className={
                "replay-kpi-val " + (data.count ? "is-red" : "is-mint")
              }
            >
              {pct(data.pct)}
            </strong>
            <small>
              {fmt(data.count)} of {fmt(overall.count)} above {fmt(cap * 1024)}{" "}
              B
            </small>
          </div>
        ))}
      </div>
      <SizeChart />
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>Results by protocol</h3>
          <span className="replay-meta-note">
            Equal sample sizes across {groups.length} protocols
          </span>
        </div>
        <div className="replay-table-wrap">
          <table
            className="replay-table"
            aria-label="Modeled transaction sizes by protocol"
          >
            <thead>
              <tr>
                <th>Protocol</th>
                <th className="num">n</th>
                <th className="center">Legacy / v0 / v1</th>
                <th className="num">Uses ALT</th>
                <th className="num">Multi-signer</th>
                <th className="num">Original p50 / max</th>
                <th className="num">A p50 / max</th>
                <th className="num">A &gt;4 / &gt;8 KiB</th>
                <th className="num">B p50 / max</th>
                <th className="num">B &gt;8 / &gt;12 KiB</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((s) => (
                <tr
                  key={s.group}
                  className={s === overall ? "is-overall" : undefined}
                >
                  <td>
                    <strong>{s === overall ? "Overall" : s.group}</strong>
                  </td>
                  <td className="num">{fmt(s.count)}</td>
                  <td className="center">
                    {s.legacy_count} / {s.v0_count} / {s.v1_count}
                  </td>
                  <td className="num">{pct(s.uses_alt_pct)}</td>
                  <td className="num">
                    {pct(s.multi_signer_pct)} (max {s.max_signers})
                  </td>
                  <td className="num">
                    {fmt(s.orig_wire.p50)} / {fmt(s.orig_wire.max)} B
                  </td>
                  <td className="num">
                    {fmt(s.wire_a.p50)} / {fmt(s.wire_a.max)} B
                  </td>
                  <td className="num">
                    {pct(s.wire_a_breaks["4096"].pct)} /{" "}
                    <Rate value={s.wire_a_breaks["8192"].pct} />
                  </td>
                  <td className="num">
                    {fmt(s.wire_b.p50)} / {fmt(s.wire_b.max)} B
                  </td>
                  <td className="num">
                    <Rate value={s.wire_b_breaks["8192"].pct} /> /{" "}
                    <Rate value={s.wire_b_breaks["12288"].pct} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>Five largest modeled transactions in scenario B</h3>
          <span className="replay-meta-note">
            Links open the original mainnet records
          </span>
        </div>
        <div className="replay-table-wrap">
          <table
            className="replay-table"
            aria-label="Largest modeled transactions"
          >
            <thead>
              <tr>
                <th className="num">#</th>
                <th>Protocol</th>
                <th className="num">Slot</th>
                <th className="center">Version</th>
                <th className="num">Signers</th>
                <th className="center">Static + ALT − removed</th>
                <th className="num">Original</th>
                <th className="num">A</th>
                <th className="num">B</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {largest.map((r, i) => (
                <tr key={r.signature}>
                  <td className="num">{i + 1}</td>
                  <td>
                    <strong>{r.protocol}</strong>
                  </td>
                  <td className="num">{fmt(r.slot)}</td>
                  <td className="center">
                    {r.tx_version === "legacy" ? "Legacy" : "v" + r.tx_version}
                  </td>
                  <td className="num">{r.num_signers}</td>
                  <td className="center">
                    {r.num_static_keys} + {r.alt_resolved_accounts} −{" "}
                    {Number(r.cb_key_stripped)} = {r.total_accounts_stripped}
                  </td>
                  <td className="num">{fmt(r.original_wire_bytes)} B</td>
                  <td className="num">{fmt(r.wire_a)} B</td>
                  <td className="num">
                    <span className={r.wire_b > 8192 ? "tag-red" : "tag-mint"}>
                      {fmt(r.wire_b)} B
                    </span>
                  </td>
                  <td className="tx-links">
                    <Sources signature={r.signature} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="replay-footnote">
          {single && (
            <>
              The largest single-signer transaction in scenario A (
              {single.protocol}, slot {fmt(single.slot)}) grows from{" "}
              {fmt(single.original_wire_bytes)} B to {fmt(single.wire_a)} B.{" "}
              <Sources signature={single.signature} />{" "}
            </>
          )}
          {["replay.py", "summary.csv", "results.json", "report.md"].map(
            (file) => (
              <a
                key={file}
                href={source + "/blob/main/replay/" + file}
                target="_blank"
                rel="noreferrer"
              >
                {file}
              </a>
            ),
          )}
        </p>
      </div>
    </section>
  );
}
