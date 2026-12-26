import { upstreamBlockers } from "../../lib/blockers";
import TableScroll from "../TableScroll";
import styles from "../UpstreamBlockers.module.css";
import Kpi from "./Kpi";

const boundaryAction: Record<string, string> = {
  check: "size check refuses",
  read: "read/decode fails",
  write: "write fails",
  changed: "bytes change",
  "wrong format": "wrong format",
};

function RepoSlug({ repo }: { repo: string }) {
  const slash = repo.indexOf("/");
  if (slash === -1) return <>{repo}</>;
  return (
    <>
      {repo.slice(0, slash + 1)}
      <wbr />
      {repo.slice(slash + 1)}
    </>
  );
}

const {
  generatedAt,
  boundariesTestedAt,
  totalBlockedRepos,
  totalDirectFailed,
  totalDownstreamBlocked,
  totalHiddenSourcePoints,
  topUpstreamsBlockedRepos,
  topUpstreamsSharePct,
  topUpstreamsHiddenSourcePoints,
  sharedFamilies,
  standaloneFamilies,
  previewCliffList,
  v1LockedRepos,
} = upstreamBlockers;

const standaloneDirect = standaloneFamilies.reduce(
  (sum, f) => sum + f.directFailed,
  0,
);
const standaloneDownstream = standaloneFamilies.reduce(
  (sum, f) => sum + f.downstreamBlocked,
  0,
);
const standaloneStars = standaloneFamilies.reduce(
  (sum, f) => sum + f.totalStars,
  0,
);
const standaloneHidden = standaloneFamilies.reduce(
  (sum, f) => sum + f.hiddenSourcePoints,
  0,
);
const standaloneExamples = standaloneFamilies
  .slice(0, 4)
  .flatMap((f) => f.examples.slice(0, 1));

const visibleV1Locks = v1LockedRepos.slice(0, 5);
const remainingV1Locks = v1LockedRepos.slice(5);
const minCliffBytes = previewCliffList.length
  ? Math.min(...previewCliffList.map((c) => c.firstFailBytes))
  : null;

