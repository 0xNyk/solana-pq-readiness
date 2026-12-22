import PageViews from "./Analytics";
import JsonLd from "./JsonLd";
import { pageMetadata, origin, source, siteName } from "../lib/site";
import snapshot from "../data/scoreboard.json";
import { checks, summarize, summarizePr } from "../lib/audit";
import IndexLinks from "./IndexLinks";
import ConstellationDataset from "./constellation/Dataset";
import Dashboard from "./Dashboard";
import Icon from "./Icon";
import ReadinessMap from "./ReadinessMap";
import styles from "./ReadinessMap.module.css";
import Metrics from "./Metrics";
import RatumFeed from "./RatumFeed";
import Simulator from "./Simulator";
import PullRequests from "./PullRequests";
import Suite from "./reports/Suite";
import Replay from "./reports/Replay";
import Research from "./reports/Research";
import Benchmarks from "./reports/Benchmarks";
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
      <div className="hero">
        <div className={styles.intro}>
          <div>
            <IndexLinks active="pq" />
            <h1>Solana PQ Readiness Index</h1>
            <p>
              Post-quantum readiness across {repos.length} Solana protocols,
              wallets, SDKs, and core PQ repositories.
            </p>
            <div className="flex meta" id="date">
              <Icon path="M4 5h16v16H4zM8 3v4m8-4v4M4 10h16" /> Audited {date}
            </div>
          </div>
          <ReadinessMap rows={rows} />
        </div>
        <div
          className="quick-jump-bar"
          role="navigation"
          aria-label="Jump to section"
        >
          <a className="quick-pill" href="#repositories">
            Index <span className="quick-pill-count">{repos.length}</span>
          </a>
          <a className="quick-pill" href="#mainnet-elf-layer">
            Mainnet ELF Layer <span className="quick-pill-count">Ratum</span>
          </a>
          <a className="quick-pill" href="#engineering-suite">
            Engineering Suite <span className="quick-pill-count">12</span>
          </a>
          <a className="quick-pill" href="#open-prs">
            PQ PR history{" "}
            <span className="quick-pill-count" id="quick-pr-count">
              {prs.length} active
            </span>
          </a>
          <a className="quick-pill" href="#simulator">
            TxV2 Simulator
          </a>
          <a className="quick-pill" href="#replay">
            Mainnet Replay
          </a>
          <a className="quick-pill" href="#mainnet-exposure">
            Mainnet Exposure
          </a>
          <a className="quick-pill" href="#qday-velocity">
            Q-Day Velocity
          </a>
          <a className="quick-pill" href="#pq-storage">
            PQ Storage
          </a>
          <a className="quick-pill" href="#pq-roadmap">
            Feb 2027 Roadmap
          </a>
          <a className="quick-pill" href="#tpu-operator-reqs">
            TPU Operator Reqs
          </a>
          <a className="quick-pill" href="#falcon512-bench">
            Falcon-512 vs ML-DSA-44
          </a>
          <a className="quick-pill" href="#edgenet-probes">
            Edgenet Probes <span className="quick-pill-count">7</span>
          </a>
          <a className="quick-pill" href="#community-prototypes">
            Community Prototypes <span className="quick-pill-count">3</span>
          </a>
        </div>
      </div>
      <Metrics />
      <RatumFeed />
      <Suite />
    </>
  );
}
export default function Home() {
  const failed = repos
    .filter((r) => r.checks.wire_limit.status === "FAIL")
    .sort((a, b) => a.score - b.score);
  return (
    <Dashboard rows={rows} intro={<Intro />} version={version}>
      <PullRequests
        prs={prs.map(summarizePr)}
        history={snapshot.closed_prs.map(summarizePr)}
        date={snapshot.open_prs_updated_at}
        scores={repos.map((repo) => repo.score)}
      />
      <Simulator
        total={repos.length}
        failCount={failed.length}
        examples={failed.slice(0, 4).map((r) => r.name)}
      />
      <Replay />
      <Research />
      <Benchmarks />
      <Exposure />
      <Community />
      <footer className="flex">
        <span id="footer-meta">
          Solana Edgenet {version} · Static audit snapshot · {date}
        </span>
        <div className="flex footer-links">
          <a href="/data.json">Audit JSON</a>
          <a href={source + "/blob/main/audit.py"}>Scoring source</a>
          <a href="https://ratum.xyz" target="_blank" rel="noopener noreferrer">
            Ratum ELF Index
          </a>
          <span className="sep" aria-hidden="true">
            ·
          </span>
          <a
            href="https://vardek.xyz"
            target="_blank"
            rel="noopener noreferrer"
          >
            Vardek
          </a>
          <span className="sep" aria-hidden="true">
            ·
          </span>
          <a
            href="https://x.com/nykdotdev"
            target="_blank"
            rel="noopener noreferrer"
          >
            @nykdotdev
          </a>
          <span className="sep" aria-hidden="true">
            ·
          </span>
          <a
            href="https://github.com/0xNyk/solana-pq-readiness"
            target="_blank"
            rel="noopener noreferrer"
          >
            Submit Fix / Open PR
          </a>
        </div>
      </footer>
    </Dashboard>
  );
}
