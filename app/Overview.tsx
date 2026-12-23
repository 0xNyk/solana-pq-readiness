import type { Summary } from "../lib/audit";
import Methodology from "./Methodology";
import ReadinessMap from "./ReadinessMap";
import styles from "./ReadinessMap.module.css";

export default function Overview({
  rows,
  version,
  date,
  paper,
}: {
  rows: Summary[];
  version: string;
  date: string;
  paper?: string;
}) {
  const kind = paper ? "constellation" : "pq";
  return (
    <div className="hero">
      <div className={styles.intro}>
        <div>
          <div className="meta audit-date">
            {paper ? (
              <a href={paper}>New Constellation {version} ↗</a>
            ) : (
              <span>Edgenet {version}</span>
            )}
            <span id="date">Scanned {date}</span>
          </div>
          <h1>
            {paper ? "Constellation Readiness" : "Solana PQ Readiness Index"}
          </h1>
          <p>
            {paper ? (
              <>
                Compare transaction fees, compute budgets and submission logic
                across {rows.length} Solana repositories.
              </>
            ) : (
              <>
                Source checks account for 70 points. The other 30 require a
                complete V2 test pass up to 8 KiB. The 12 KiB model is unscored.
                Of {rows.length} repositories,{" "}
                {rows.filter((r) => r.runtime_evidence).length} have comparable
                runtime tests. “V2 unscored” means we lack a comparable parser
                result. Some projects only handle instructions.
              </>
            )}
          </p>
          <div className="hero-actions flex">
            <a href="#repositories">
              Browse repositories <span aria-hidden="true">↓</span>
            </a>
            {!paper && (
              <a href="#add-to-your-repo">
                Add to your repo <span aria-hidden="true">↓</span>
              </a>
            )}
            <Methodology kind={kind} version={version} />
          </div>
        </div>
        <ReadinessMap rows={rows} />
      </div>
    </div>
  );
}
