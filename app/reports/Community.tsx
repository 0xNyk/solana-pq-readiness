import snapshot from "../../data/scoreboard.json";

const starkraftPr = [...snapshot.open_prs, ...snapshot.closed_prs].find(
  (pr) => pr.repo === "blueshift-gg/starkraft" && pr.number === 7,
);

export default function Community() {
  return (
    <>
      {" "}
      <section
        id="community-prototypes"
        className="replay-section cp-section"
        aria-labelledby="community-prototypes-heading"
      >
        <div className="replay-head cp-head">
          <div className="cp-head-copy">
            <div className="cp-eyebrow-row">
              <span className="cp-unscored-pill">UNSCORED</span>
              <span className="sim-eyebrow cp-eyebrow">
                COMMUNITY &amp; RESEARCH PROTOTYPES
              </span>
            </div>
            <h2 id="community-prototypes-heading">
              Community &amp; Research Prototypes
            </h2>
            <p className="sim-sub">
              The main readiness index scores production mainnet protocols,
              wallets, and SDKs only. This unscored section tracks early-stage
              PQ prototypes, off-chain verifiers, formal models, and conformance
              suites with explicit trust boundaries.
            </p>
          </div>
          <a
            className="cp-cta-pill"
            href="https://github.com/0xNyk/solana-pq-readiness/issues/new"
            target="_blank"
            rel="noopener noreferrer"
          >
            Submit via PR or Issue -&gt;
          </a>
        </div>

        <div className="cp-grid">
          <article className="cp-card">
            <div className="cp-card-top">
              <span className="cp-badge cp-badge-unscored">Unscored</span>
              <span className="cp-badge cp-badge-meta">Registry · Rust</span>
            </div>
            <h3 className="cp-card-title">
              <a
                href="https://github.com/Solizardking/pqai"
                target="_blank"
                rel="noopener noreferrer"
              >
                PQai
              </a>
            </h3>
            <div className="cp-repo-slug">Solizardking/pqai</div>
            <p className="cp-card-desc">
              Post-quantum key-commitment registry exploring a migration path
              toward PQ authorization for Solana applications.
            </p>
            <div className="cp-boundary">
              <span className="cp-boundary-label">Trust boundary</span>
              <p>
                Authority mutations use classical signatures. Experimental
                prototype; not deployed on-chain PQ enforcement.
              </p>
            </div>
            <div className="cp-companions">
              <span className="cp-companions-label">Companion repos</span>
              <ul className="cp-companion-list">
                <li>
                  <a
                    className="cp-link-pill"
                    href="https://github.com/Solizardking/pQ-verifier"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Solizardking/pQ-verifier
                  </a>
                  <span>
                    Off-chain RustCrypto ML-DSA-44 intent verifier
                    (experimental, unaudited).
                  </span>
                </li>
                <li>
                  <a
                    className="cp-link-pill"
                    href="https://github.com/Solizardking/PqRegistry-Lean-package"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Solizardking/PqRegistry-Lean-package
                  </a>
                  <span>
                    Dependency-free Lean 4 model of registry transitions and
                    encodings.
                  </span>
                </li>
              </ul>
            </div>
          </article>

          <article className="cp-card">
            <div className="cp-card-top">
              <span className="cp-badge cp-badge-unscored">Unscored</span>
              <span className="cp-badge cp-badge-meta">
                Vault Prototype · Rust
              </span>
            </div>
            <h3 className="cp-card-title">
              <a
                href="https://github.com/Solizardking/bunker-mode"
                target="_blank"
                rel="noopener noreferrer"
              >
                Bunker Mode
              </a>
            </h3>
            <div className="cp-repo-slug">Solizardking/bunker-mode</div>
            <p className="cp-card-desc">
              Unaudited 3-of-3 cold-storage vault prototype using Ed25519
              attesters (optional FN-DSA check), paired with a separate EdgeNet
              two-party ML-DSA-44 TxV2 co-signing demo.
            </p>
            <div
              className="cp-metrics"
              aria-label="Reported co-signing demo payload sizes"
            >
              <span className="cp-metric-chip">4,145 B partial</span>
              <span className="cp-metric-chip">7,814 B co-signed</span>
            </div>
            <div className="cp-boundary">
              <span className="cp-boundary-label">Trust boundary</span>
              <p>
                Unaudited vault; no ML-DSA or SLH-DSA on-chain enforcement.
                Co-signing sizes are simulation evidence only, not a confirmed
                tx or vault execution.
              </p>
            </div>
            <div className="cp-links">
              <a
                className="cp-link-pill"
                href="https://github.com/Solizardking/bunker-mode"
                target="_blank"
                rel="noopener noreferrer"
              >
                Repository
              </a>
              <a
                className="cp-link-pill"
                href="https://github.com/Solizardking/solana-pq-readiness/blob/ae8b36acc1463128f79541d6f859c48a905ee4b8/docs/PQAI-BUNKER-EVIDENCE.md"
                target="_blank"
                rel="noopener noreferrer"
              >
                Evidence packet
              </a>
            </div>
          </article>

          <article className="cp-card">
            <div className="cp-card-top">
              <span className="cp-badge cp-badge-unscored">Unscored</span>
              <span className="cp-badge cp-badge-meta">
                Conformance Suite · JS
              </span>
            </div>
            <h3 className="cp-card-title">
              <a
                href="https://github.com/SrMessiSOL/solana-txv2-conformance"
                target="_blank"
                rel="noopener noreferrer"
              >
                solana-txv2-conformance
              </a>
            </h3>
            <div className="cp-repo-slug">
              SrMessiSOL/solana-txv2-conformance
            </div>
            <p className="cp-card-desc">
              Edgenet and local Agave TxV2 conformance suite testing ordered IDs
              in mixed Legacy/v0/TxV2 blocks, execution status by ID, WebSocket
              reconnect confirmation retries, and Ed25519 vs ML-DSA-44
              Token-2022 fee epochs.
            </p>
            <div className="cp-boundary">
              <span className="cp-boundary-label">Scope boundary</span>
              <p>
                Recorded runs from Dec 19-20, 2026. Public Edgenet rejected
                ID-only block requests (-32602); local Agave passes do not
                establish public RPC support.
              </p>
            </div>
            <div className="cp-links">
              <a
                className="cp-link-pill"
                href="https://github.com/SrMessiSOL/solana-txv2-conformance"
                target="_blank"
                rel="noopener noreferrer"
              >
                Repository
              </a>
              <a
                className="cp-link-pill"
                href="https://srmessisol.github.io/solana-txv2-conformance/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Interactive dashboard
              </a>
            </div>
          </article>

          <article className="cp-card">
            <div className="cp-card-top">
              <span className="cp-badge cp-badge-unscored">Unscored</span>
              <span className="cp-badge cp-badge-meta">
                sBPF Arena · Merged PR #2
              </span>
            </div>
            <h3 className="cp-card-title">
              <a
                href="https://github.com/JoeStrangeQ/ratum-verify"
                target="_blank"
                rel="noopener noreferrer"
              >
                Ratum PQC &amp; sBPF Arena
              </a>
            </h3>
            <div className="cp-repo-slug">JoeStrangeQ/ratum-verify</div>
            <p className="cp-card-desc">
              Static sBPF bytecode scanner and live PQC Arena at ratum.xyz. PR
              #2 merged Dec 21, 2026, pinning solana-pq-recovery-vault and
              solana-pq-oracle-quorum as the first two 5/5 PQC-NATIVE entries
              with bit-for-bit Edgenet ELF SHA-256 verification.
            </p>
            <div
              className="cp-metrics"
              aria-label="Pinned Edgenet 5/5 PQC-NATIVE ELF sizes"
            >
              <span className="cp-metric-chip">19,592 B vault ELF</span>
              <span className="cp-metric-chip">38,536 B oracle ELF</span>
            </div>
            <div className="cp-boundary">
              <span className="cp-boundary-label">Verification boundary</span>
              <p>
                Click-to-audit fetches live Edgenet programdata via allowlisted
                RPC and checks ELF SHA-256 parity against ratum-bench/v1
                submissions.
              </p>
            </div>
            <div className="cp-links">
              <a
                className="cp-link-pill"
                href="https://github.com/JoeStrangeQ/ratum-verify/pull/2"
                target="_blank"
                rel="noopener noreferrer"
              >
                Merged PR #2
              </a>
              <a
                className="cp-link-pill"
                href="https://ratum.xyz/"
                target="_blank"
                rel="noopener noreferrer"
              >
                ratum.xyz Arena
              </a>
            </div>
          </article>

          <article className="cp-card">
            <div className="cp-card-top">
              <span className="cp-badge cp-badge-unscored">Unscored</span>
              <span className="cp-badge cp-badge-meta">
                Conformance Suite · Rust
              </span>
            </div>
            <h3 className="cp-card-title">
              <a
                href="https://github.com/0xNyk/simd-0772-verifier"
                target="_blank"
                rel="noopener noreferrer"
              >
                SIMD-0772 Verifier
              </a>
            </h3>
            <div className="cp-repo-slug">0xNyk/simd-0772-verifier</div>
            <p className="cp-card-desc">
              Standalone Rust (fips204 v0.4.6) ML-DSA-44 QUIC datagram verifier
              for an earlier SIMD-0772 draft, with seven interoperability cases.
              Version 0.2.0 follows the format merged on December 23.
            </p>
            <div
              className="cp-metrics"
              aria-label="Recorded SIMD-0772 verifier results"
            >
              <span className="cp-metric-chip">13/13 tests</span>
              <span className="cp-metric-chip">0 mismatches</span>
              <span className="cp-metric-chip">96.6 us/verify</span>
            </div>
            <div className="cp-boundary">
              <span className="cp-boundary-label">Verification boundary</span>
              <p>
                Recorded Dec 22, 2026 at 008d6ffe. All 13 tests passed in debug
                and release builds. 0 mismatches with the expected results in 7
                cases from qavvi, including late-proof-across-rotation: 10
                steps, 30 raw QUIC datagrams and 9 ML-DSA-44 verifies. These
                results are from before version 0.2.0. Off-chain suite only.
                Does not change scored repository results.
              </p>
            </div>
            <div className="cp-links">
              <a
                className="cp-link-pill"
                href="https://github.com/0xNyk/simd-0772-verifier"
                target="_blank"
                rel="noopener noreferrer"
              >
                Repository
              </a>
              <a
                className="cp-link-pill"
                href="https://github.com/0xNyk/simd-0772-verifier/actions/runs/50950464057"
                target="_blank"
                rel="noopener noreferrer"
              >
                CI run
              </a>
              <a
                className="cp-link-pill"
                href="https://github.com/solana-foundation/solana-improvement-documents/pull/772"
                target="_blank"
                rel="noopener noreferrer"
              >
                SIMD-0772 PR #772
              </a>
              <a
                className="cp-link-pill"
                href="/research/#simd-0772-verifier-receipt"
              >
                Dec 22 receipt
              </a>
            </div>
          </article>

          <article id="solana-txv2" className="cp-card">
            <div className="cp-card-top">
              <span className="cp-badge cp-badge-unscored">Unscored</span>
              <span className="cp-badge cp-badge-meta">Codec · TypeScript</span>
            </div>
            <h3 className="cp-card-title">
              <a
                href="https://github.com/0xNyk/solana-txv2"
                target="_blank"
                rel="noopener noreferrer"
              >
                solana-txv2
              </a>
            </h3>
            <div className="cp-repo-slug">0xNyk/solana-txv2</div>
            <p className="cp-card-desc">
              Reads and writes V2 transactions with ML-DSA-44 signers. One file
              with no dependencies, by the author of SolPQ.
            </p>
            <div className="cp-metrics" aria-label="Recorded codec results">
              <span className="cp-metric-chip">600,084 transactions</span>
              <span className="cp-metric-chip">0 differences</span>
            </div>
            <div className="cp-boundary">
              <span className="cp-boundary-label">Verification boundary</span>
              <p>
                Recorded Dec 24, 2026 at 22fbabf. On random and damaged
                transactions it gave the same answer as the two Rust parsers
                that Agave’s V2 pull request uses, with the network’s limits
                added. It does not verify signatures and has not been audited.
              </p>
            </div>
            <div className="cp-links">
              <a
                className="cp-link-pill"
                href="https://github.com/0xNyk/solana-txv2"
                target="_blank"
                rel="noopener noreferrer"
              >
                Repository
              </a>
              <a
                className="cp-link-pill"
                href="https://github.com/0xNyk/solana-txv2#how-it-is-tested"
                target="_blank"
                rel="noopener noreferrer"
              >
                How it is tested
              </a>
            </div>
          </article>

          <article id="starkraft" className="cp-card">
            <div className="cp-card-top">
              <span className="cp-badge cp-badge-unscored">Unscored</span>
              <span className="cp-badge cp-badge-meta">
                Key migration · Rust
              </span>
            </div>
            <h3 className="cp-card-title">
              <a
                href="https://github.com/blueshift-gg/starkraft"
                target="_blank"
                rel="noopener noreferrer"
              >
                Starkraft
              </a>
            </h3>
            <div className="cp-repo-slug">blueshift-gg/starkraft</div>
            <p className="cp-card-desc">
              A wallet owner can prove knowledge of the original 32-byte Ed25519
              seed without revealing it. Starkraft verifies the proof on Solana
              and records a post-quantum key commitment for that wallet.
            </p>
            <div className="cp-boundary">
              <span className="cp-boundary-label">Trust boundary</span>
              <p>
                Experimental and unaudited. A registry entry records the
                intended migration. Moving funds requires separate support from
                the wallet or program that controls them.
              </p>
            </div>
            {starkraftPr && (
              <div className="cp-companions">
                <span className="cp-companions-label">Verifier changes</span>
                <a
                  className="cp-link-pill"
                  href={starkraftPr.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  PR #{starkraftPr.number} · {starkraftPr.status.toLowerCase()}
                </a>
                <p className="cp-card-desc">
                  Checks that verification consumes the entire proof before the
                  program issues a receipt.
                </p>
              </div>
            )}
            <div className="cp-links">
              <a className="cp-link-pill" href="#wallet-recovery">
                Compare recovery paths
              </a>
              <a
                className="cp-link-pill"
                href="https://github.com/blueshift-gg/starkraft/blob/master/SECURITY.md"
                target="_blank"
                rel="noopener noreferrer"
              >
                Security model
              </a>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
