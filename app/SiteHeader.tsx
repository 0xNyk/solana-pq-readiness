import "./navigation.css";
import type { IndexKind } from "../lib/audit";
import { source, siteName } from "../lib/site";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import SectionMenu from "./SectionMenu";
import styles from "./SiteHeader.module.css";

const research = {
  "Developer tools": {
    "Wallet demo": "/demo/",
    "TxV2 simulator": "#simulator",
    "Engineering suite": "#engineering-suite",
    "Community prototypes": "#community-prototypes",
  },
  "Network data": {
    "Mainnet programs": "#mainnet-elf-layer",
    "Transaction replay": "#replay",
    "Mainnet exposure": "#mainnet-exposure",
    "Edgenet probes": "#edgenet-probes",
  },
  Research: {
    "Dec 22 receipts": "#dec22-receipts",
    "Cross-chain PQ": "#cross-chain-pq",
    "Wallet & custody": "#wallet-custody-matrix",
    "Q-Day scenarios": "#qday-velocity",
    "Storage and payloads": "#pq-storage",
    "Migration roadmap": "#pq-roadmap",
    "TPU requirements": "#tpu-operator-reqs",
    "Signature benchmarks": "#falcon512-bench",
  },
};

type Page = IndexKind | "report" | "demo";
const sections: Record<Page, Record<string, Record<string, string>>> = {
  pq: {
    Index: {
      Overview: "#content",
      Repositories: "#repositories",
      "PR history": "#open-prs",
      "Audit JSON": "/data.json",
      "Contribute on GitHub": source,
    },
    ...research,
  },
  constellation: {
    Constellation: {
      Overview: "#content",
      Repositories: "#repositories",
      "Scoring rules": "#scoring",
      "PR history": "#open-prs",
      "Constellation JSON": "/constellation.json",
      "Contribute on GitHub": source,
    },
  },
  report: {
    "Repository report": {
      "Post-quantum checks": "#content",
      "Constellation checks": "#constellation",
      "PQ repositories": "/#repositories",
      "Constellation repositories": "/constellation/#repositories",
    },
  },
  demo: {
    "Wallet demo": {
      "Generate a wallet": "#wallet",
      "Derive an ATA": "#ata",
      "Sign in": "#sign-in",
      "Inspect a transaction": "#transaction",
      "SDK on GitHub": "https://github.com/0xNyk/solana-pq-sdk-stack",
    },
  },
};

export default function SiteHeader({ page }: { page: Page }) {
  return (
    <header className={styles.header}>
      <a href="#content" className={styles.skip}>
        Skip to content
      </a>
      <div className={styles.inner}>
        <a className={styles.brand} href="/" aria-label={siteName}>
          <svg
            width="28"
            height="25"
            viewBox="0 0 30 26"
            fill="#66efbf"
            aria-hidden="true"
          >
            <path d="M5 1h25l-5 5H0zM0 10h25l5 5H5zM5 19h25l-5 5H0z" />
          </svg>
          <span>Solana PQ</span>
        </a>
        <nav className={styles.indexes} aria-label="Readiness indexes">
          <a
            href="/"
            aria-current={page === "pq" ? "page" : undefined}
            aria-label={"Post-quantum " + pq.avg_score}
          >
            <span>Post-quantum</span>
            <span className={styles.short}>PQ</span>
            <b>{pq.avg_score}</b>
          </a>
          <a
            href="/constellation/"
            aria-current={page === "constellation" ? "page" : undefined}
          >
            Constellation <b>{constellation.avg_score}</b>
          </a>
        </nav>
        {(page === "pq" || page === "constellation") && (
          <>
            <a className={styles.shortcut} href="#repositories">
              Repositories
            </a>
            <a className={styles.shortcut} href="#open-prs">
              PR history
            </a>
            {page === "pq" && (
              <a className={styles.shortcut} href="#dec22-receipts">
                Dec 22 receipts
              </a>
            )}
          </>
        )}
        <SectionMenu>
          {Object.entries(sections[page]).map(([title, links]) => (
            <div key={title}>
              <b>{title}</b>
              {Object.entries(links).map(([label, href]) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
            </div>
          ))}
        </SectionMenu>
      </div>
    </header>
  );
}
