import { reportPages } from "../lib/sections";
import { nykX, source, vardek, vardekX } from "../lib/site";
import type { IndexKind } from "../lib/audit";

const pages = [
  ["Post-quantum", "/"],
  ["Constellation", "/constellation/"],
  ...Object.entries(reportPages).map(([path, { name }]) => [name, path]),
] as const;

export default function SiteFooter({
  kind,
  page,
}: {
  kind: IndexKind;
  page?: string;
}) {
  const pq = kind === "pq";
  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <a href="#content">Back to top</a>
        <p>Public Solana post-quantum readiness index</p>
      </div>
      <nav className="footer-row" aria-label="Site sections">
        {pages.map(([label, href]) => (
          <a
            key={href}
            href={href}
            aria-current={page === href ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="footer-meta">
        <nav className="footer-row" aria-label="Data and source">
          <a href="/llms.txt">Agent guide ↗</a>
          <a href={pq ? "/data.json" : "/constellation.json"}>
            {pq ? "Audit" : "Constellation"} JSON
          </a>
          <a
            href={
              source + "/blob/main/" + (pq ? "audit" : "constellation") + ".py"
            }
          >
            Scoring source
          </a>
          {pq && <a href="https://ratum.xyz">Ratum ELF Index</a>}
        </nav>
        <nav className="footer-row" aria-label="Vardek and contact">
          <a href={source}>GitHub</a>
          <a href={vardek}>Vardek</a>
          <a href={vardekX}>@vardek_xyz</a>
          <a href={nykX}>@nykdotdev</a>
        </nav>
      </div>
    </footer>
  );
}
