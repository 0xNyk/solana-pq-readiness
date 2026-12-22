const crossChainRows = [
  {
    network: "Solana",
    status: "Edgenet live",
    statusClass: "tag-gold",
    timeline:
      "Asset security target Mar 31, 2027; consensus target end of 2027",
    schemes:
      "Edgenet 5.0.0-alpha.2 TxV2 live; ML-DSA-44 (FIPS 204), SLH-DSA-128s (FIPS 205), FN-DSA-R3-512 (pre-FIPS-206)",
    sourceLabel: "Solana PQ WG",
    sourceHref:
      "https://solana.com/news/announcing-solanas-post-quantum-working-group",
  },
  {
    network: "Aptos",
    status: "Mainnet live",
    statusClass: "tag-mint",
    timeline: "Mainnet opt-in PQ live Dec 21, 2026 (AIP-137, Proposal 208)",
    schemes: "SLH-DSA-SHA2-128s (FIPS 205), 7,856 B signatures",
    sourceLabel: "Proposal 208",
    sourceHref: "https://governance.aptosfoundation.org/proposal/208",
  },
  {
    network: "BNB Smart Chain",
    status: "Testnet live",
    statusClass: "tag-gold",
    timeline:
      "Hooke hardfork / BEP-736 on Chapel testnet Dec 21, 2026; mainnet mid-to-late Jan 2027",
    schemes:
      "Native verify precompiles: ML-DSA-65 (0x71, 9,000 gas) and SLH-DSA-128s (0x72, 30,000 gas)",
    sourceLabel: "Hooke notice",
    sourceHref: "https://docs.bnbchain.org/announce/hooke-bsc/",
  },
  {
    network: "Ethereum",
    status: "Devnets live",
    statusClass: "tag-gold",
    timeline:
      "Devnets live Dec 2026; Hegota Q1 2027 -> Izar Q1/Q2 2027 (H1 2027 target)",
    schemes:
      "ACDC Dec 22 deciding PQ Gasper (leanVM, Jul 2027 freeze) vs PQ Orbit (EIP-8558, faster Apr 2027 without leanVM)",
    sourceLabel: "pq.ethereum.org",
    sourceHref: "https://pq.ethereum.org/plan/",
  },
] as const;

const custodyRows = [
  {
    provider: "Squads",
    category: "Multisig / Custody",
    status: "Mainnet test",
    statusClass: "tag-mint",
    scope:
      "Completed 2-of-3 PQ multisig test on Solana mainnet (Dec 14, 2026); early Q1 2027 rollout",
    sourceLabel: "Mainnet test",
    sourceHref:
      "https://cryptobriefing.com/squads-post-quantum-multisig-solana-mainnet/",
  },
  {
    provider: "Fireblocks (Duet)",
    category: "Institutional Custody",
    status: "Published",
    statusClass: "tag-mint",
    scope: "Published Duet (Dec 21, 2026) for distributed ML-DSA MPC signing",
    sourceLabel: "Duet blog",
    sourceHref:
      "https://www.fireblocks.com/blog/duet-post-quantum-ml-dsa-mpc-signing",
  },
  {
    provider: "Turnkey (Project Q)",
    category: "Key Infrastructure",
    status: "Roadmap",
    statusClass: "tag-gold",
    scope:
      "Launched Project Q (Dec 10, 2026) covering ML-DSA, SLH-DSA, and FN-DSA roadmap",
    sourceLabel: "Project Q",
    sourceHref:
      "https://www.turnkey.com/blog/project-q-post-quantum-cryptography",
  },
  {
    provider: "Sigly (@A7exSOL)",
    category: "Hardware / Embedded",
    status: "Edgenet tx",
    statusClass: "tag-mint",
    scope:
      "Derived ML-DSA-44 key via pq-key-registry recipe and finalized an Edgenet transfer (Dec 22, 2026); streaming into mu planned for 12 KiB stack targets",
    sourceLabel: "@A7exSOL",
    sourceHref: "https://x.com/A7exSOL/status/2135328948468720027",
  },
  {
    provider: "Aetherbase 0.3.2",
    category: "Browser Wallet",
    status: "Preview",
    statusClass: "tag-gold",
    scope:
      "Shipped v0.3.2 on the Chrome Web Store with a Solana signing preview",
    sourceLabel: "@frennadev",
    sourceHref: "https://x.com/frennadev/status/2135306475421536277",
  },
  {
    provider: "Ledger",
    category: "Hardware Wallet",
    status: "SDK / Hardware",
    statusClass: "tag-gold",
    scope:
      "Experimental PQ SDK APIs (Jun 2026) and Atom hardware accelerators targeted for 2027; Nano X constrained to 28 KiB app SRAM",
    sourceLabel: "Ledger SDK",
    sourceHref:
      "https://www.ledger.com/blog-post-quantum-cryptography-ledger-sdk",
  },
  {
    provider: "Phantom",
    category: "Consumer Wallet",
    status: "Planned",
    statusClass: "tag-neutral",
    scope:
      "PQ transport roughly 90% complete; backup key registration planned, no public PQ signing release yet",
    sourceLabel: "Solana PQ WG",
    sourceHref:
      "https://solana.com/news/announcing-solanas-post-quantum-working-group",
  },
  {
    provider: "Solflare",
    category: "Consumer Wallet",
    status: "Planned",
    statusClass: "tag-neutral",
    scope:
      "Day-one backup key registration planned; no public PQ signing release yet",
    sourceLabel: "Solana PQ WG",
    sourceHref:
      "https://solana.com/news/announcing-solanas-post-quantum-working-group",
  },
  {
    provider: "Backpack & Privy",
    category: "Wallet / Embedded",
    status: "WG members",
    statusClass: "tag-neutral",
    scope:
      "Solana PQ Working Group members; no public PQ signing client shipped yet",
    sourceLabel: "Solana PQ WG",
    sourceHref:
      "https://solana.com/news/announcing-solanas-post-quantum-working-group",
  },
] as const;

