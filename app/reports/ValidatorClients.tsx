import audit from "../../data/scoreboard.json";
import coverage from "../../data/clients.json";
import { runtimeLabels } from "../../lib/audit";
import { reportPath, source } from "../../lib/site";
import TableScroll from "../TableScroll";

const rows = new Map(audit.repos.map((r) => [r.repo, r]));
const scanned = coverage.clients.filter((c) => c.index.length);
const failed = coverage.clients.filter((c) =>
  c.index.some((repo) => rows.get(repo)?.runtime_status === "FAILED"),
);
const failedStake = failed.reduce((sum, c) => sum + c.stake_pct, 0);
const [largest] = coverage.clients;
const checked = coverage.checked_at.slice(0, 10);

export default function ValidatorClients() {
  return (
    <section
      id="validator-clients"
      className="replay-section bench-section"
      aria-labelledby="validator-clients-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            Mainnet slot {coverage.mainnet_slot.toLocaleString("en-US")} ·{" "}
            {checked} UTC
          </div>
          <h2 id="validator-clients-heading">
            Which validator clients does the index cover?
          </h2>
          <p className="sim-sub">
            The Solana Foundation keeps a{" "}
            <a href={coverage.registry} target="_blank" rel="noreferrer">
              registry of client IDs
            </a>
            . We scan the source behind {scanned.length} of its{" "}
            {coverage.clients.length} entries. Stake is grouped by the ID each
            validator reports in gossip, which nobody verifies.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/blob/main/data/clients.json"}
          target="_blank"
          rel="noreferrer"
        >
          Client data
        </a>
      </div>
      <div className="replay-kpis">
        <div className="replay-kpi">
          <span className="replay-kpi-label">Stake on scanned clients</span>
          <strong className="replay-kpi-val is-mint">
            {coverage.indexed_stake_pct}%
          </strong>
          <small>Share of active mainnet stake</small>
        </div>
        <div className="replay-kpi">
          <span className="replay-kpi-label">Failed the V2 parser test</span>
          <strong className="replay-kpi-val is-red">
            {failedStake.toFixed(1)}%
          </strong>
          <small>
            Stake on Firedancer and its forks. We tested one release of each,
            and some validators run another.
          </small>
        </div>
        <div className="replay-kpi">
          <span className="replay-kpi-label">Largest client</span>
          <strong className="replay-kpi-val">
            {largest.stake_pct.toFixed(1)}%
          </strong>
          <small>{largest.name}</small>
        </div>
      </div>
      <TableScroll>
        <table
          className="replay-table bench-table"
          aria-label="Registered validator clients"
        >
          <thead>
            <tr>
              <th>Client</th>
              <th className="num">Stake</th>
              <th className="num">Validators</th>
              <th>Score</th>
              <th>V2 parser</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {coverage.clients.map((c) => {
              const reports = c.index.map((repo) => rows.get(repo)!);
              return (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                    <small style={{ display: "block" }}>ID {c.id}</small>
                  </td>
                  <td className="num">
                    {c.validators ? c.stake_pct.toFixed(2) + "%" : "None"}
                  </td>
                  <td className="num">{c.validators}</td>
                  <td>
                    {reports.length
                      ? reports.map((r) => (
                          <a
                            key={r.repo}
                            href={reportPath(r.repo)}
                            style={{ display: "block" }}
                          >
                            {r.score}/100 {r.repo}
                          </a>
                        ))
                      : "Not scanned"}
                  </td>
                  <td>
                    {reports.length
                      ? runtimeLabels[reports[0].runtime_status]
                      : "Not tested"}
                  </td>
                  <td>
                    {c.note}{" "}
                    {!reports.length && c.repo && (
                      <a
                        href={"https://github.com/" + c.repo}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {c.repo}
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      <p className="replay-footnote">
        A further{" "}
        {coverage.other.reduce((sum, c) => sum + c.stake_pct, 0).toFixed(2)}% of
        stake reports an ID outside the registry or none at all. Agave and its
        forks read transactions through the agave-transaction-view crate. We
        tested version 10.1.0 and it read none of the four V2 transactions, but
        a client may ship another version, so only the{" "}
        <a href="/repositories/anza-xyz/agave-sdk/">Agave SDK</a> is scored on
        that result.
      </p>
    </section>
  );
}
