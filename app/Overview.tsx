import { Start } from "./Start";
import type { Summary } from "../lib/audit";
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
  const passed = rows.filter((r) => r.runtime_status === "PASSED").length;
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
              Check post-quantum support across {rows.length} Solana
              repositories.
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
                <a
                  className={styles.evidence}
                  href="/?track=runtime&runtime=PASSED#repositories"
                >
                  {passed} of {rows.length - sourceOnlyRows.length} transaction
                  projects
                </a>{" "}
                passed the V2 tests through 8 KiB.{" "}
                {large === 1 ? "One reads 12 KiB." : large + " read 12 KiB."}{" "}
                <a
                  className={styles.evidence}
                  href="/?track=source#repositories"
                >
                  {sourceOnlyRows.length} programs and tools
                </a>{" "}
                have separate source checks.
              </>
            )}
          </p>
          {paper ? (
            <div className="hero-actions">
              <a href="#repositories">
                Browse repositories <Icon path="M12 4v16m-6-6 6 6 6-6" />
              </a>
            </div>
          ) : (
            <Start rows={rows} />
          )}
          <div className={styles.resources}>
            {!paper && (
              <>
                <a href="/sync/">
                  <Icon path="M5 5h14v14H5zM5 12h14M12 5v14" />
                  Infrastructure
                </a>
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
