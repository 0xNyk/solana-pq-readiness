import type { Answer, Summary } from "../lib/audit";
import Methodology from "./Methodology";
import Icon from "./Icon";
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
            {paper ? (
              "Constellation Readiness"
            ) : (
              <>
                Solana PQ <br />
                Readiness Index
              </>
            )}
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
                We score {sourceOnlyRows.length} programs and tools on source
                code alone.
              </>
            )}
          </p>
          <div className="hero-actions">
            <a href="#repositories">
              Browse repositories <Icon path="M12 4v16m-6-6 6 6 6-6" />
            </a>
            {!paper && (
              <a href="/sync/">
                <span className={styles.fullLabel}>Explore infrastructure</span>
                <span className={styles.shortLabel}>Infrastructure</span>{" "}
                <Icon path="M4 12h16m-6-6 6 6-6 6" />
              </a>
            )}
          </div>
          <div className={styles.resources}>
            {!paper && (
              <>
                <a href="#add-to-your-repo">
                  <Icon path="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" />
                  Add to your repo
                </a>
                <a href="#scoring">
                  <Icon path="M4 19V9m8 10V4m8 15v-7" />
                  <span className={styles.fullLabel}>How scoring works</span>
                  <span className={styles.shortLabel}>Scoring</span>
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
