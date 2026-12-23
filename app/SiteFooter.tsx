import { source } from "../lib/site";
import type { IndexKind } from "../lib/audit";

export default function SiteFooter({ kind }: { kind: IndexKind }) {
  const pq = kind === "pq";
  return (
    <footer className="site-footer flex">
      <a href="#content">Back to top ↑</a>
      <div className="flex footer-links">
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
        <a href="/developers/">Developer guide</a>
        <a href={source}>Contribute on GitHub</a>
        <a href="https://vardek.xyz">Vardek</a>
        <a href="https://x.com/nykdotdev">@nykdotdev</a>
      </div>
    </footer>
  );
}
