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
  const pqNativeSource = sourceOnlyRows.filter((r) => r.score === 100).length;
  const txNoReader = rows.filter(
    (r) => r.runtime_status === "NO_READER" && !r.source_only,
  ).length;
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
                Do Solana projects read V2, the transaction format that carries
                post-quantum signatures? Of {rows.length} repositories,{" "}
                {count("YES")} do up to 8 KiB
                {count("PARTIAL") > 0 &&
                  `, ${count("PARTIAL")} do in part`} and {count("NO")} do not.
                {count("UNKNOWN") > 0 &&
                  ` ${count("UNKNOWN")} are unknown.`}{" "}
                The other {txNoReader} transaction-lifecycle repos have no
                standalone decoder yet, and {sourceOnlyRows.length} on-chain
                programs and tools are scored separately on source checks (
                {pqNativeSource} PQ-native at 100/100; {count("BLOCKED")} of the
                untested repos have a possible source blocker).{" "}
                {large === 0
                  ? "Nothing we tested reads 12 KiB."
                  : large === 1
                    ? "One reads 12 KiB, a size that Edgenet still refuses."
                    : `${large} read 12 KiB, a size that Edgenet still refuses.`}
              </>
            )}
          </p>
          <div className="hero-actions flex">
            <a href="#repositories">
              Browse repositories <span aria-hidden="true">↓</span>
            </a>
            {!paper && (
              <>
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
