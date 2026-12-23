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
                A static source scan of {rows.length} Solana protocols, wallets,
                SDKs and core repositories. It shows what the code contains. It
                does not test whether transactions work.
              </>
            )}
          </p>
          <div className="hero-actions flex">
            <a href="#repositories">
              Browse repositories <span aria-hidden="true">↓</span>
            </a>
            <Methodology kind={kind} version={version} />
          </div>
        </div>
        <ReadinessMap rows={rows} />
      </div>
    </div>
  );
}
