import { ProjectProvider } from "./Start";
import Summary from "./pulse/Summary";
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
import ScoringExplainer from "./ScoringExplainer";
import AgentSetup from "./AgentSetup";
import Findings from "./Findings";
import MovedSections from "./MovedSections";
import Metrics from "./Metrics";
import RatumFeed from "./RatumFeed";
import SprintInvite from "./SprintInvite";
import "./dashboard.css";
const { repos, edgenet_version: version, audit_date: date } = snapshot;
const passed = snapshot.runtime_counts.PASSED;
const title = "Solana Post-Quantum Readiness Index | ML-DSA-44 & TxV2";
const description = `Compare ${repos.length} Solana repositories for Edgenet ${version} (ML-DSA-44 & TxV2): ${snapshot.avg_score}/100 average across ${repos.length - snapshot.grade_counts.SOURCE} tested readers, ${passed} passing V2 runtime ${passed === 1 ? "test" : "tests"}, with evidence and fixes.`;
export const metadata = pageMetadata("/", title, description);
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
      <Summary />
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
      <ProjectProvider repos={rows.map((r) => r.repo)}>
        <Dashboard rows={rows} intro={<Intro />}>
          <ScoringExplainer />
          <AgentSetup rows={rows} />
          <RatumFeed />
          <SprintInvite />
        </Dashboard>
      </ProjectProvider>
      <SiteFooter kind="pq" page="/" />
    </>
  );
}
