import "./navigation.css";
import type { IndexKind } from "../lib/audit";
import { reportPages, type ReportPath } from "../lib/sections";
import { source, siteName } from "../lib/site";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import SectionMenu from "./SectionMenu";
import styles from "./SiteHeader.module.css";

type Page = "missing" | IndexKind | "report" | "demo" | ReportPath;
const reports = Object.entries(reportPages);
const pages = {
  "More pages": {
    ...Object.fromEntries(reports.map(([path, { name }]) => [name, path])),
    "Wallet demo": "/demo/",
  },
};
const everySection = (page: Page) => ({
  Index: {
    Overview: page === "pq" ? "#content" : "/",
    Repositories: (page === "pq" ? "" : "/") + "#repositories",
    "Mainnet programs": (page === "pq" ? "" : "/") + "#mainnet-elf-layer",
    "Wallet demo": "/demo/",
    "Developer guide": "/developers/",
    "Audit JSON": "/data.json",
    "Contribute on GitHub": source,
  },
  ...Object.fromEntries(
    reports.map(([path, { name, sections }]) => [
      name,
      Object.fromEntries(
        Object.entries(sections).map(([id, label]) => [
          label,
          (page === path ? "" : path) + "#" + id,
        ]),
      ),
    ]),
  ),
});
const sections: Partial<Record<Page, Record<string, Record<string, string>>>> =
  {
    constellation: {
      Constellation: {
        Overview: "#content",
        Repositories: "#repositories",
        "Scoring rules": "#scoring",
        "Constellation JSON": "/constellation.json",
        "Contribute on GitHub": source,
      },
      ...pages,
    },
    report: {
      "Repository report": {
        "Post-quantum checks": "#content",
        "Constellation checks": "#constellation",
        "PQ repositories": "/#repositories",
        "Constellation repositories": "/constellation/#repositories",
      },
      ...pages,
    },
    demo: {
      "Wallet demo": {
        "Generate a wallet": "#wallet",
        "Derive an ATA": "#ata",
        "Sign in": "#sign-in",
        "Inspect a transaction": "#transaction",
        "SDK on GitHub": "https://github.com/0xNyk/solana-pq-sdk-stack",
      },
      ...pages,
    },
  };

export default function SiteHeader({
  page,
  hasConstellation = false,
}: {
  page: Page;
  hasConstellation?: boolean;
}) {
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
          <a href="/" aria-current={page === "pq" ? "page" : undefined}>
            <span>Post-quantum</span>
            <span className={styles.short}>PQ</span> <b>{pq.avg_score}</b>
          </a>
          <a
            href="/constellation/"
            aria-current={page === "constellation" ? "page" : undefined}
          >
            Constellation <b>{constellation.avg_score}</b>
          </a>
        </nav>
        <nav className={styles.pages} aria-label="Reports">
          {reports.map(([path, { name }]) => (
            <a
              key={path}
              href={path}
              aria-current={page === path ? "page" : undefined}
            >
              {name}
            </a>
          ))}
        </nav>
        <SectionMenu>
          {Object.entries(sections[page] ?? everySection(page)).map(
            ([title, links]) => (
              <div key={title}>
                <b>{title}</b>
                {Object.entries(links)
                  .filter(
                    ([, href]) => href !== "#constellation" || hasConstellation,
                  )
                  .map(([label, href]) => (
                    <a key={href} href={href}>
                      {label}
                    </a>
                  ))}
              </div>
            ),
          )}
        </SectionMenu>
      </div>
    </header>
  );
}
