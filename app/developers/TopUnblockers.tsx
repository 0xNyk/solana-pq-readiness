import { upstreamBlockers } from "../../lib/blockers";
import { guideLink } from "../../lib/site";
import styles from "./guide.module.css";

const ranked = upstreamBlockers.sharedFamilies
  .filter((f) => f.downstreamBlocked > 0)
  .sort(
    (a, b) =>
      b.downstreamBlocked - a.downstreamBlocked ||
      a.label.localeCompare(b.label),
  );

export default function TopUnblockers() {
  return (
    <section id="top-unblockers">
      <h2>Top unblockers</h2>
      <p>
        Start with the libraries that affect the most downstream repositories.
        Each count covers projects whose tested dependency read none of the V2
        fixtures. A stable fix still needs adoption and retesting.
      </p>
      {ranked.length ? (
        <ol className={styles.ranking}>
          {ranked.map((f) => (
            <li key={f.key}>
              <div className={styles.family}>
                <div>
                  {f.upstreamHref ? (
                    <a href={f.upstreamHref}>
                      <strong>{f.label}</strong>
                    </a>
                  ) : (
                    <strong>{f.label}</strong>
                  )}
                  <div className={styles.counts}>
                    {f.downstreamBlocked} downstream · {f.directFailed} direct{" "}
                    {f.directFailed === 1 ? "failure" : "failures"}
                  </div>
                </div>
                <div className={styles.actions}>
                  <a
                    href={`/sync/?family=${encodeURIComponent(f.key)}#dependency-graph`}
                  >
                    Trace releases
                  </a>
                  <a
                    href={`/?track=runtime&upstream=${encodeURIComponent(f.key)}#repositories`}
                  >
                    View all {f.totalBlocked} repos
                  </a>
                  {f.upstreamRepo && (
                    <a href={guideLink(f.upstreamRepo, "ci-check")}>
                      Generate workflow →
                    </a>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p>No shared libraries currently block downstream repositories.</p>
      )}
      <p>
        Snapshot {upstreamBlockers.generatedAt.slice(0, 10)} UTC ·{" "}
        <a href="/ecosystem/#upstream-blockers">
          See test evidence and version limits
        </a>
      </p>
    </section>
  );
}
