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

export default function ScoringExplainer() {
  return (
    <section
      id="scoring"
      className="con-scoring pq-scoring"
      aria-labelledby="pq-scoring-heading"
    >
      <h2 id="pq-scoring-heading">How PQ scoring works</h2>
      <p>
        Every repository is scored out of 100, where <strong>100/100</strong>{" "}
        means fully quantum ready across four layers: 50 points for static
        source checks, 20 for V2 8 KiB runtime tests, 10 for 12 KiB wire
        support, and 20 for verified PQ signing and verification.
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
                <code>@solana/kit</code>, a V2-capable SDK, or a Rust/Go
                post-quantum library instead of legacy{" "}
                <code>@solana/web3.js</code> v1.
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
            cap.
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
            pass. Currently {pqVerifiedCount}{" "}
            {pqVerifiedCount === 1 ? "repository earns" : "repositories earn"}{" "}
            these points, keeping 100/100 strictly reserved for full quantum
            readiness.
          </dd>
        </div>
      </dl>

      <p>
        Grades map total points to readiness tiers: <strong>Broad</strong>{" "}
        (80–100), <strong>Moderate</strong> (50–79), <strong>Limited</strong>{" "}
        (25–49) and <strong>Minimal</strong> (0–24). Projects marked{" "}
        <strong>No transaction reader</strong> have no raw transaction parser to
        test, so they stay scored out of 100 (up to 50 from source checks), show
        as <strong>Source strong</strong> at 40+ points with no failed checks (
        <strong>Source partial</strong> otherwise), and are left out of the
        reader average.
      </p>

      <div className="pq-scoring-links">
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
