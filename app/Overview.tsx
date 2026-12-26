import type { Answer, Summary } from "../lib/audit";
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
  const count = (answer: Answer) =>
    rows.filter((r) => r.support?.pq === answer).length;
  const large = rows.filter((r) => r.support?.kib12 === "YES").length;
  const sourceOnlyRows = rows.filter((r) => r.source_only);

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
          {!paper && (
            <div className={styles.dek}>
              Post-quantum compatibility across Solana
            </div>
          )}
          <p>
            {paper ? (
              <>
                Compare transaction fees, compute budgets and submission logic
                across {rows.length} Solana repositories.
              </>
            ) : (
              <>
                Of {rows.length - sourceOnlyRows.length} transaction projects,{" "}
                <strong>{count("YES")} read V2 up to 8 KiB</strong> in the
                published tests.{" "}
                {large === 0
                  ? "None read 12 KiB."
                  : large === 1
                    ? "One reads 12 KiB."
                    : large + " read 12 KiB."}{" "}
                We score {sourceOnlyRows.length} programs and tools separately
                on source evidence.
              </>
            )}
          </p>
          <div className="hero-actions flex">
            <a href="#repositories">
              Browse repositories <span aria-hidden="true">↓</span>
            </a>
            {!paper && (
              <>
                <a href="/sync/">
                  Explore infrastructure <span aria-hidden="true">→</span>
                </a>
                <a href="#add-to-your-repo">
                  Add to your repo <span aria-hidden="true">↓</span>
                </a>
                <a href="#scoring">
                  How scoring works <span aria-hidden="true">↓</span>
                </a>
              </>
            )}
            <Methodology kind={kind} version={version} />
          </div>
        </div>
        <ReadinessMap rows={rows} />
      </div>
    </div>
  );
}
