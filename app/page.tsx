import PageViews from "./Analytics";
import JsonLd from "./JsonLd";
import { pageMetadata, origin, source, siteName } from "../lib/site";
import snapshot from "../data/scoreboard.json";
import { checks, summarize, summarizePr } from "../lib/audit";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import Overview from "./Overview";

import ConstellationDataset from "./constellation/Dataset";
import Dashboard from "./Dashboard";
import Metrics from "./Metrics";
import RatumFeed from "./RatumFeed";
import Simulator from "./Simulator";
import PullRequests from "./PullRequests";
import Suite from "./reports/Suite";
import Replay from "./reports/Replay";
import Research from "./reports/Research";
import Benchmarks from "./reports/Benchmarks";
import Receipts from "./reports/Receipts";
import EcosystemMatrix from "./reports/EcosystemMatrix";
import Exposure from "./reports/Exposure";
import Community from "./reports/Community";
import "./dashboard.css";
const {
  repos,
  edgenet_version: version,
  audit_date: date,
  open_prs: prs,
} = snapshot;
const title = "Solana Post-Quantum Readiness Index | ML-DSA-44 & TxV2";
const description = `Compare ${repos.length} Solana repositories on five post-quantum checks. Explore ML-DSA-44 and TxV2 compatibility, source evidence and fixes for Edgenet ${version}.`;
export const metadata = pageMetadata("/", title, description);
export const viewport = { themeColor: "#030303" };
const rows = repos.map((repo) => summarize(repo));
function Intro() {
  return (
    <>
      <PageViews path="/" />
      <JsonLd
        data={{ "@type": "WebSite", name: siteName, url: origin + "/" }}
      />
      <JsonLd
        data={{
          "@type": "Dataset",
          "@id": origin + "/#dataset",
          name: siteName,
          description,
          url: origin + "/",
          dateModified: snapshot.generated_at,
          measurementTechnique: source + "/blob/main/audit.py",
          variableMeasured: checks.map((check) => check.label),
          distribution: {
            "@type": "DataDownload",
            encodingFormat: "application/json",
            contentUrl: origin + "/data.json",
          },
        }}
      />
      <ConstellationDataset />
      <Overview rows={rows} version={version} date={date} active={prs.length} />
      <Metrics />
    </>
  );
}
export default function Home() {
  const failed = repos
    .filter((r) => r.checks.wire_limit.status === "FAIL")
    .sort((a, b) => a.score - b.score);
  return (
    <>
      <SiteHeader page="pq" />
      <Dashboard rows={rows} intro={<Intro />}>
        <PullRequests
          prs={prs.map(summarizePr)}
          history={snapshot.closed_prs.map(summarizePr)}
          date={snapshot.open_prs_updated_at}
          scores={repos.map((repo) => repo.score)}
        />
        <RatumFeed />
        <Suite />
        <Simulator
          total={repos.length}
          failCount={failed.length}
          examples={failed.slice(0, 4).map((r) => r.name)}
        />
        <Replay />
        <Receipts />
        <EcosystemMatrix />
        <Research />
        <Benchmarks />
        <Exposure />
        <Community />
      </Dashboard>
      <SiteFooter kind="pq" />
    </>
  );
}
