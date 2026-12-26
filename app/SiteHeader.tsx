import "./navigation.css";
import type { IndexKind } from "../lib/audit";
import { reportPages, type ReportPath } from "../lib/sections";
import { siteName } from "../lib/site";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import QuickSearch from "./QuickSearch";
import Mark from "./Mark";
import SectionMenu from "./SectionMenu";
import styles from "./SiteHeader.module.css";

type Page = "missing" | IndexKind | "report" | "demo" | ReportPath;
const reports = Object.entries(reportPages);
const pages = {
  Pages: {
    ...Object.fromEntries(reports.map(([path, { name }]) => [name, path])),
    "Wallet demo": "/demo/",
  },
};
const everySection = (page: Page) => ({
  Index: {
    Overview: page === "pq" ? "#content" : "/",
    Repositories: (page === "pq" ? "" : "/") + "#repositories",
    "Scoring rules": (page === "pq" ? "" : "/") + "#scoring",
    "Mainnet programs": (page === "pq" ? "" : "/") + "#mainnet-elf-layer",
    "Wallet demo": "/demo/",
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
      },
      ...pages,
    },
    report: {
      "Repository report": {
        "Post-quantum checks": "#content",
        "Constellation checks": "#constellation",
        "PQ scoring rules": "/#scoring",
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
  const menu = sections[page] ?? everySection(page);
  return (
    <header className={styles.header}>
      <a href="#content" className={styles.skip}>
        Skip to content
      </a>
      <div className={styles.inner}>
        <a
          className={styles.brand}
          href="/"
          aria-label={"solpq.xyz, " + siteName}
        >
          <Mark size={30} />
          <span>solpq.xyz</span>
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
        <QuickSearch />
        <SectionMenu>
          {!sections[page] && (
            <div className={styles.menuPages}>
              <b>Pages</b>
              {reports.map(([path, { name }]) => (
                <a key={path} href={path}>
                  {name}
                </a>
              ))}
            </div>
          )}
          {Object.entries(menu).map(([title, links]) => (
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
          ))}
        </SectionMenu>
      </div>
    </header>
  );
}
