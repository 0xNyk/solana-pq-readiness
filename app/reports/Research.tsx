import type { ReactNode } from "react";
import TableScroll from "../TableScroll";
import Kpi from "./Kpi";

function BarRow({
  label,
  bars,
  children,
}: {
  label: string;
  bars: { tone: string; width: string }[];
  children: ReactNode;
}) {
  return (
    <div className="qd-bar-row">
      <span className="qd-bar-label">{label}</span>
      <div className="qd-bar-track">
        {bars.map((bar, i) => (
          <span
            key={i}
            className={`qd-bar ${bar.tone}`}
            style={{ width: bar.width }}
          />
        ))}
      </div>
      <span className="qd-bar-val">{children}</span>
    </div>
  );
}

export default function Research() {
  return (
    <>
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
          <Kpi label="Time per key" value="~21 s" tone="is-red">
            Estimate for a fleet, 1,457 logical qubits per machine
          </Kpi>
          <Kpi label="Solana target slot time" value="200 ms" tone="is-mint">
            About 105 slots pass in 21 s
          </Kpi>
          <Kpi label="Keys per day" value="~4,114" tone="is-red">
            Our calculation, if one fleet ran nonstop
          </Kpi>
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
            <BarRow
              label="BTC / BCH"
              bars={[
                { tone: "is-new", width: "96.6%" },
                { tone: "is-old", width: "61.4%" },
              ]}
            >
              61.4% -&gt; <strong>96.6%</strong>
            </BarRow>
            <BarRow
              label="LTC"
              bars={[
                { tone: "is-new", width: "87%" },
                { tone: "is-old", width: "14.2%" },
              ]}
            >
              14.2% -&gt; <strong>87.0%</strong>
            </BarRow>
            <BarRow
              label="ZEC"
              bars={[
                { tone: "is-new", width: "75.7%" },
                { tone: "is-old", width: "2%" },
              ]}
            >
              2.0% -&gt; <strong>75.7%</strong>
            </BarRow>
            <BarRow
              label="DOGE"
              bars={[
                { tone: "is-new", width: "70.6%" },
                { tone: "is-old", width: "0.8%" },
              ]}
            >
              0.8% -&gt; <strong>70.6%</strong>
            </BarRow>
            <BarRow
              label="ETH"
              bars={[
                { tone: "is-new", width: "9.8%" },
                { tone: "is-old", width: "0%" },
              ]}
            >
              0.0% -&gt; <strong>9.8%</strong>
            </BarRow>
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
            <BarRow
              label="Falcon-512"
              bars={[{ tone: "is-mint", width: "10%" }]}
            >
              <strong>30.06</strong>
            </BarRow>
            <BarRow label="ECDSA" bars={[{ tone: "is-muted", width: "10.9%" }]}>
              32.77
            </BarRow>
            <BarRow
              label="ML-DSA-44"
              bars={[{ tone: "is-gold", width: "15.4%" }]}
            >
              46.18
            </BarRow>
            <BarRow
              label="SLH-DSA-128s"
              bars={[{ tone: "is-red", width: "100%" }]}
            >
              300.08
            </BarRow>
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
            <BarRow
              label="Legacy / v0 limit"
              bars={[{ tone: "is-muted", width: "10%" }]}
            >
              1,232 B
            </BarRow>
            <BarRow
              label="FN-DSA-512 model"
              bars={[{ tone: "is-gold", width: "12.7%" }]}
            >
              1,565 B (modeled typed slot)
            </BarRow>
            <BarRow
              label="ML-DSA-44"
              bars={[{ tone: "is-red", width: "30.4%" }]}
            >
              3,734 B including scheme and bump
            </BarRow>
            <BarRow
              label="4 KiB model"
              bars={[{ tone: "is-orange", width: "33.3%" }]}
            >
              4,096 B: <strong>362 B</strong> left after one ML-DSA-44 signer
            </BarRow>
            <BarRow
              label="12 KiB model"
              bars={[{ tone: "is-mint", width: "100%" }]}
            >
              12 KiB (12,288 B)
            </BarRow>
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
