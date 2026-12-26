import snapshot from "../../data/constellation.json";
import { constellationChecks, summarize } from "../../lib/audit";
import { pageMetadata, source } from "../../lib/site";
import PageViews from "../Analytics";
import Dashboard from "../Dashboard";
import SiteHeader from "../SiteHeader";
import SiteFooter from "../SiteFooter";
import Overview from "../Overview";

import Dataset, { description } from "./Dataset";
import "../dashboard.css";

export const metadata = pageMetadata(
  "/constellation/",
  "Constellation Readiness | Solana transaction SDKs",
  description,
);
const { repos, total_repos: total } = snapshot;
const counted = repos.filter((r) => !("no_client" in r)).length;
const rows = repos.map((repo) => summarize(repo, "constellation"));
const rules = {
  fee_efficiency:
    "A priority fee setting and a compute limit earn 20 points together. Either setting earns 10. The check cannot measure whether the price is competitive.",
  dynamic_compute:
    "An estimate or measured compute usage earns 10 points. A subsequent limit setting adds 10.",
  expiry_retry:
    "A blockhash lifetime signal or a transaction send with retry controls earns 10 points. Finding both earns 20.",
  routing:
    "Leader fanout earns 10 points. An explicit call to send to multiple proposers earns 20. Sending to several RPC endpoints alone does not count. On December 23, 2026 we found no released Solana SDK with such a call, so 10 is the most that any project earns here today.",
  bundle_ordering:
    "Bundle simulation or status tracking earns 10 points. A subsequent transaction confirmation check adds 10. These checks cannot guarantee atomic execution.",
};
function Intro() {
  return (
    <>
      <PageViews path="/constellation/" />
      <Dataset />
      <Overview
        rows={rows}
        version="v1.0"
        paper={snapshot.paper}
        date={snapshot.audit_date}
      />
      <div className="con-overview">
        <div>
          <div className="con-label">Average score</div>
          <strong>
            {snapshot.avg_score}
            <span>/100</span>
          </strong>
          <p>
            Over the {counted} repositories where we found code that sends,
            prices or tracks transactions.{" "}
            {repos.filter((r) => r.score > 0).length} of them score above zero.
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
            a wallet or another SDK. The average leaves out the{" "}
            {total - counted} repositories where our scan and review found no
            code that sends or prices transactions, apart from developer tools
            and demos. Most are on-chain programs, libraries or tools.
          </p>
          <a href="#scoring">How scoring works ↓</a>
          {" · "}
          <a href="/developers/?index=constellation#local-check">
            Check a branch
          </a>
        </div>
      </div>
    </>
  );
}

export default function Constellation() {
  return (
    <>
      <SiteHeader page="constellation" />
      <Dashboard kind="constellation" rows={rows} intro={<Intro />}>
        <section id="scoring" className="con-scoring">
          <h2>How Constellation scoring works</h2>
          <p>
            Our rubric uses five static checks worth 20 points each. A full
            match earns 20, a partial match earns 10 and unobserved evidence
            earns 0. Paired signals must share a code block or both appear at
            the top level of one file. The scanner cannot tell whether they
            apply to the same transaction.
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
            1–49. These scores do not measure latency, confirm network support
            or change the PQ index.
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
      </Dashboard>
      <SiteFooter kind="constellation" page="/constellation/" />
    </>
  );
}
