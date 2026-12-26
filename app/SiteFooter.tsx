import { reportPages, type ReportPath } from "../lib/sections";
import { nykX, source, vardek, vardekX } from "../lib/site";
import type { IndexKind } from "../lib/audit";
import Mark from "./Mark";
import Icon from "./Icon";
import s from "./SiteFooter.module.css";

const report = (path: ReportPath) => [reportPages[path].name, path] as const;
const groups = {
  Readiness: [
    ["Post-quantum", "/"],
    ["Constellation", "/constellation/"],
    report("/roadmap/"),
    report("/research/"),
  ],
  Ecosystem: [
    report("/ecosystem/"),
    report("/sync/"),
    report("/interop/"),
    report("/pulse/"),
  ],
  Build: [
    report("/developers/"),
    report("/transactions/"),
    ["Wallet demo", "/demo/"],
    ["Agent guide", "/llms.txt"],
  ],
} as const;

export default function SiteFooter({
  kind,
  page,
}: {
  kind: IndexKind;
  page?: string;
}) {
  const pq = kind === "pq";
  return (
    <footer className={"site-footer " + s.footer}>
      <div className={s.directory}>
        <div className={s.identity}>
          <a className={s.brand} href="/">
            <Mark size={30} />
            solpq.xyz
          </a>
          <p>
            Track Solana upgrades and check your project’s post-quantum
            readiness.
          </p>
          <a className={s.start} href={page === "/" ? "#start" : "/#start"}>
            Check a repository <Icon path="M4 12h16m-6-6 6 6-6 6" />
          </a>
        </div>
        {Object.entries(groups).map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <strong>{title}</strong>
            {links.map(([label, href]) => (
              <a
                key={href}
                href={href}
                aria-current={page === href ? "page" : undefined}
              >
                {label}
              </a>
            ))}
          </nav>
        ))}
        <nav aria-label="Data and source">
          <strong>Data &amp; source</strong>
          <a href={pq ? "/data.json" : "/constellation.json"}>
            {pq ? "Audit" : "Constellation"} JSON
          </a>
          <a href="/infrastructure.json">Graph JSON</a>
          <a
            href={
              source + "/blob/main/" + (pq ? "audit" : "constellation") + ".py"
            }
          >
            Scoring source
          </a>
          {pq && <a href="https://ratum.xyz">Ratum ELF Index</a>}
        </nav>
      </div>
      <div className={s.base}>
        <nav aria-label="Vardek and contact">
          <a href={source}>
            GitHub <Icon size={14} path="M6 18 18 6M6 6h12v12" />
          </a>
          <a href={vardek}>Vardek</a>
          <a href={vardekX}>@vardek_xyz</a>
          <a href={nykX}>@nykdotdev</a>
        </nav>
        <a href="#content" className={s.top}>
          Back to top <Icon path="M12 20V4m-6 6 6-6 6 6" />
        </a>
      </div>
    </footer>
  );
}
