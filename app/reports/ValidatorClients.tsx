import audit from "../../data/scoreboard.json";
import coverage from "../../data/clients.json";
import { runtimeLabels } from "../../lib/audit";
import { reportPath, source } from "../../lib/site";
import TableScroll from "../TableScroll";
import Kpi from "./Kpi";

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
            <a href="/sync/#validator-upgrades">Compare validator releases</a>{" "}
            and <a href="/sync/#protocol-map">check mainnet gates</a>. The
            Solana Foundation keeps a{" "}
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
        <Kpi
          label="Stake on scanned clients"
          value={`${coverage.indexed_stake_pct}%`}
          tone="is-mint"
        >
          Share of active mainnet stake
        </Kpi>
        <Kpi
          label="Failed the V2 parser test"
          value={`${failedStake.toFixed(1)}%`}
          tone="is-red"
        >
          Stake on clients whose transaction reader could not read V2. We tested
          one build of each, and some validators run another.
        </Kpi>
        <Kpi label="Largest client" value={`${largest.stake_pct.toFixed(1)}%`}>
          {largest.name}
        </Kpi>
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
                            {r.score}/{r.max_score} {r.repo}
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
        forks read transactions through the agave-transaction-view crate. We ran
        the version in each client’s lockfile at the scanned commit. The{" "}
        <a href="/transactions/#project-tests">project tests</a> list every
        result.
      </p>
    </section>
  );
}
