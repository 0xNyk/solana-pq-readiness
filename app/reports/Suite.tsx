const projects = [
  {
    name: "solana-pq-sdk-stack",
    kind: "TypeScript SDKs",
    text: "Wallet, sign-in and Anchor prototypes behind the wallet demo. Not published on npm.",
  },
  {
    name: "solana-pq-wallet-bench",
    kind: "Benchmark",
    text: "Time and memory for signing with ML-DSA-44 in native Rust, WebAssembly, JavaScript and on Cortex-M4.",
  },
  {
    name: "solana-pq-tpu-bench",
    kind: "Benchmark",
    text: "Receiving, checking and packing transactions of 8 KiB and 12 KiB in a validator.",
  },
  {
    name: "solana-pq-vote-aggregation-bench",
    kind: "Benchmark",
    text: "Checking the ML-DSA-44 votes of SIMD-0772 one by one, compared with published proof systems that aggregate them.",
  },
  {
    name: "solana-pq-recovery-vault",
    kind: "Edgenet program",
    text: "A vault with an Ed25519 key for spending and hash-based one-time keys for recovery.",
  },
  {
    name: "solana-pq-oracle-quorum",
    kind: "Edgenet program",
    text: "Checks hash-based signatures from a 3-of-5 oracle group and a 13-of-19 bridge guardian group.",
  },
  {
    name: "solana-pq-multisig-treasury",
    kind: "Edgenet program",
    text: "A multisig treasury with up to five members who sign with hash-based one-time keys.",
  },
];

export default function Suite() {
  return (
    <section
      id="engineering-suite"
      className="pq-suite-banner"
      aria-labelledby="engineering-suite-heading"
    >
      <div className="pq-suite-header">
        <div className="pq-suite-main">
          <h2 id="engineering-suite-heading">
            Wallet demo and engineering tools
          </h2>
          <p>
            Generate an ML-DSA-44 wallet, derive off-curve addresses and inspect
            a V2 transaction in your browser. The author of this index also
            wrote the repositories below. They are unaudited experiments that
            nobody else has reviewed, and they do not affect any score.
          </p>
        </div>
        <div className="pq-suite-actions">
          <a className="pq-btn-primary" href="/demo/">
            Open wallet demo
          </a>
        </div>
      </div>
      <div className="pq-suite-repos">
        {projects.map(({ name, kind, text }) => (
          <a
            key={name}
            className="pq-repo-card"
            href={"https://github.com/0xNyk/" + name}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="pq-repo-top">
              <span className="pq-repo-tag">{kind}</span>
              <span className="pq-repo-arrow" aria-hidden="true">
                &#8599;
              </span>
            </span>
            <strong className="pq-repo-name">{name}</strong>
            <span className="pq-repo-desc">{text}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
