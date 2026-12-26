import { audit } from "../lib/reports";
import { source } from "../lib/site";

const segments = [
  { key: "source", points: 50, label: "Source" },
  { key: "v2", points: 20, label: "V2 8 KiB" },
  { key: "kib12", points: 10, label: "12 KiB" },
  { key: "pq", points: 20, label: "PQ Signing" },
] as const;

const pqVerifiedCount = audit.repos.filter(
  (r) => (r.pq_runtime_points ?? 0) > 0,
).length;
const sourceOnly = audit.source_only_summary;

export default function ScoringExplainer() {
  return (
    <section
      id="scoring"
      className="con-scoring pq-scoring"
      aria-labelledby="pq-scoring-heading"
    >
      <h2 id="pq-scoring-heading">How PQ scoring works</h2>
      <p>
        SolPQ uses a Lean-verified <strong>two-track</strong> 100-point model so
        transaction-handling infrastructure is never inflated by passive
        programs, and PQ-native programs are never capped at 50/100.
      </p>

      <h3 className="pq-track-heading">
        Track 1 — Transaction-handling repositories (50 / 20 / 10 / 20 = 100)
      </h3>
      <p>
        Validators, wallets, signers, SDKs, explorers, indexers, and
        transaction-lifecycle repositories are scored out of 100, where{" "}
        <strong>100/100</strong> means full quantum readiness across four
        layers: 50 points for static source checks, 20 for V2 8 KiB runtime
        tests, 10 for 12 KiB wire support, and 20 for verified PQ signing and
        verification.
      </p>

      <div className="pq-score-breakdown">
        <div
          className="pq-score-bar"
          role="img"
          aria-label="100-point score breakdown: 50 points static source checks, 20 points V2 8 KiB runtime test, 10 points 12 KiB wire support, 20 points verified PQ signing and verification"
        >
          {segments.map((seg) => (
            <span
              key={seg.key}
              className={`pq-seg pq-seg-${seg.key}`}
              style={{ flex: seg.points }}
            />
          ))}
        </div>
        <ol className="pq-score-legend">
          {segments.map((seg) => (
            <li key={seg.key}>
              <span
                className={`pq-swatch pq-seg-${seg.key}`}
                aria-hidden="true"
              />
              <span className="pq-seg-pts">{seg.points}</span>{" "}
              <span className="pq-seg-name">{seg.label}</span>
            </li>
          ))}
        </ol>
      </div>

      <dl>
        <div>
          <dt>
            Static source checks
            <span className="pq-layer-pts">Up to 50 pts</span>
          </dt>
          <dd>
            Five checks worth 10 points each (<code>PASS</code> = 10,{" "}
            <code>PARTIAL</code> = 5, <code>FAIL</code> = 0):
            <ul className="pq-check-list">
              <li>
                <strong>Off-curve ML-DSA-44 PDA / ATA support</strong> — allows
                off-curve owners when deriving token accounts.
              </li>
              <li>
                <strong>Transaction size limits (1,232 B and 4,096 B)</strong> —
                no unresolved legacy wire caps that reject larger V2
                transactions.
              </li>
              <li>
                <strong>Post-quantum signature abstraction</strong> — full 10
                points require positive PQ primitives (<code>ML-DSA</code>,{" "}
                <code>Falcon</code>, etc.) <em>and</em> no hardcoded 64-byte
                signature sizes. Avoiding classical Ed25519 coupling alone earns
                5 points, so zero-PQ repositories cap at 45/50.
              </li>
              <li>
                <strong>TxV2 header priority fee and CU config</strong> —
                supports TxV2 config fields rather than legacy compute-budget
                instructions alone.
              </li>
              <li>
                <strong>Web3.js v2+ / @solana/kit usage</strong> — uses{" "}
                <code>@solana/kit</code>, a V2-capable SDK, or a PQ library
                instead of legacy <code>@solana/web3.js</code> v1. Pure non-JS
                repositories with no JS manifest or legacy web3.js calls pass
                without penalty.
              </li>
            </ul>
          </dd>
        </div>

        <div>
          <dt>
            V2 8 KiB runtime test
            <span className="pq-layer-pts">+20 pts</span>
          </dt>
          <dd>
            A stable build must pass every valid Edgenet V2 wire fixture (at
            least 4 fixtures, with SDK decoders round-tripping byte for byte).
            Reading none of the V2 fixtures — or relying on an upstream library
            that reads none — caps the total score at <strong>30/100</strong>.
            Untested transaction-lifecycle repositories with no standalone wire
            decoder stay capped at <strong>50/100</strong> until runtime
            decoding is verified.
          </dd>
        </div>

        <div>
          <dt>
            12 KiB wire support
            <span className="pq-layer-pts">+10 pts</span>
          </dt>
          <dd>
            Earned when a stable build passes the 12,288 B boundary probes
            alongside a full V2 8 KiB pass and has no validator or client 8 KiB
            cap. Without 12 KiB support, Track 1 caps at <strong>90/100</strong>
            .
          </dd>
        </div>

        <div>
          <dt>
            Verified PQ signing &amp; verification
            <span className="pq-layer-pts">+20 pts</span>
          </dt>
          <dd>
            Reserved for end-to-end ML-DSA or other post-quantum signing and
            verification tests on a stable release alongside a full V2 8 KiB
            pass. Without PQ runtime proof, Track 1 caps at{" "}
            <strong>80/100</strong>. Currently {pqVerifiedCount}{" "}
            {pqVerifiedCount === 1 ? "repository earns" : "repositories earn"}{" "}
            these points, keeping 100/100 strictly reserved for full quantum
            readiness.
          </dd>
        </div>
      </dl>

      <div className="pq-track2-box">
        <h3 className="pq-track-heading">
          Track 2 — Programs, IDLs &amp; frameworks with no wire reader (
          {sourceOnly.total} repos · source checks = 100)
        </h3>
        <p>
          On-chain programs, IDLs, fuzzers, and program frameworks never parse
          raw wire transactions. Instead of capping them at 50/100, Track 2
          scores their five applicable source checks out of 100 (
          <code>PASS</code> = 20, <code>PARTIAL</code> = 10, <code>FAIL</code> =
          0):
        </p>
        <ul className="pq-check-list">
          <li>
            <strong>100/100 (PQ-native source)</strong> — 5/5 checks passing
            with post-quantum cryptography and zero breakage (currently{" "}
            {sourceOnly.pq_native_count} repositories).
          </li>
          <li>
            <strong>90/100 (Source clean)</strong> — zero breakage across all
            checks without PQ crypto primitives ({sourceOnly.clean_count} of{" "}
            {sourceOnly.total} repositories score 80+ with no failures).
          </li>
          <li>
            <strong>≤ 60/100 (Breakage-FAIL cap)</strong> — any{" "}
            <code>FAIL</code> in <code>off_curve</code>, <code>wire_limit</code>
            , or <code>crypto_assumptions</code> caps a Track 2 score at{" "}
            <strong>60/100</strong> in Lean.
          </li>
          <li>
            <strong>Separate headline &amp; ranking</strong> — Track 2
            repositories are excluded from the transaction-handling average (
            <strong>{audit.avg_score}/100</strong> unweighted,{" "}
            <strong>{audit.star_weighted_avg_score}/100</strong> star-weighted)
            and always grouped after Track 1 in the default table view.
          </li>
        </ul>
      </div>

      <p>
        Track 1 grades map total points to readiness tiers:{" "}
        <strong>Broad</strong> (80–100), <strong>Moderate</strong> (50–79),{" "}
        <strong>Limited</strong> (25–49) and <strong>Minimal</strong> (0–24).
        Untested transaction-lifecycle repositories show as{" "}
        <strong>Source strong</strong> at 40+ points with no failed checks (
        <strong>Source partial</strong> otherwise) and are left out of the
        tested reader average.
      </p>

      <div className="pq-scoring-links">
        <a href="/?track=runtime#repositories">Filter Track 1 repos</a>
        <a href="/?track=source#repositories">Filter Track 2 repos</a>
        <a href={source + "/blob/main/verification/Scores.lean"}>
          Lean formal proofs
        </a>
        <a href="/transactions/#sdk-tests">SDK runtime tests</a>
        <a href="/transactions/#wire-boundaries">12 KiB wire probes</a>
        <a href="/ecosystem/#upstream-blockers">Upstream blockers</a>
        <a href="/developers/#local-check">Check a local branch</a>
      </div>
    </section>
  );
}