export default function EcosystemMatrix() {
  return (
    <>
      <section
        id="cross-chain-pq"
        className="replay-section bench-section"
        aria-labelledby="cross-chain-pq-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 22, 2026 · Cross-chain PQ benchmark
            </div>
            <h2 id="cross-chain-pq-heading">
              Cross-Chain Post-Quantum Comparison
            </h2>
            <p className="sim-sub">
              Primary-source L1 post-quantum deployment status as of Dec 22,
              2026. Repository scores in the main table remain Solana-only
              static scans; this matrix tracks external L1 shipping pressure
              alongside Solana&apos;s PQ Working Group milestones.
            </p>
          </div>
        </div>
        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">Mainnet opt-in PQ</span>
            <strong className="replay-kpi-val is-mint">Aptos</strong>
            <small>AIP-137 live Dec 21, SLH-DSA-128s</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Testnet precompiles</span>
            <strong className="replay-kpi-val is-gold">BNB Chain</strong>
            <small>Hooke / BEP-736 Chapel Dec 21</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Solana asset target</span>
            <strong className="replay-kpi-val is-gold">Mar 31, 2027</strong>
            <small>Consensus target end of 2027</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Ethereum target</span>
            <strong className="replay-kpi-val is-gold">H1 2027</strong>
            <small>ACDC Dec 22: PQ Gasper vs PQ Orbit</small>
          </div>
        </div>
        <div className="replay-table-wrap">
          <table className="replay-table bench-table">
            <thead>
              <tr>
                <th>Network</th>
                <th>Status</th>
                <th>Timeline</th>
                <th>Schemes &amp; Primitives</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {crossChainRows.map((row) => (
                <tr key={row.network}>
                  <td>
                    <strong>{row.network}</strong>
                  </td>
                  <td>
                    <span className={row.statusClass}>{row.status}</span>
                  </td>
                  <td>{row.timeline}</td>
                  <td>{row.schemes}</td>
                  <td>
                    <a
                      href={row.sourceHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {row.sourceLabel}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="wallet-custody-matrix"
        className="replay-section bench-section"
        aria-labelledby="wallet-custody-matrix-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 22, 2026 · Wallets, custody &amp; hardware
            </div>
            <h2 id="wallet-custody-matrix-heading">
              Solana Wallet &amp; Institutional Custody PQ Matrix
            </h2>
            <p className="sim-sub">
              Verified post-quantum signing, MPC custody, and hardware wallet
              progress across the Solana ecosystem. Entries distinguish live
              Edgenet or mainnet tests from roadmap commitments.
            </p>
          </div>
        </div>
        <div className="replay-table-wrap">
          <table className="replay-table bench-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Category</th>
                <th>Status</th>
                <th>Verified PQ Scope &amp; Constraints</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {custodyRows.map((row) => (
                <tr key={row.provider}>
                  <td>
                    <strong>{row.provider}</strong>
                  </td>
                  <td>{row.category}</td>
                  <td>
                    <span className={row.statusClass}>{row.status}</span>
                  </td>
                  <td>{row.scope}</td>
                  <td>
                    <a
                      href={row.sourceHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {row.sourceLabel}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
