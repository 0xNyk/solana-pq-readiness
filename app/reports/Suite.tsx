export default function Suite() {
  return (
    <>
      {" "}
      <section
        id="engineering-suite"
        className="pq-suite-banner"
        aria-label="Live PQ Workbench and Open-Source Engineering Suite"
      >
        <div className="pq-suite-header">
          <div className="pq-suite-main">
            <div className="pq-suite-eyebrow">
              Live Browser Workbench + Open-Source Engineering Suite
            </div>
            <h2>
              Try FIPS 204 ML-DSA-44 &amp; SIMD-0759 TxV2 Live in Your Browser
            </h2>
            <p>
              Generate real ML-DSA-44 wallets, derive off-curve PDAs and ATAs,
              verify SIWS-PQ, and inspect byte-exact SIMD-0759 TxV2 wire
              payloads with zero backend, or dive into the twelve open-source Agave
              v5.0, live Edgenet sBPF v3, formal proof, benchmark, and SDK
              repositories.
            </p>
          </div>
          <div className="pq-suite-actions">
            <a className="pq-btn-primary" href="/demo/">
              <span>Launch PQ Wallet Demo</span>
              <svg
                width="15"
                height="15"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          </div>
        </div>
        <div className="pq-suite-repos">
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-qday-simulator"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 1 · Q-Day Cutover</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">
              0xNyk/solana-qday-simulator
            </strong>
            <span className="pq-repo-desc">
              Live Agave v5.0 Q-Day cutover simulator, two-stage DoS-safe
              recovery SigVerify, and SIMD-0782.
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-witness-dos"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 2 · Witness Separation</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">
              0xNyk/solana-pq-witness-dos
            </strong>
            <span className="pq-repo-desc">
              ML-DSA-44 shred starvation benchmark (13.1% CU saturation),
              witness separation patch, and SIMD-0781.
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-sdk-stack"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 3 · TypeScript SDKs</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">0xNyk/solana-pq-sdk-stack</strong>
            <span className="pq-repo-desc">
              @solana/wallet-standard-pq, @solana/siws-pq, @solana/anchor-pq
              (TxV2 + off-curve ATAs), and /demo/.
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-pubkey-dedup"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 4 · Pubkey Dedup</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">
              0xNyk/solana-pq-pubkey-dedup
            </strong>
            <span className="pq-repo-desc">
              Slot-scoped PQ pubkey dedup crate: 48.8% repeat signers, 55.9%
              Turbine bandwidth drop on 28 mainnet slots.
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-benchmarks"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 5 · Mainnet Benchmarks</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">0xNyk/solana-pq-benchmarks</strong>
            <span className="pq-repo-desc">
              Mainnet 200ms slot and Turbine FEC PQ benchmark suite, FN-DSA-512
              SigVerify, and 1,000-tx DeFi replay.
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-formal-proofs"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 6 · Lean 4 Proofs</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">
              0xNyk/solana-pq-formal-proofs
            </strong>
            <span className="pq-repo-desc">
              42 machine-checked Lean 4 theorems (0 sorry) proving SIMD-0781
              fees, dedup, Q-Day cutover, and 12 KiB bounds.
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-tpu-bench"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 7 · TPU/QUIC Ingress</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">0xNyk/solana-pq-tpu-bench</strong>
            <span className="pq-repo-desc">
              4-suite Rust TPU QUIC, PacketAccumulator, version-first SigVerify,
              and 200 ms slot shred-packing benchmark for 8 KiB vs 12 KiB.
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-wallet-bench"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 8 · Wallet Signing</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">
              0xNyk/solana-pq-wallet-bench
            </strong>
            <span className="pq-repo-desc">
              4-tier PQ wallet-signing benchmark across Native Rust, Browser
              WASM, Pure JS (@noble), and Cortex-M4 hardware wallets.
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-recovery-vault"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 9 · Live Edgenet Vault</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">
              0xNyk/solana-pq-recovery-vault
            </strong>
            <span className="pq-repo-desc">
              Live Edgenet sBPF v3 PQ Recovery Vault (19,592 B, 479 CU hot /
              43,950 CU cold WOTS+, 9 Lean 4 proofs, 5/5 PQC-NATIVE on
              ratum.xyz).
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-oracle-quorum"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">
                Track 10 · Live Edgenet Oracles
              </span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">
              0xNyk/solana-pq-oracle-quorum
            </strong>
            <span className="pq-repo-desc">
              Live Edgenet sBPF v3 Pyth 3-of-5 (153,672 CU in 1 TxV2) + Wormhole
              13-of-19 (669,361 CU) WOTS+ verifier (38,536 B, 8 Lean 4 proofs,
              5/5 PQC-NATIVE).
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-vote-aggregation-bench"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">Track 11 · Vote Aggregation</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">
              0xNyk/solana-pq-vote-aggregation-bench
            </strong>
            <span className="pq-repo-desc">
              SIMD-0772 ML-DSA-44 quorum verifier (2.882 ms p50 for N=650, 1.44%
              of a 200 ms slot) vs 5 CPU PQ STARK/SNARK aggregators (617 to
              2,680 ms).
            </span>
          </a>
          <a
            className="pq-repo-card"
            href="https://github.com/0xNyk/solana-pq-multisig-treasury"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="pq-repo-top">
              <span className="pq-repo-tag">
                Track 12 · Live Edgenet Multisig
              </span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </div>
            <strong className="pq-repo-name">
              0xNyk/solana-pq-multisig-treasury
            </strong>
            <span className="pq-repo-desc">
              Live Edgenet sBPF v3 2-of-3 (73,882 CU, 1,568 B) and 3-of-5
              (179,533 CU, 2,226 B) WOTS+ multisig treasury (32,048 B, 12 Lean 4
              proofs, 5/5 PQC-NATIVE).
            </span>
          </a>
        </div>
      </section>
    </>
  );
}
