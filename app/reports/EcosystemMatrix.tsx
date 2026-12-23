import TableScroll from "../TableScroll";
const crossChainRows = [
  {
    network: "Solana",
    status: "Edgenet live",
    statusClass: "tag-gold",
    timeline:
      "Targets: post-quantum signatures and finality in Feb 2027, Quantumglow by the end of 2027",
    schemes:
      "Edgenet signs transactions with ML-DSA-44. The backup key registry, still a demo, also takes SLH-DSA-SHA2-128s and FN-DSA-R3-512",
    sourceLabel: "Solana roadmap",
    sourceHref:
      "https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus",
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
      "Devnets live since Dec 2026. The Izar upgrade targets April 2027 with PQ Orbit. No fork date is set",
    schemes:
      "On Dec 22 core developers chose PQ Orbit (draft EIP-8558) as the main change of Izar. It does not wait for leanVM",
    sourceLabel: "Call of Dec 22",
    sourceHref: "https://github.com/ethereum/pm/issues/2346",
  },
] as const;

const custodyRows = [
  {
    provider: "Squads",
    category: "Multisig / Custody",
    status: "Mainnet test",
    statusClass: "tag-mint",
    scope:
      "Approved a 2-of-3 multisig transaction on mainnet with post-quantum keys as a test (Dec 14, 2026). We found no public release date",
    sourceLabel: "News report",
    sourceHref:
      "https://cryptobriefing.com/squads-post-quantum-multisig-solana-mainnet/",
  },
  {
    provider: "Fireblocks (Duet)",
    category: "Institutional Custody",
    status: "Research",
    statusClass: "tag-neutral",
    scope:
      "Published Duet (Dec 21, 2026), a method to sign with ML-DSA across several parties. The post does not say that it is in production",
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
      "Announced Project Q (Dec 11, 2026). Wallet signing with ML-DSA, SLH-DSA and FN-DSA is planned without dates",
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
      "Experimental post-quantum APIs in the Ledger SDK. Atom accelerators are planned for 2027. A Nano X app has 28 kB of memory",
    sourceLabel: "Ledger blog",
    sourceHref:
      "https://www.ledger.com/blog-preparing-post-quantum-cryptography",
  },
  {
    provider: "Phantom",
    category: "Consumer Wallet",
    status: "Planned",
    statusClass: "tag-neutral",
    scope:
      "About 90% of requests to Phantom’s services use post-quantum key exchange. Backup keys are planned. No post-quantum signing yet",
    sourceLabel: "Phantom blog",
    sourceHref:
      "https://phantom.com/learn/blog/phantoms-plan-for-post-quantum-security",
  },
  {
    provider: "Solflare",
    category: "Consumer Wallet",
    status: "WG member",
    statusClass: "tag-neutral",
    scope:
      "Member of the Solana working group. We found no public post-quantum signing release",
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

export function CrossChain() {
  return (
    <section
      id="cross-chain-pq"
      className="replay-section bench-section"
      aria-labelledby="cross-chain-pq-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">Checked Dec 23, 2026</div>
          <h2 id="cross-chain-pq-heading">How far are other networks?</h2>
          <p className="sim-sub">
            Published status of post-quantum work on other networks. It has no
            effect on repository scores.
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
          <span className="replay-kpi-label">Solana target</span>
          <strong className="replay-kpi-val is-gold">Feb 2027</strong>
          <small>Signatures and finality on mainnet</small>
        </div>
        <div className="replay-kpi">
          <span className="replay-kpi-label">Ethereum target</span>
          <strong className="replay-kpi-val is-gold">Apr 2027</strong>
          <small>PQ Orbit, chosen on Dec 22</small>
        </div>
      </div>
      <TableScroll>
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
      </TableScroll>
    </section>
  );
}

export function WalletCustody() {
  return (
    <section
      id="wallet-custody-matrix"
      className="replay-section bench-section"
      aria-labelledby="wallet-custody-matrix-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">Checked Dec 23, 2026</div>
          <h2 id="wallet-custody-matrix-heading">
            What have wallets and custodians announced?
          </h2>
          <p className="sim-sub">
            Public progress on post-quantum signing, custody and hardware
            wallets. Each row links to its source, often the company’s own
            announcement. We have not tested these products.
          </p>
        </div>
      </div>
      <TableScroll>
        <table className="replay-table bench-table">
          <thead>
            <tr>
              <th>Provider</th>
              <th>Category</th>
              <th>Status</th>
              <th>Reported scope</th>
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
      </TableScroll>
    </section>
  );
}
