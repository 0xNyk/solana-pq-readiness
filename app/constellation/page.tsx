import snapshot from "../../data/constellation.json";
import { constellationChecks, summarize, summarizePr } from "../../lib/audit";
import { pageMetadata, source } from "../../lib/site";
import PageViews from "../Analytics";
import Dashboard from "../Dashboard";
import IndexLinks from "../IndexLinks";
import PullRequests from "../PullRequests";
import ReadinessMap from "../ReadinessMap";
import styles from "../ReadinessMap.module.css";
import Dataset, { description } from "./Dataset";
import "../dashboard.css";

export const metadata = pageMetadata(
  "/constellation/",
  "Constellation Readiness | Solana transaction SDKs",
  description,
);
const { repos, total_repos: total } = snapshot;
const rows = repos.map((repo) => summarize(repo, "constellation"));
const rules = {
  fee_efficiency:
    "A priority fee setting and a compute limit earn 20 points together. Either setting earns 10. The check cannot measure whether the price is competitive.",
  dynamic_compute:
    "An estimate or measured compute usage earns 10 points. A subsequent limit setting adds 10.",
  expiry_retry:
    "A blockhash lifetime signal or a transaction send with retry controls earns 10 points. Finding both earns 20.",
  routing:
    "Leader fanout earns 10 points. An explicit call to send to multiple proposers earns 20. Sending to several RPC endpoints alone does not count.",
  bundle_ordering:
    "Bundle simulation or status tracking earns 10 points. A subsequent transaction confirmation check adds 10. These checks cannot guarantee atomic execution.",
};
function Intro() {
  return (
    <>
      <PageViews path="/constellation/" />
      <Dataset />
      <div className="hero constellation-hero">
        <div className={styles.intro}>
          <div>
            <IndexLinks active="constellation" />
            <h1>Constellation Readiness</h1>
            <p>
              Compare transaction fees, compute budgets and submission logic
              across {total} Solana repositories.
            </p>
            <div className="flex meta">
              <a href={snapshot.paper}>New Constellation v1.0 ↗</a>
              <a href="#open-prs">
                PR history · {snapshot.open_prs.length} active ↓
              </a>
              <span>Scanned {snapshot.audit_date}</span>
            </div>
          </div>
          <ReadinessMap rows={rows} />
        </div>
      </div>
      <div className="con-overview">
        <div>
          <div className="con-label">Average score</div>
          <strong>
            {snapshot.avg_score}
            <span>/100</span>
          </strong>
          <p>
            {repos.filter((r) => r.score > 0).length} of {total} repositories
            show at least one signal.
          </p>
        </div>
        <div className="con-bars">
          <div className="con-label">Repositories with evidence</div>
          {constellationChecks.map(({ key, column }) => {
            const count = repos.filter((r) => r.checks[key].points > 0).length;
            return (
              <div key={key} className="con-bar">
                <span>{column}</span>
                <div className="bar" aria-hidden="true">
                  <i style={{ width: (count / total) * 100 + "%" }} />
                </div>
                <span>
                  {count} / {total}
                </span>
              </div>
            );
          })}
        </div>
        <div className="con-context">
          <div className="con-label">Reading the score</div>
          <p>
            This separate score measures source evidence for a proposal. A zero
            means no matching code was found. Some projects leave submission to
            a wallet or another SDK.
          </p>
          <a href="#scoring">How scoring works ↓</a>
        </div>
      </div>
    </>
  );
}

export default function Constellation() {
  return (
    <Dashboard
      kind="constellation"
      version="v1.0"
      rows={rows}
      intro={<Intro />}
    >
      <section id="scoring" className="con-scoring">
        <h2>How Constellation scoring works</h2>
        <p>
          Our rubric uses five static checks worth 20 points each. A full match
          earns 20, a partial match earns 10 and unobserved evidence earns 0.
          Paired signals must share a code block or both appear at the top level
          of one file. The scanner cannot tell whether they apply to the same
          transaction.
        </p>
        <dl>
          {constellationChecks.map(({ key, label }) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{rules[key]}</dd>
            </div>
          ))}
        </dl>
        <p>
          Coverage is broad at 80–100 points, moderate at 50–79 and limited at
          1–49. These scores do not measure latency, confirm network support or
          change the PQ index.
        </p>
        <p>
          Read the{" "}
          <a href={snapshot.paper + "#page=26"}>
            proposed transaction ordering rules
          </a>{" "}
          and the{" "}
          <a href={source + "/blob/main/constellation.py"}>scanner source</a>.
        </p>
      </section>
      <PullRequests
        kind="constellation"
        prs={snapshot.open_prs.map(summarizePr)}
        history={snapshot.closed_prs.map(summarizePr)}
        date={snapshot.open_prs_updated_at}
        scores={repos.map((repo) => repo.score)}
      />
      <footer className="flex">
        <a href="/">← Post-quantum index</a>
        <a href="/constellation.json">Constellation JSON</a>
      </footer>
    </Dashboard>
  );
}
