import "./navigation.css";
import type { IndexKind } from "../lib/audit";
import { indexSections, reportPages, type ReportPath } from "../lib/sections";
import { siteName } from "../lib/site";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import QuickSearch from "./QuickSearch";
import Mark from "./Mark";
import SectionMenu from "./SectionMenu";
import styles from "./SiteHeader.module.css";

type Page = "missing" | IndexKind | "report" | "demo" | ReportPath;
const reports = Object.entries(reportPages);
const everySection = (page: Page) => ({
  Index: {
    Overview: page === "pq" ? "#content" : "/",
    ...Object.fromEntries(
      Object.entries(indexSections["/"]).map(([label, hash]) => [
        label,
        page === "pq" ? hash : "/" + hash,
      ]),
    ),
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
        ...indexSections["/constellation/"],
      },
    },
    report: {
      "Repository report": {
        "Post-quantum checks": "#content",
        "Constellation checks": "#constellation",
        "PQ scoring rules": "/#scoring",
        "PQ repositories": "/#repositories",
        "Constellation repositories": "/constellation/#repositories",
      },
    },
    demo: {
      "Wallet demo": {
        ...indexSections["/demo/"],
        "SDK on GitHub": "https://github.com/0xNyk/solana-pq-sdk-stack",
      },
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
  const local =
    reports.find(([path]) => path === page)?.[1].name ?? Object.keys(menu)[0];
  const current =
    page === "pq"
      ? "/"
      : page === "constellation"
        ? "/constellation/"
        : page === "demo"
          ? "/demo/"
          : page;
  const destinations = [
    ["Post-quantum", "/"],
    ["Constellation", "/constellation/"],
    ...reports.map(([path, { name }]) => [name, path]),
    ["Wallet demo", "/demo/"],
  ];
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
          <a
            href="/"
            aria-label={`Post-quantum readiness, average score ${pq.avg_score} of 100`}
            title="Post-quantum readiness"
            aria-current={page === "pq" ? "page" : undefined}
          >
            <span>Post-quantum</span>
            <span className={styles.short}>PQ</span> <b>{pq.avg_score}</b>
          </a>
          <a
            href="/constellation/"
            aria-label={`Constellation readiness, average score ${constellation.avg_score} of 100`}
            aria-current={page === "constellation" ? "page" : undefined}
          >
            Constellation <b>{constellation.avg_score}</b>
          </a>
        </nav>
        <nav className={styles.pages} aria-label="Reports">
          {reports.map(([path, { name }]) => (
            <a
              key={path}
              data-core={
                ["/sync/", "/interop/", "/developers/"].includes(path) ||
                undefined
              }
              href={path}
              aria-current={page === path ? "page" : undefined}
            >
              {name}
            </a>
          ))}
        </nav>
        <QuickSearch />
        <SectionMenu>
          <div className={styles.menuPages}>
            <b>Explore SolPQ</b>
            <div>
              {destinations.map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  aria-current={current === href ? "page" : undefined}
                >
                  {label}
                </a>
              ))}
            </div>
          </div>
          <div className={styles.directory}>
            {Object.entries(menu)
              .sort(([a], [b]) => Number(b === local) - Number(a === local))
              .map(([title, links]) => (
                <div key={title}>
                  <b>
                    {title === local && page !== "missing"
                      ? "On this page"
                      : title}
                  </b>
                  {Object.entries(links)
                    .filter(
                      ([, href]) =>
                        href !== "#constellation" || hasConstellation,
                    )
                    .map(([label, href]) => (
                      <a key={href} href={href}>
                        {label}
                      </a>
                    ))}
                </div>
              ))}
          </div>
        </SectionMenu>
      </div>
    </header>
  );
}