export default function UpstreamBlockers() {
  return (
    <section
      id="upstream-blockers"
      className="report-section replay-section bench-section"
      aria-labelledby="upstream-blockers-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            Snapshot {generatedAt.slice(0, 10)} UTC · {totalBlockedRepos}{" "}
            blocked reader repos
          </div>
          <h2 id="upstream-blockers-heading">
            Which upstream libraries block the most repositories?
          </h2>
          <p className="sim-sub">
            {topUpstreamsBlockedRepos} of {totalBlockedRepos} blocked
            transaction-reading repositories ({topUpstreamsSharePct}%) trace to{" "}
            {sharedFamilies.length} shared upstream libraries. Shipping stable
            V2 readers in those packages unlocks the majority of downstream
            repos and reveals {topUpstreamsHiddenSourcePoints} of the{" "}
            {totalHiddenSourcePoints} already-earned source points currently
            hidden under the 30/100 V2 read ceiling.
          </p>
        </div>
        <div className={styles.headActions}>
          <a
            className="replay-repo-btn"
            href="/?track=runtime&upstream=all#repositories"
          >
            Filter in index →
          </a>
          <a className="replay-repo-btn" href="/developers/#top-unblockers">
            Top unblockers
          </a>
          <a className="replay-repo-btn" href="/transactions/#sdk-tests">
            SDK runtime tests
          </a>
        </div>
      </div>

      <div className="replay-kpis">
        <Kpi
          label="Blocked reader repos"
          value={totalBlockedRepos}
          tone="is-red"
        >
          {totalDirectFailed} direct failed tests · {totalDownstreamBlocked}{" "}
          downstream library dependents
        </Kpi>
        <Kpi
          label={`Top ${sharedFamilies.length} upstream share`}
          value={`${topUpstreamsSharePct}%`}
          tone="is-gold"
        >
          {topUpstreamsBlockedRepos} of {totalBlockedRepos} blocked repos share
          an upstream parser
        </Kpi>
        <Kpi
          label="Hidden source points"
          value={`+${totalHiddenSourcePoints}`}
          tone="is-gold"
        >
          Source points above 30/100 capped until V2 reads pass
        </Kpi>
        <Kpi label="Explicit v1 / legacy locks" value={v1LockedRepos.length}>
          Repos that also need repo-side protocol or RPC updates
        </Kpi>
      </div>

      <TableScroll>
        <table
          className="replay-table bench-table"
          aria-label="Upstream libraries blocking V2 transaction readiness"
        >
          <thead>
            <tr>
              <th scope="col">Upstream library</th>
              <th scope="col" className="num">
                Blocked repos
              </th>
              <th scope="col" className="num">
                Combined stars
              </th>
              <th scope="col" className="num">
                Hidden source pts
              </th>
              <th scope="col">Current blocker / preview cliff</th>
              <th scope="col">Top affected repos</th>
            </tr>
          </thead>
          <tbody>
            {sharedFamilies.map((family) => {
              const extraPackages = family.packages.filter(
                (p) => p !== family.key && p !== family.label,
              );
              return (
                <tr key={family.key}>
                  <td className={styles.upstreamCell}>
                    <strong className={styles.familyTitle}>
                      {family.label}
                    </strong>
                    {family.upstreamRepo && family.upstreamHref && (
                      <a
                        className={styles.upstreamLink}
                        href={family.upstreamHref}
                      >
                        <RepoSlug repo={family.upstreamRepo} />
                      </a>
                    )}
                    {extraPackages.length > 0 && (
                      <small className={styles.subpackages}>
                        incl. {extraPackages.join(", ")}
                      </small>
                    )}
                    <a
                      className={styles.filterLink}
                      href={`/?track=runtime&upstream=${encodeURIComponent(family.key)}#repositories`}
                    >
                      Filter in index →
                    </a>
                  </td>
                  <td className="num">
                    <strong>{family.totalBlocked}</strong>
                    <small className={styles.countSplit}>
                      {family.directFailed} direct · {family.downstreamBlocked}{" "}
                      downstream
                    </small>
                  </td>
                  <td className="num">
                    {family.totalStars.toLocaleString("en-US")}
                  </td>
                  <td className="num">
                    <span
                      className={
                        family.hiddenSourcePoints > 0
                          ? styles.hiddenPts
                          : undefined
                      }
                    >
                      {family.hiddenSourcePoints > 0
                        ? `+${family.hiddenSourcePoints}`
                        : "0"}
                    </span>
                  </td>
                  <td>
                    <div className={styles.blockerDetail}>
                      {family.previewCliff ? (
                        <>
                          <span className="tag-gold">
                            Preview cliff at{" "}
                            {family.previewCliff.firstFailBytes.toLocaleString(
                              "en-US",
                            )}{" "}
                            B
                          </span>
                          <p className={styles.blockerNote}>
                            Stable {family.stableVersion ?? "release"} reads 0
                            V2 fixtures; preview{" "}
                            <code>{family.previewCliff.version}</code> passes up
                            to{" "}
                            {family.previewCliff.maxExactBytes.toLocaleString(
                              "en-US",
                            )}{" "}
                            B then{" "}
                            {boundaryAction[
                              family.previewCliff.firstFailBoundary
                            ] ?? family.previewCliff.firstFailBoundary}{" "}
                            at{" "}
                            {family.previewCliff.firstFailBytes.toLocaleString(
                              "en-US",
                            )}{" "}
                            B.
                          </p>
                        </>
                      ) : (
                        <>
                          <span className="tag-red">No stable V2 reader</span>
                          <p className={styles.blockerNote}>
                            Stable {family.stableVersion ?? "release"} reads 0
                            V2 fixtures; no V2 preview passes the wire suite
                            yet.
                          </p>
                        </>
                      )}
                    </div>
                  </td>
                  <td>
                    <ul className={styles.examplesList}>
                      {family.examples.map((ex) => (
                        <li key={ex.repo}>
                          <a href={ex.href}>
                            <RepoSlug repo={ex.repo} />
                          </a>
                          <span className={styles.exampleStars}>
                            {ex.stars.toLocaleString("en-US")} ★
                          </span>
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              );
            })}

            {standaloneFamilies.length > 0 && (
              <tr>
                <td className={styles.upstreamCell}>
                  <strong className={styles.familyTitle}>
                    Project-specific &amp; individually tested packages
                  </strong>
                  <small className={styles.subpackages}>
                    {standaloneFamilies.length} distinct tested packages
                  </small>
                  <a
                    className={styles.filterLink}
                    href="/?track=runtime&upstream=standalone#repositories"
                  >
                    Filter in index →
                  </a>
                </td>
                <td className="num">
                  <strong>{standaloneFamilies.length}</strong>
                  <small className={styles.countSplit}>
                    {standaloneDirect} direct · {standaloneDownstream}{" "}
                    downstream
                  </small>
                </td>
                <td className="num">
                  {standaloneStars.toLocaleString("en-US")}
                </td>
                <td className="num">
                  <span
                    className={
                      standaloneHidden > 0 ? styles.hiddenPts : undefined
                    }
                  >
                    {standaloneHidden > 0 ? `+${standaloneHidden}` : "0"}
                  </span>
                </td>
                <td>
                  <div className={styles.blockerDetail}>
                    <span className="tag-neutral">Tested individually</span>
                    <p className={styles.blockerNote}>
                      Grouped by tested runtime package—includes project-owned
                      decoders and directly tested SDK wrappers (some wrapping{" "}
                      <code>@solana/web3.js</code> or <code>@solana/kit</code>)
                      that read 0 V2 fixtures.
                    </p>
                  </div>
                </td>
                <td>
                  <ul className={styles.examplesList}>
                    {standaloneExamples.map((ex) => (
                      <li key={ex.repo}>
                        <a href={ex.href}>
                          <RepoSlug repo={ex.repo} />
                        </a>
                        <span className={styles.exampleStars}>
                          {ex.stars.toLocaleString("en-US")} ★
                        </span>
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </TableScroll>

      <div className={styles.callouts}>
        {previewCliffList.length > 0 && minCliffBytes !== null && (
          <div className={`${styles.callout} ${styles.calloutWarn}`}>
            <div className={styles.calloutHead}>
              <h3>
                The {minCliffBytes.toLocaleString("en-US")} B cliff in
                experimental previews
              </h3>
              <span className="tag-gold">
                Tested {boundariesTestedAt.slice(0, 10)}
              </span>
            </div>
            <p className={styles.calloutBody}>
              Experimental {previewCliffList.length === 1 ? "build" : "builds"}{" "}
              for {previewCliffList.length}{" "}
              {previewCliffList.length === 1 ? "SDK" : "SDKs"} already
              round-trip Edgenet V2 fixtures up to 8,192 B, but{" "}
              {previewCliffList.length === 1 ? "it stops" : "each stops"} above
              that limit—well below the 12,288 B <code>SIMD-0791</code> target:
            </p>
            <ul className={styles.cliffList}>
              {previewCliffList.map((cliff) => (
                <li key={cliff.sdk} className={styles.cliffItem}>
                  <strong>{cliff.sdk}</strong> <code>{cliff.version}</code> —
                  exact up to {cliff.maxExactBytes.toLocaleString("en-US")} B;{" "}
                  {boundaryAction[cliff.firstFailBoundary] ??
                    cliff.firstFailBoundary}{" "}
                  at{" "}
                  <strong>
                    {cliff.firstFailBytes.toLocaleString("en-US")} B
                  </strong>
                  {cliff.failsAt12288 ? " and at 12,288 B." : "."}
                </li>
              ))}
            </ul>
            <p className={styles.calloutBody}>
              Edgenet currently caps V2 transactions at 8,192 B, which fits up
              to two ML-DSA-44 signers. Three-signer multisigs and larger
              payloads cross 8,193 B and require the 12,288 B limit in{" "}
              <code>SIMD-0791</code>.
            </p>
            <a
              className={styles.calloutLink}
              href="/transactions/#wire-boundaries"
            >
              Inspect 12 KiB wire boundary probes
            </a>
          </div>
        )}

        <div className={styles.callout}>
          <div className={styles.calloutHead}>
            <h3>
              Explicit v1 / legacy protocol &amp; RPC locks (
              {v1LockedRepos.length})
            </h3>
            <span className="tag-neutral">Needs repo-side fix</span>
          </div>
          <p className={styles.calloutBody}>
            Upgrading an upstream SDK alone will not unlock these{" "}
            {v1LockedRepos.length} repositories because their own RPC requests,
            packet guards, or decoders explicitly cap transactions at legacy,
            v0, or v1.
          </p>
          <ul className={styles.lockList}>
            {visibleV1Locks.map((item) => (
              <li key={item.repo} className={styles.lockItem}>
                <div className={styles.lockTop}>
                  <a href={item.href}>
                    <RepoSlug repo={item.repo} />
                  </a>
                  <span className="tag-muted">{item.label}</span>
                </div>
                <span className={styles.lockReason}>{item.reason}</span>
              </li>
            ))}
          </ul>
          {remainingV1Locks.length > 0 && (
            <details className={styles.lockMore}>
              <summary>
                Show all {v1LockedRepos.length} v1-locked repositories (+
                {remainingV1Locks.length} more)
              </summary>
              <ul className={`${styles.lockList} ${styles.lockMoreList}`}>
                {remainingV1Locks.map((item) => (
                  <li key={item.repo} className={styles.lockItem}>
                    <div className={styles.lockTop}>
                      <a href={item.href}>
                        <RepoSlug repo={item.repo} />
                      </a>
                      <span className="tag-muted">{item.label}</span>
                    </div>
                    <span className={styles.lockReason}>{item.reason}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <a
            className={styles.calloutLink}
            href="/?track=runtime&runtime=LIBRARY#repositories"
          >
            Filter library-blocked →
          </a>
        </div>
      </div>

      <p className="replay-footnote">
        Counts include every reader-bearing repository in the snapshot with
        either a failed direct V2 runtime test ({totalDirectFailed}) or a
        downstream library test reading zero V2 fixtures (
        {totalDownstreamBlocked}), grouped by tested runtime package (
        <code>runtime_evidence.package</code> or{" "}
        <code>library_test.package</code>) with zero overlap. Directly tested
        SDK wrappers appear under their own tested package rather than being
        inferred into an upstream family. Repositories marked “No transaction
        reader” are excluded. Hidden source points equal{" "}
        <code>max(0, source_points − score)</code> for each capped repository.
      </p>
    </section>
  );
}
