import TableScroll from "../TableScroll";
type Status = "Shipped" | "Tested" | "Running" | "Planned";
const ROADMAP: { date: string; text: string; status: Status }[] = [
  {
    date: "Jan 2025",
    text: "Blueshift Winternitz Vault, a quantum-resistant vault",
    status: "Shipped",
  },
  {
    date: "Jul 2026",
    text: "Quantumglow design for post-quantum consensus published",
    status: "Shipped",
  },
  {
    date: "Sep 2026",
    text: "V1 transactions raise the maximum size to 4 KB",
    status: "Shipped",
  },
  {
    date: "Oct 2026",
    text: "Alpenglow consensus live on mainnet",
    status: "Shipped",
  },
  {
    date: "Dec 2026",
    text: "Squads approves a multisig transaction on mainnet with ML-DSA-44 and Falcon-512 keys. No public release yet",
    status: "Tested",
  },
  {
    date: "Dec 2026",
    text: "Edgenet, a public test cluster that runs V2 transactions",
    status: "Running",
  },
  {
    date: "Dec 2026",
    text: "Registry for post-quantum backup keys. The code is still marked as a demo",
    status: "Planned",
  },
  {
    date: "Jan 2027",
    text: "8 KB transactions (SIMD-0742)",
    status: "Planned",
  },
  {
    date: "Feb 2027",
    text: "12 KB transactions (SIMD-0791, still a draft)",
    status: "Planned",
  },
  {
    date: "Feb 2027",
    text: "ML-DSA-44 signatures on mainnet (SIMD-0759)",
    status: "Planned",
  },
  {
    date: "Feb 2027",
    text: "Finality that survives a break of elliptic curves (SIMD-0772)",
    status: "Planned",
  },
  {
    date: "End of 2027",
    text: "Quantumglow replaces the remaining consensus cryptography",
    status: "Planned",
  },
];

// Read from the feature accounts on each cluster. Edgenet starts with its features on.
const GATES = [
  ["4 KB V1 transactions", "Active", "Active", "Active", "Active"],
  ["96 account locks (SIMD-0596)", "Off", "Off", "Off", "No account"],
  ["128 account locks", "Off", "Off", "Off", "No account"],
  ["8 KB V1 transactions (SIMD-0742)", "Off", "Off", "Off", "Active"],
  ["V2 transactions (SIMD-0759)", "Off", "Off", "Off", "Active"],
];

