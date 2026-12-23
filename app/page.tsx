import PageViews from "./Analytics";
import JsonLd from "./JsonLd";
import { pageMetadata, origin, source, siteName } from "../lib/site";
import snapshot from "../data/scoreboard.json";
import { checks, summarize } from "../lib/audit";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import Overview from "./Overview";

import ConstellationDataset from "./constellation/Dataset";
import Dashboard from "./Dashboard";
import AgentSetup from "./AgentSetup";
import Findings from "./Findings";
import MovedSections from "./MovedSections";
import Metrics from "./Metrics";
import RatumFeed from "./RatumFeed";
import "./dashboard.css";
const { repos, edgenet_version: version, audit_date: date } = snapshot;
const title = "Solana Post-Quantum Readiness Index | ML-DSA-44 & TxV2";
const description = `Compare ${repos.length} Solana repositories on five post-quantum checks. See ML-DSA-44 and TxV2 signals found in source code, with evidence and suggested fixes for Edgenet ${version}.`;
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
      <Overview rows={rows} version={version} date={date} />
      <Metrics />
      <Findings />
    </>
  );
}
export default function Home() {
  return (
    <>
      <MovedSections />
      <SiteHeader page="pq" />
      <Dashboard rows={rows} intro={<Intro />}>
        <AgentSetup repos={repos.map((r) => r.repo).sort()} />
        <RatumFeed />
      </Dashboard>
      <SiteFooter kind="pq" />
    </>
  );
}
