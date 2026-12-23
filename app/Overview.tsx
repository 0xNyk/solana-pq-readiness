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
                Of {rows.length} repositories, we tested{" "}
                {rows.filter((r) => r.runtime_evidence).length}. In another{" "}
                {rows.filter((r) => r.runtime_status === "NO_READER").length} we
                found no shipped code that reads a raw transaction, so there was
                nothing to test.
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