export default function Research() {
  return (
    <>
      {" "}
      <section
        id="qday-velocity"
        className="replay-section qd-section"
        aria-labelledby="qday-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Q-Day Threat Model · arXiv:2612.13694 + arXiv:2603.28846
            </div>
            <h2 id="qday-heading">
              How fast could a quantum computer break a key?
            </h2>
            <p className="sim-sub">
              No machine can do this today. A paper by Google Quantum AI and KTH
              (Dec 8, 2026) estimates that a fleet of future quantum computers
              could find a private key about 21 seconds after seeing the public
              key. The estimate is for secp256k1, the curve of Bitcoin and
              Ethereum. The authors expect similar speed for Solana’s curve.
              Solana wallet addresses are public keys, so an attacker would not
              have to wait for a transaction.
            </p>
          </div>
          <a
            className="replay-repo-btn"
            href="https://arxiv.org/abs/2612.13694"
            target="_blank"
            rel="noopener noreferrer"
          >
            Read arXiv:2612.13694
          </a>
        </div>
        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">Time per key</span>
            <strong className="replay-kpi-val is-red">~21 s</strong>
            <small>
              Estimate for a fleet, 1,457 logical qubits per machine
            </small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Solana target slot time</span>
            <strong className="replay-kpi-val is-mint">200 ms</strong>
            <small>About 105 slots pass in 21 s</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Keys per day</span>
            <strong className="replay-kpi-val is-red">~4,114</strong>
            <small>Our calculation, if one fleet ran nonstop</small>
          </div>
        </div>
        <div className="qd-grid">
          <div className="qd-card">
            <h3>Chance to steal a payment before it lands</h3>
            <p className="qd-note">
              Modeled in Table 1 of the paper for one machine (292 s) and a
              fleet (21 s).{" "}
              <span className="qd-legend">
                <i className="is-old"></i>one machine
                <i className="is-new"></i>fleet
              </span>
            </p>
            <div className="qd-bar-row">
              <span className="qd-bar-label">BTC / BCH</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-new"
                  style={{ width: "96.6%" }}
                ></span>
                <span
                  className="qd-bar is-old"
                  style={{ width: "61.4%" }}
                ></span>
              </div>
              <span className="qd-bar-val">
                61.4% -&gt; <strong>96.6%</strong>
              </span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">LTC</span>
              <div className="qd-bar-track">
                <span className="qd-bar is-new" style={{ width: "87%" }}></span>
                <span
                  className="qd-bar is-old"
                  style={{ width: "14.2%" }}
                ></span>
              </div>
              <span className="qd-bar-val">
                14.2% -&gt; <strong>87.0%</strong>
              </span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">ZEC</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-new"
                  style={{ width: "75.7%" }}
                ></span>
                <span className="qd-bar is-old" style={{ width: "2%" }}></span>
              </div>
              <span className="qd-bar-val">
                2.0% -&gt; <strong>75.7%</strong>
              </span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">DOGE</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-new"
                  style={{ width: "70.6%" }}
                ></span>
                <span
                  className="qd-bar is-old"
                  style={{ width: "0.8%" }}
                ></span>
              </div>
              <span className="qd-bar-val">
                0.8% -&gt; <strong>70.6%</strong>
              </span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">ETH</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-new"
                  style={{ width: "9.8%" }}
                ></span>
                <span className="qd-bar is-old" style={{ width: "0%" }}></span>
              </div>
              <span className="qd-bar-val">
                0.0% -&gt; <strong>9.8%</strong>
              </span>
            </div>
            <p className="qd-note">
              The Ethereum figure is the share of transactions that waited 21
              seconds or longer over the past year. The paper does not cover
              Solana. We think short slots make this attack much harder there,
              but a delayed transaction could still be exposed.
            </p>
            <p className="qd-note">
              The larger risk on Solana is keys that are already visible: wallet
              addresses, multisig signers, and upgrade or mint authorities held
              by ordinary keys. An address without a private key, such as a PDA,
              has nothing to recover.
            </p>
          </div>
          <div className="qd-card">
            <h3>How many keys per day?</h3>
            <TableScroll>
              <table className="qd-table">
                <thead>
                  <tr>
                    <th>Machines</th>
                    <th>Setup</th>
                    <th>Per key</th>
                    <th>Keys/day</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <strong>37, normal network</strong>
                      <br />
                      <small>2612.13694</small>
                    </td>
                    <td>
                      Each solves part of the problem. A classical computer
                      combines the results
                    </td>
                    <td>~21 s</td>
                    <td className="is-red">
                      <strong>~4,114</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>13, quantum network</strong>
                      <br />
                      <small>2612.13694</small>
                    </td>
                    <td>
                      Entangled in advance. They need no quantum link once the
                      key appears
                    </td>
                    <td>~21 s</td>
                    <td className="is-red">
                      <strong>~4,114</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>1 machine</strong>
                      <br />
                      <small>2603.28846</small>
                    </td>
                    <td>
                      1,450 logical and under 500,000 physical qubits, prepared
                      in advance
                    </td>
                    <td>~9 min</td>
                    <td className="is-orange">
                      <strong>160</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Slower hardware</strong>
                      <br />
                      <small>2612.13694</small>
                    </td>
                    <td>
                      Neutral atoms or trapped ions, assumed 100 times slower
                    </td>
                    <td>~2,100 s</td>
                    <td className="is-gold">
                      <strong>~41</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </TableScroll>
            <p className="qd-note">
              Keys per day is our calculation, not the papers’: 86,400 seconds
              divided by the time per key. It assumes that the machines run
              nonstop and reuse their prepared state for every key.
            </p>
          </div>
        </div>
      </section>
      <section
        id="pq-storage"
        className="replay-section qd-section"
        aria-labelledby="storage-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              PQ Signature Cost · arXiv:2611.34229 (Newcastle University, Nov
              25, 2026)
            </div>
            <h2 id="storage-heading">How much data would signatures add?</h2>
            <p className="sim-sub">
              In this study, Falcon-512 verified about as fast as ECDSA. The
              authors expect storage to be the greater challenge. Figures come
              from Tables 6, 9 and 13.
            </p>
          </div>
          <a
            className="replay-repo-btn"
            href="https://arxiv.org/abs/2611.34229"
            target="_blank"
            rel="noopener noreferrer"
          >
            Read arXiv:2611.34229
          </a>
        </div>
        <div className="qd-grid">
          <div className="qd-card">
            <h3>Median time to verify (µs)</h3>
            <div className="qd-bar-row">
              <span className="qd-bar-label">Falcon-512</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-mint"
                  style={{ width: "10%" }}
                ></span>
              </div>
              <span className="qd-bar-val">
                <strong>30.06</strong>
              </span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">ECDSA</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-muted"
                  style={{ width: "10.9%" }}
                ></span>
              </div>
              <span className="qd-bar-val">32.77</span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">ML-DSA-44</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-gold"
                  style={{ width: "15.4%" }}
                ></span>
              </div>
              <span className="qd-bar-val">46.18</span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">SLH-DSA-128s</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-red"
                  style={{ width: "100%" }}
                ></span>
              </div>
              <span className="qd-bar-val">300.08</span>
            </div>
            <p className="qd-note">
              Laptop benchmark in Python on Windows with one signature per
              transaction. Falcon used code optimized for AVX2, ML-DSA did not.
              Ed25519, which Solana uses today, was not tested.
            </p>
          </div>
          <div className="qd-card">
            <h3>Solana signature storage (modeled)</h3>
            <p className="qd-note">
              Based on 283.89M transactions a day in August 2026, including
              validator votes that Alpenglow has since removed. The authors say
              this probably overstates future storage. Public keys are not
              included, and the ledger size of 400 TB is approximate.
            </p>
            <TableScroll>
              <table className="qd-table">
                <thead>
                  <tr>
                    <th>Scheme</th>
                    <th>Signatures per year</th>
                    <th>Ledger, if all past transactions had used it</th>
                    <th>Signatures per slot, before 200 ms slots</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <strong>Falcon-512</strong>
                    </td>
                    <td>67.88 TB</td>
                    <td className="is-gold">
                      <strong>+79.37%</strong> (717.5 TB)
                    </td>
                    <td>0.880 MB</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>ML-DSA-44</strong>
                    </td>
                    <td>250.76 TB</td>
                    <td className="is-red">
                      <strong>+316.36%</strong> (1,665.4 TB)
                    </td>
                    <td>3.252 MB</td>
                  </tr>
                </tbody>
              </table>
            </TableScroll>
          </div>
          <div className="qd-card qd-wide">
            <h3>V2 signer slots and message budgets</h3>
            <div className="qd-bar-row">
              <span className="qd-bar-label">Legacy / v0 limit</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-muted"
                  style={{ width: "10%" }}
                ></span>
              </div>
              <span className="qd-bar-val">1,232 B</span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">FN-DSA-512 model</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-gold"
                  style={{ width: "12.7%" }}
                ></span>
              </div>
              <span className="qd-bar-val">1,565 B (modeled typed slot)</span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">ML-DSA-44</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-red"
                  style={{ width: "30.4%" }}
                ></span>
              </div>
              <span className="qd-bar-val">
                3,734 B including scheme and bump
              </span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">4 KiB model</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-orange"
                  style={{ width: "33.3%" }}
                ></span>
              </div>
              <span className="qd-bar-val">
                4,096 B: <strong>362 B</strong> left after one ML-DSA-44 signer
              </span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">12 KiB model</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-mint"
                  style={{ width: "100%" }}
                ></span>
              </div>
              <span className="qd-bar-val">12 KiB (12,288 B)</span>
            </div>
            <p className="qd-note">
              Each ML-DSA-44 slot includes a 1,312 B key, a 2,420 B signature
              and two framing bytes. The message still needs a header and
              addresses. At 8 KiB, one slot leaves 4,458 B. At 12 KiB, it leaves
              8,554 B.{" "}
              <a href="https://github.com/solana-foundation/solana-improvement-documents/pull/791">
                SIMD-0791
              </a>
              , opened by an Anza engineer on December 23, would set the limit
              for V1 and V2 at 12,288 B. It is not accepted yet.
            </p>
          </div>
        </div>
      </section>
      <section
        id="pq-roadmap"
        className="replay-section qd-section"
        aria-labelledby="pq-roadmap-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Solana Foundation · Checked Dec 24, 2026 · SIMD-0742 · SIMD-0759 ·
              SIMD-0772 · SIMD-0791
            </div>
            <h2 id="pq-roadmap-heading">What is planned for February 2027?</h2>
            <p className="sim-sub">
              On December 17 the Solana Foundation moved its targets for
              post-quantum signatures and finality to February 2027. These are
              targets. The proposals for both, SIMD-0759 and SIMD-0772, are now
              merged, SIMD-0772 on December 23. Neither is active on mainnet.
              The proposal for 12 KB transactions, SIMD-0791, is open and not
              yet accepted.
            </p>
          </div>
          <a
            className="replay-repo-btn"
            href="https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus"
            target="_blank"
            rel="noopener noreferrer"
          >
            Read the Solana update
          </a>
        </div>
        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">Jan 2027</span>
            <strong className="replay-kpi-val is-gold">8 KB</strong>
            <small>Transaction size increase (SIMD-0742)</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Feb 2027</span>
            <strong className="replay-kpi-val is-gold">12 KB</strong>
            <small>Transaction size increase (SIMD-0791, open)</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Feb 2027</span>
            <strong className="replay-kpi-val is-mint">ML-DSA-44</strong>
            <small>Signatures on mainnet (SIMD-0759)</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Feb 2027</span>
            <strong className="replay-kpi-val is-mint">PQ finality</strong>
            <small>Safe finality on mainnet (SIMD-0772)</small>
          </div>
        </div>
        <div className="qd-grid">
          <div className="qd-card">
            <h3>Timeline</h3>
            <TableScroll>
              <table className="qd-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Milestone</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {ROADMAP.map((m) => (
                    <tr key={m.date + m.text}>
                      <td>
                        <strong>{m.date}</strong>
                      </td>
                      <td>{m.text}</td>
                      <td>{m.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </div>
          <div className="qd-card">
            <h3>What to watch</h3>
            <ul className="qd-list">
              <li>
                <strong>8 KB may come later.</strong> On December 22 the Agave
                team replaced the feature key with a placeholder and wrote that
                SIMD-0742{" "}
                <a
                  href="https://github.com/anza-xyz/agave-block-production/pull/136"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  “should wait two more releases”
                </a>
                . We found no change to the official January target.
              </li>
              <li>
                <strong>Validators need a new key.</strong> Under{" "}
                <a
                  href="https://github.com/solana-foundation/solana-improvement-documents/pull/772"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  SIMD-0772
                </a>
                , a vote account without a registered ML-DSA-44 key would lose
                its place in consensus once the second feature gate is active.
              </li>
              <li>
                <strong>Durable nonces will go.</strong>{" "}
                <a
                  href="https://github.com/solana-foundation/solana-improvement-documents/pull/723"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  SIMD-0723
                </a>{" "}
                merged on December 22. Custody and offline signing need a
                replacement. No removal date is set.
              </li>
              <li>
                <strong>V2 needs new clients.</strong> The Foundation names{" "}
                <a
                  href="https://github.com/solana-foundation/solana-com/blob/main/apps/media/content/upgrades/post-quantum-transaction-signing.mdx"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Agave v5.0 and Firedancer v27.01
                </a>
                . The first 5.0 beta,{" "}
                <a
                  href="https://github.com/anza-xyz/agave/blob/v5.0.0-beta.0/runtime-transaction/src/transaction_limits.rs"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  v5.0.0-beta.0
                </a>
                , still refuses V2 and stops V1 at 4,096 B. Edgenet runs a
                separate development build. Self-custody users will move funds
                in their wallet. Exchanges and custodians are expected to
                migrate balances for their users.
              </li>
            </ul>
          </div>
          <div className="qd-card qd-wide">
            <h3>Feature gates on December 24, 2026</h3>
            <TableScroll>
              <table className="qd-table">
                <thead>
                  <tr>
                    <th>Feature</th>
                    <th>Mainnet</th>
                    <th>Testnet</th>
                    <th>Devnet</th>
                    <th>Edgenet</th>
                  </tr>
                </thead>
                <tbody>
                  {GATES.map(([name, ...states]) => (
                    <tr key={name}>
                      <td>
                        <strong>{name}</strong>
                      </td>
                      {states.map((state, i) => (
                        <td key={i}>
                          {state === "Active" ? (
                            <span className="tag-mint">Active</span>
                          ) : (
                            state
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <p className="qd-note">
              We read the feature accounts through each cluster’s public RPC. V1
              has been active on mainnet since slot 447,120,000.
            </p>
          </div>
        </div>
      </section>
      <section
        id="tpu-operator-reqs"
        className="replay-section qd-section"
        aria-labelledby="tpu-operator-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              SIMD-0742 · agave-block-production #106 · merged Dec 21, 2026
            </div>
            <h2 id="tpu-operator-heading">
              What do 8 KiB transactions change for validators?
            </h2>
            <p className="sim-sub">
              PR #106 raises the size limit of incoming transaction streams from
              4,096 B to 8,192 B. It merged into the SIMD-0742 branch, and its
              author plans it for the 5.1 release. The points below come from
              the review by <code>alexpyattaev</code>.
            </p>
          </div>
          <a
            className="replay-repo-btn"
            href="https://github.com/anza-xyz/agave-block-production/pull/106#pullrequestreview-6438152023"
            target="_blank"
            rel="noopener noreferrer"
          >
            Read the review
          </a>
        </div>
        <TableScroll>
          <table className="qd-table">
            <thead>
              <tr>
                <th>Area</th>
                <th>What to expect</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Bandwidth</strong>
                </td>
                <td>
                  The change doubles the bandwidth that the TPU may accept, so
                  the advice for operators has to go up.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Memory</strong>
                </td>
                <td>
                  Peak TPU memory about doubles. The reviewer advises 20 GB of
                  free RAM whenever the node is not the leader, up from about 10
                  GB.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Jito BAM nodes</strong>
                </td>
                <td>
                  They need the change before the feature gate activates.
                  Otherwise they close connections that send large transactions.
                  The version we tested also{" "}
                  <a href="#jito-bundle-receipt">
                    rejects every V2 transaction signed with ML-DSA-44
                  </a>
                  .
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Stream chunks</strong>
                </td>
                <td>
                  Space for 8 chunks per transaction stays reserved, which is
                  enough for valid senders. The reviewer suggested{" "}
                  <a
                    href="https://github.com/anza-xyz/agave-block-production/pull/106#issuecomment-7913695834"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    raising it later if production shows a need
                  </a>
                  .
                </td>
              </tr>
            </tbody>
          </table>
        </TableScroll>
      </section>
    </>
  );
}
