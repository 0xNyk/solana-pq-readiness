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
              payloads with zero backend, or dive into the six open-source Agave
              v5.0, formal proof, benchmark, and SDK repositories.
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
        </div>
      </section>
    </>
  );
}
