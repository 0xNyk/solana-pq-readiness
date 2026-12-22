const ROADMAP: { date: string; text: string; shipped: boolean }[] = [
  {
    date: "Jan 2025",
    text: "Blueshift Winternitz Vault, a quantum-resistant vault",
    shipped: true,
  },
  {
    date: "Jul 2026",
    text: "Quantumglow published, the design for PQ consensus",
    shipped: true,
  },
  {
    date: "Sep 2026",
    text: "Transaction v1 raises max transaction size to 4 KB",
    shipped: true,
  },
  {
    date: "Oct 2026",
    text: "Alpenglow consensus live on mainnet",
    shipped: true,
  },
  {
    date: "Oct 2026",
    text: "Agave PQ prototype cluster running",
    shipped: true,
  },
  {
    date: "Dec 2026",
    text: "Squads PQ multisig live on mainnet (ML-DSA-44, Falcon-512)",
    shipped: true,
  },
  {
    date: "Dec 2026",
    text: "Agave PQ public testnet cluster open for teams",
    shipped: false,
  },
  {
    date: "Dec 2026",
    text: "PQ signature registry for backup keys",
    shipped: false,
  },
  {
    date: "Jan 2027",
    text: "Transaction sizes increase to 8 KB (SIMD-0742)",
    shipped: false,
  },
  {
    date: "Feb 2027",
    text: "Transaction sizes increase to 12 KB",
    shipped: false,
  },
  {
    date: "Feb 2027",
    text: "PQ signatures live on mainnet, starting with ML-DSA-44",
    shipped: false,
  },
  {
    date: "Feb 2027",
    text: "PQ finality and consensus safety on mainnet (SIMD-0772)",
    shipped: false,
  },
  { date: "End of 2027", text: "Quantumglow", shipped: false },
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
            <h2 id="qday-heading">Q-Day Attack Velocity vs Solana Cutover</h2>
            <p className="sim-sub">
              Google Quantum AI + KTH (Dec 8, 2026) split Shor's ECDLP into a
              curve-only priming phase and a reusable target phase of 1 windowed
              point addition (~21 s per key). That opens mempool races on slower
              chains. Solana's 200ms Alpenglow slots (5 slots/sec, 105x faster
              than 21 s) block standard on-spend races, but Solana's real
              exposure is at rest: raw Ed25519 pubkeys and PDA upgrade
              authorities are visible from creation.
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
            <span className="replay-kpi-label">Post-Key Latency (Fleet)</span>
            <strong className="replay-kpi-val is-red">~21 s</strong>
            <small>
              1 windowed point addition · 1,457 logical qubits/machine
            </small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Solana Slot (Alpenglow)</span>
            <strong className="replay-kpi-val is-mint">200ms</strong>
            <small>5 slots/sec · 105x faster than 21 s</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">At-Rest Ed25519 Harvest</span>
            <strong className="replay-kpi-val is-red">~4,114/day</strong>
            <small>n=37 classical fleet · zero quantum networking</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Cutover Window</span>
            <strong className="replay-kpi-val ">Hours</strong>
            <small>
              SIMD-0782 emergency cutover must assume reusable fleets
            </small>
          </div>
        </div>
        <div className="qd-grid">
          <div className="qd-card">
            <h3>On-spend attack success at 21 s (Table 1)</h3>
            <p className="qd-note">
              Single primed machine (~272-292 s) vs 21 s fleet.
              <span className="qd-legend">
                <i className="is-old"></i>before<i className="is-new"></i>21 s
                fleet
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
            <div className="qd-bar-row is-sol">
              <span className="qd-bar-label">SOL</span>
              <div className="qd-bar-track"></div>
              <span className="qd-bar-val">
                Mempool race blocked (200ms slots)
              </span>
            </div>
            <p className="qd-note">
              Solana's risk is not the mempool. It is at-rest harvesting of
              EOAs, PDA upgrade authorities, multisig signers, and bridge or
              stablecoin admin keys. arXiv:2612.13694 explicitly generalizes the
              method to Curve25519 and Ed25519.
            </p>
          </div>
          <div className="qd-card">
            <h3>Fleet comparison: keys harvested per day</h3>
            <div className="replay-table-wrap">
              <table className="qd-table">
                <thead>
                  <tr>
                    <th>Preset</th>
                    <th>Setup</th>
                    <th>Per key</th>
                    <th>Keys/day</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <strong>n=37 classical</strong>
                      <br />
                      <small>2612.13694</small>
                    </td>
                    <td>
                      37 classically networked machines (Ekerå multi-run + 38D
                      lattice CVP), zero quantum networking
                    </td>
                    <td>~21 s</td>
                    <td className="is-red">
                      <strong>~4,114</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>n=13 quantum</strong>
                      <br />
                      <small>2612.13694</small>
                    </td>
                    <td>
                      13 machines entangled pre-key, no quantum link needed once
                      the key appears
                    </td>
                    <td>~21 s</td>
                    <td className="is-red">
                      <strong>~4,114</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Babbush2026</strong>
                      <br />
                      <small>2603.28846</small>
                    </td>
                    <td>
                      Single primed machine, 1,450 logical qubits, 70M Toffolis,
                      &lt;500k physical qubits
                    </td>
                    <td>~9 min</td>
                    <td className="is-orange">
                      <strong>160</strong>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>100x slow-clock</strong>
                      <br />
                      <small>2612.13694</small>
                    </td>
                    <td>Neutral-atom or ion-trap fleet</td>
                    <td>~2,100 s</td>
                    <td className="is-gold">
                      <strong>~41</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="qd-note">
              Keys/day = 86,400 s / per-key latency, with the primed state
              reused across target keys.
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
            <h2 id="storage-heading">Solana PQ Storage &amp; Slot Payload</h2>
            <p className="sim-sub">
              CPU verify is not the bottleneck: Falcon-512 verifies faster than
              ECDSA. The migration cost is bytes: signature storage, ledger
              growth, and transaction size (Tables 6, 9, 13 and Section 5).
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
            <h3>Median verify time (us)</h3>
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
              Benchmark caveats: single-threaded Python on Windows, ML-DSA
              without AVX2, 1 sig/tx.
            </p>
          </div>
          <div className="qd-card">
            <h3>Solana annual signature storage</h3>
            <p className="qd-note">
              Counterfactual at 283.89M daily txs on a ~400 TB baseline ledger.
            </p>
            <div className="replay-table-wrap">
              <table className="qd-table">
                <thead>
                  <tr>
                    <th>Scheme</th>
                    <th>Sigs/yr</th>
                    <th>Ledger growth</th>
                    <th>Sig payload/slot</th>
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
            </div>
          </div>
          <div className="qd-card qd-wide">
            <h3>Tx-size cliff (one signer, pk + sig)</h3>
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
              <span className="qd-bar-label">Falcon-512</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-gold"
                  style={{ width: "12.6%" }}
                ></span>
              </div>
              <span className="qd-bar-val">
                1,552 B (does not fit legacy/v0)
              </span>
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
                3,732 B (does not fit legacy/v0)
              </span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">TxV1 limit</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-orange"
                  style={{ width: "33.3%" }}
                ></span>
              </div>
              <span className="qd-bar-val">
                4,096 B: <strong>364 B</strong> left after one ML-DSA-44 signer
              </span>
            </div>
            <div className="qd-bar-row">
              <span className="qd-bar-label">SIMD-0784 limit</span>
              <div className="qd-bar-track">
                <span
                  className="qd-bar is-mint"
                  style={{ width: "100%" }}
                ></span>
              </div>
              <span className="qd-bar-val">12 KiB (12,288 B)</span>
            </div>
            <p className="qd-note">
              Proposed fixes:{" "}
              <a
                href="https://github.com/solana-foundation/solana-improvement-documents/pull/781"
                target="_blank"
                rel="noopener noreferrer"
              >
                SIMD-0781
              </a>{" "}
              (witness separation &amp; byte-weighted fees) and{" "}
              <a
                href="https://github.com/solana-foundation/solana-improvement-documents/pull/784"
                target="_blank"
                rel="noopener noreferrer"
              >
                SIMD-0784
              </a>{" "}
              (12 KiB transaction limit).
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
              Solana Foundation · Updated Dec 17, 2026 · SIMD-0742 · SIMD-0772
            </div>
            <h2 id="pq-roadmap-heading">
              Accelerated PQ Roadmap: Mainnet PQ Safe by Feb 2027
            </h2>
            <p className="sim-sub">
              Core developers moved post-quantum asset security up by a month
              and consensus safety up by about nine months. The transaction size
              ramp goes 4 KB (live) to 8 KB in Jan 2027 to 12 KB in Feb 2027,
              alongside native ML-DSA-44 signatures and post-quantum finality on
              mainnet.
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
            <small>Transaction size increase</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Feb 2027</span>
            <strong className="replay-kpi-val is-mint">ML-DSA-44</strong>
            <small>Native PQ signatures live on mainnet</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Feb 2027</span>
            <strong className="replay-kpi-val is-mint">PQ finality</strong>
            <small>Consensus safety on mainnet (SIMD-0772)</small>
          </div>
        </div>
        <div className="qd-grid">
          <div className="qd-card">
            <h3>Timeline</h3>
            <div className="replay-table-wrap">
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
                      <td>{m.shipped ? "Shipped" : "Upcoming"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="qd-card">
            <h3>What it means for builders</h3>
            <p className="qd-note">
              The 8 KB step ships in Jan 2027 and 12 KB follows one month later,
              so TPU chunk limits, wallet signers, and SDKs have one window to
              absorb both. Self-custody users migrate from Ed25519 to ML-DSA-44
              with a wallet button; exchange and custodian balances migrate
              automatically. Quantumglow, which swaps consensus cryptography for
              hash-based signatures to keep liveness, stays targeted for the end
              of 2027. A Dec 22 measurement on an 8-core Xeon already spends
              231.1 ms on one leanVM 2-to-1 merge.{" "}
              <a href="#quantumglow-stark-receipt">Open the STARK receipt</a>.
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
              Validator Operator Advisory · SIMD-0742 · agave-block-production
              #106
            </div>
            <h2 id="tpu-operator-heading">
              8 KiB TPU Validator Operator Requirements
            </h2>
            <p className="sim-sub">
              Raising TPU and TPU-forward QUIC stream caps from 4,096 B to 8,192
              B (SIMD-0742, PR #106) doubles validator receive-buffer and
              bandwidth envelopes. Core review on Dec 21, 2026 confirmed the
              diff is functionally ready to merge with{" "}
              <code>MAX_EXPECTED_TRANSACTION_CHUNKS = 8</code> unchanged, with
              three deployment requirements for operators ahead of feature
              activation.
            </p>
          </div>
          <a
            className="replay-repo-btn"
            href="https://github.com/anza-xyz/agave-block-production/pull/106#pullrequestreview-6438152023"
            target="_blank"
            rel="noopener noreferrer"
          >
            Read PR #106 review
          </a>
        </div>
        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">Allowable TPU Bandwidth</span>
            <strong className="replay-kpi-val is-gold">~2x</strong>
            <small>Doubled ingress ceiling once 8 KiB v1 txs activate</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Free RAM (Non-Leader)</span>
            <strong className="replay-kpi-val is-red">~20 GB</strong>
            <small>Up from ~10 GB (~2x TPU receive-buffer peak memory)</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">BAM / Relay Rollout</span>
            <strong className="replay-kpi-val is-gold">Pre-FG</strong>
            <small>Deploy before activation or large-tx streams drop</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">QUIC Chunk Prealloc</span>
            <strong className="replay-kpi-val is-mint">8 chunks</strong>
            <small>Merge as-is; trivial backport if bumped to 10-12</small>
          </div>
        </div>
        <div className="qd-grid">
          <div className="qd-card">
            <h3>Pre-activation operator checklist</h3>
            <div className="replay-table-wrap">
              <table className="qd-table">
                <thead>
                  <tr>
                    <th>Requirement</th>
                    <th>Impact</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <strong>TPU bandwidth (~2x)</strong>
                    </td>
                    <td>
                      8 KiB streams effectively double allowable TPU bandwidth.
                      Validator docs and CHANGELOG updates are queued in a
                      follow-up PR.
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Spare RAM (~20 GB)</strong>
                    </td>
                    <td>
                      TPU peak memory roughly doubles (~2x) because QUIC
                      connections legitimately hold larger receive buffers. Keep
                      ~20 GB of free RAM available at all times when not leader
                      (up from ~10 GB).
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <strong>BAM / Jito nodes</strong>
                    </td>
                    <td>
                      Deploy the 8 KiB stream-cap update on BAM nodes before the
                      SIMD-0742 feature gate activates, or those nodes will kill
                      connections sending large transactions. Separately, BAM at
                      jito-solana 4e860363 hard-rejects every SIMD-0759 v2
                      ML-DSA-44 transaction.{" "}
                      <a href="#jito-bundle-receipt">
                        Open the bundle receipt.
                      </a>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="qd-card">
            <h3>Chunk preallocation &amp; review receipts</h3>
            <p className="qd-note">
              In his Dec 21, 2026 review of{" "}
              <a
                href="https://github.com/anza-xyz/agave-block-production/pull/106#pullrequestreview-6438152023"
                target="_blank"
                rel="noopener noreferrer"
              >
                anza-xyz/agave-block-production#106
              </a>
              , <code>alexpyattaev</code> noted that valid 8 KiB senders should
              fit in the 8 preallocated chunks and later recommended{" "}
              <a
                href="https://github.com/anza-xyz/agave-block-production/pull/106#issuecomment-7913695834"
                target="_blank"
                rel="noopener noreferrer"
              >
                merging into master as-is
              </a>{" "}
              with <code>MAX_EXPECTED_TRANSACTION_CHUNKS = 8</code>, observing
              in production, and backporting a constant bump to 10 or 12 only if
              needed.
            </p>
            <p className="qd-note">
              Primary sources:{" "}
              <a
                href="https://github.com/anza-xyz/agave-block-production/pull/106#pullrequestreview-6438152023"
                target="_blank"
                rel="noopener noreferrer"
              >
                PR #106 review (Dec 21, 2026)
              </a>{" "}
              ·{" "}
              <a
                href="https://github.com/anza-xyz/agave-block-production/pull/106#issuecomment-7913695834"
                target="_blank"
                rel="noopener noreferrer"
              >
                merge as-is comment (Dec 21, 2026)
              </a>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
