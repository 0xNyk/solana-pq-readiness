import type { ReactNode } from "react";
import TableScroll from "../TableScroll";
import Kpi from "./Kpi";

const EDGENET_QUERY =
  "?cluster=custom&customUrl=https%3A%2F%2Fedgenet.solana.com";

function EdgenetTx({ tx, children }: { tx: string; children?: ReactNode }) {
  return (
    <a
      href={`https://explorer.solana.com/tx/${tx}${EDGENET_QUERY}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children ?? `${tx.slice(0, 8)}...${tx.slice(-8)}`}
    </a>
  );
}

function ProbeRow({
  num,
  probe,
  result = "PASS",
  wire,
  detail,
  cu,
  receipt,
  mutedReceipt,
}: {
  num: string;
  probe: ReactNode;
  result?: "PASS" | "EXPECTED-REJECT";
  wire: string;
  detail: ReactNode;
  cu: string;
  receipt: ReactNode;
  mutedReceipt?: boolean;
}) {
  return (
    <tr>
      <td className="num">
        <strong>{num}</strong>
      </td>
      <td>{probe}</td>
      <td>
        <span className={result === "PASS" ? "tag-mint" : "tag-gold"}>
          {result}
        </span>
      </td>
      <td className="num">{wire}</td>
      <td>{detail}</td>
      <td className="num">{cu}</td>
      <td className={mutedReceipt ? "tx-muted" : "tx-links"}>{receipt}</td>
    </tr>
  );
}

export default function Benchmarks() {
  return (
    <>
      <section
        id="falcon512-bench"
        className="replay-section qd-section bench-section"
        aria-labelledby="falcon512-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 21, 2026 · blueshift-gg/solana-falcon512 v0.2.1 (0ee114f) vs
              Edgenet ML-DSA-44
            </div>
            <h2 id="falcon512-heading">
              Falcon-512 vs ML-DSA-44 Benchmark Receipts
            </h2>
            <p className="sim-sub">
              Head-to-head comparison across TxV2 wire framing, SBF compute,
              live Edgenet rent, and 8-core x86_64 host verify (200ms slots / 5
              slots/sec). <code>solana-falcon512</code> v0.2.1 is unaudited and
              verify-only; Falcon SBF CU ran locally in{" "}
              <code>mollusk-svm 0.15.1</code> (
              <code>cargo-build-sbf 4.2.0</code>), while ML-DSA-44 SBF CU and
              rent are live Edgenet 5.0.0-alpha.2 measurements.
            </p>
          </div>
          <a
            className="replay-repo-btn"
            href="https://github.com/blueshift-gg/solana-falcon512"
            target="_blank"
            rel="noopener noreferrer"
          >
            blueshift-gg/solana-falcon512
          </a>
        </div>

        <div className="replay-kpis">
          <Kpi label="Typed TxV2 Witness" value="1,565 B" tone="is-mint">
            2.39x smaller than ML-DSA-44 (3,734 B) · 5 signers under 8,192 B
          </Kpi>
          <Kpi label="SBF Prepared Verify" value="174,952 CU" tone="is-mint">
            SHAKE256 (132,755 CU TurboSHAKE) vs 267,210 CU ML-DSA-44 (-34.5%)
          </Kpi>
          <Kpi label="SBF Stateless Verify" value="221,085 CU" tone="is-mint">
            5.78x cheaper than ML-DSA-44 (1,277,217 CU) · 46,133 CU key prepare
          </Kpi>
          <Kpi label="Prepared PK Rent" value="0.008018 SOL" tone="is-gold">
            1,024 B PDA vs 0.143877 SOL (20,544 B) ML-DSA-44 (17.9x cheaper)
          </Kpi>
        </div>

        <TableScroll>
          <table className="replay-table bench-table">
            <thead>
              <tr>
                <th>Metric</th>
                <th>Falcon-512 (solana-falcon512 v0.2.1)</th>
                <th>ML-DSA-44 (Edgenet / Blueshift SBF)</th>
                <th>Delta / Receipt</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Typed TxV2 witness / signer</strong>
                </td>
                <td>
                  <strong>1,565 B</strong> (897 B pk + 666 B sig + 2 B framing,
                  projected <code>0x02</code>)
                </td>
                <td>
                  3,734 B (1,312 B pk + 2,420 B sig + 2 B framing, live{" "}
                  <code>0x01</code>)
                </td>
                <td>
                  <span className="tag-mint">2.39x smaller</span>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Max signers under 8,192 B cap</strong>
                </td>
                <td>
                  <strong>5 signers</strong> (8,117 B wire, 75 B headroom)
                </td>
                <td>2 signers (7,664 B wire, 528 B headroom)</td>
                <td>
                  <span className="tag-mint">2.5x more signers</span>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>SBF PDA-prepared 1-signer tx</strong>
                </td>
                <td>
                  <strong>969 B</strong> (fits 1,232 B legacy/v0 MTU)
                </td>
                <td>2,723 B (exceeds 1,232 B legacy/v0 MTU)</td>
                <td>
                  <span className="tag-mint">Fits legacy MTU</span>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>SBF Prepared Verify CU (41 B)</strong>
                </td>
                <td>
                  <strong>174,952 CU</strong> (SHAKE256) /{" "}
                  <strong>132,755 CU</strong> (TurboSHAKE) · Mollusk 0.15.1
                </td>
                <td>267,210 CU · live Edgenet slot 1393801</td>
                <td className="tx-links">
                  <span className="tag-mint">34.5% cheaper</span> ·{" "}
                  <EdgenetTx tx="85a407b24c0cca2a2677730856a5be74a2e6e44e5e0b0524c5e5ee7f8ca7359b">
                    Edgenet Tx
                  </EdgenetTx>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>SBF Stateless Verify CU (41 B)</strong>
                </td>
                <td>
                  <strong>221,085 CU</strong> (runtime prepare = 46,133 CU) ·
                  Mollusk 0.15.1
                </td>
                <td>
                  1,277,217 CU (prepare 1,030,574 CU) · live Edgenet slots
                  1393772 / 1393784
                </td>
                <td className="tx-links">
                  <span className="tag-mint">5.78x cheaper</span> (prepare
                  22.3x) ·{" "}
                  <EdgenetTx tx="d3d4fba8f04be3bccdd6d7edfb0609868a6f4d0b2d03e32680b16bcd0bb2631d">
                    Verify
                  </EdgenetTx>{" "}
                  ·{" "}
                  <EdgenetTx tx="4468e623ab46c129476685ff4c90df6809d8cf3bcadc4c43734a8a9b5727370c">
                    Prepare
                  </EdgenetTx>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Prepared PK Rent (live Edgenet)</strong>
                </td>
                <td>
                  <strong>0.008018 SOL</strong> (8,017,920 lamports, 1,024 B
                  PDA)
                </td>
                <td>0.143877 SOL (143,877,120 lamports, 20,544 B PDA)</td>
                <td>
                  <span className="tag-mint">17.9x cheaper</span>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Host CPU Verify p50 (41 B, 8-core)</strong>
                </td>
                <td>
                  <strong>13.90 us</strong> runtime / <strong>10.12 us</strong>{" "}
                  prepared (101.9k / 123.2k sigs / 200ms slot)
                </td>
                <td>
                  80.19 us <code>fips204</code> (16.1k / 200ms slot; Ed25519
                  34.29 us)
                </td>
                <td>
                  <span className="tag-mint">5.77x faster</span> (2.5x vs
                  Ed25519)
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Host CPU Keygen / Sign p50 (41 B)</strong>
                </td>
                <td>
                  5,904.48 us keygen / 205.17 us sign (<code>pqclean</code> C,
                  FP/FFT trapdoor)
                </td>
                <td>
                  <strong>121.28 us</strong> keygen / 250.29 us sign (
                  <code>fips204</code>, integer-only)
                </td>
                <td>
                  <span className="tag-gold">48.7x slower keygen</span>{" "}
                  (non-deterministic sigs)
                </td>
              </tr>
            </tbody>
          </table>
        </TableScroll>

        <div className="bench-caveat-grid">
          <div className="bench-caveat">
            <span className="bench-badge is-gold">Unaudited · Verify-Only</span>
            <p>
              <code>blueshift-gg/solana-falcon512</code> v0.2.1 (
              <code>0ee114f</code>, MIT, pure-Rust <code>no_std</code>, 0
              critical/high findings, 67/67 unit tests pass) is unaudited and
              implements verification only. Falcon signing uses
              floating-point/FFT trapdoor sampling and produces
              non-deterministic signatures.
            </p>
          </div>
          <div className="bench-caveat">
            <span className="bench-badge is-neutral">
              Local SBF (Mollusk 0.15.1)
            </span>
            <p>
              Falcon-512 SBF CU was measured locally on compiled{" "}
              <code>cargo-build-sbf 4.2.0</code> binaries (
              <code>falcon512_v0.so</code> 155,648 B /{" "}
              <code>falcon512_v3.so</code> 154,624 B). Live Edgenet deploy was
              held at <code>tx-guard</code> Tier-1 gate; throwaway payer funded
              via{" "}
              <EdgenetTx tx="k9rfdPiwAku2jLC6xvM8CZkG5X9ToNpmtfckfPd5QZZ8k4HTnoSbHzYCAPPQbYR2AhZj7eP9zLCDqMgNaanmLdY">
                Edgenet Airdrop Tx
              </EdgenetTx>
              .
            </p>
          </div>
          <div className="bench-caveat">
            <span className="bench-badge is-mint">
              Edgenet Native = ML-DSA-44 Only
            </span>
            <p>
              Solana Edgenet 5.0.0-alpha.2 (feature-set <code>1495167912</code>,
              200ms slots) native validator sigverify (150 CU,{" "}
              <EdgenetTx tx="f45b53aaea18477ef0446d4cbca90b9c9ed256a226d3ad185c48421f005d26e8">
                Edgenet Tx
              </EdgenetTx>
              ) supports ML-DSA-44 (<code>0x01</code>) only today. Falcon-512
              TxV2 wire sizing is projected using identical 2 B typed-signer
              framing.
            </p>
          </div>
        </div>
      </section>
      <section
        id="edgenet-probes"
        className="replay-section qd-section bench-section"
        aria-labelledby="edgenet-probes-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 21, 2026 · Live Solana Edgenet (5.0.0-alpha.2 · Feature Set
              1495167912 · 200ms Slots)
            </div>
            <h2 id="edgenet-probes-heading">
              Live Edgenet TxV2 7-Probe Conformance Receipts
            </h2>
            <p className="sim-sub">
              Seven live wire-boundary, co-signing, negative-security,
              ConfigMask, simulation, and off-curve SPL ATA probes executed
              directly against <code>https://edgenet.solana.com</code> (slots
              1449129 to 1449176, 5 slots/sec). Every confirmed transaction
              links to Solana Explorer on Edgenet.
            </p>
          </div>
          <span className="bench-cluster-pill">7 / 7 PASS · 200ms Slots</span>
        </div>

        <div className="replay-kpis">
          <Kpi label="Probe Suite" value="7 / 7 PASS" tone="is-mint">
            7 live on-chain txs + 3 expected RPC/sim rejects
          </Kpi>
          <Kpi label="Exact Wire Cap" value="8,192 B" tone="is-mint">
            Slot 1449147 confirmed · 8,193 B rejected (-32602)
          </Kpi>
          <Kpi label="ConfigMask Fee Delta" value="+8 B / +25k" tone="is-gold">
            Native priorityFeeLamports &amp; CU cap without ComputeBudget ix
          </Kpi>
          <Kpi label="Off-Curve PQ ATA" value="1.234567" tone="is-mint">
            ML-DSA-44 PDA (isOnCurve=false, bump 252) SPL MintTo PASS
          </Kpi>
        </div>

        <TableScroll>
          <table className="replay-table probes-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Probe</th>
                <th>Result</th>
                <th className="num">Wire</th>
                <th>Observed Detail</th>
                <th className="num">CU / Fee</th>
                <th>Edgenet Receipt</th>
              </tr>
            </thead>
            <tbody>
              <ProbeRow
                num="1"
                probe="Single ML-DSA-44 TxV2 baseline transfer"
                wire="3,898 B"
                detail={
                  <>
                    Slot <code>1449136</code> (164 B msg + 3,734 B sig)
                  </>
                }
                cu="150 CU / 5,000"
                receipt={
                  <EdgenetTx tx="99ab23ba80879ff36abefed53c93df5c35a02a0e2c47dcc29af8e42e5f4ab5ff">
                    99ab23ba...f4ab5ff
                  </EdgenetTx>
                }
              />
              <ProbeRow
                num="2"
                probe="Mixed ML-DSA-44 + Ed25519 co-sign TxV2"
                wire="4,013 B"
                detail={
                  <>
                    Slot <code>1449141</code> (3,734 B PQ + 65 B Ed25519)
                  </>
                }
                cu="300 CU / 10,000"
                receipt={
                  <EdgenetTx tx="35f8d93e7d3206643b57de49831c61a7ca284c842232d88c46d2124d7cf4278c" />
                }
              />
              <ProbeRow
                num="3a"
                probe="2x ML-DSA-44 padded to exact 8,192 B cap"
                wire="8,192 B"
                detail={
                  <>
                    Slot <code>1449147</code> (7,682 B base + 474 B memo)
                  </>
                }
                cu="168,233 CU / 10,000"
                receipt={
                  <EdgenetTx tx="c34c2b76dd24b6ebcd30e0d7bb8b4a1d0be81ee8b6d583da0ee7980ca9ff4ba3" />
                }
              />
              <ProbeRow
                num="3b"
                probe="2x ML-DSA-44 at 8,193 B (+1 B over cap)"
                result="EXPECTED-REJECT"
                wire="8,193 B"
                detail={
                  <>
                    RPC <code>-32602</code>:{" "}
                    <code>
                      decoded data too large: 8193 bytes (max: 8192 bytes)
                    </code>
                  </>
                }
                cu="0 CU (RPC)"
                receipt="Rejected at decode"
                mutedReceipt
              />
              <ProbeRow
                num="4a"
                probe="Tampered ML-DSA-44 sig (1-bit flip @ offset 1488)"
                result="EXPECTED-REJECT"
                wire="3,898 B"
                detail={
                  <>
                    RPC <code>-32002</code>: <code>SignatureFailure</code>
                  </>
                }
                cu="0 CU"
                receipt="Rejected at sigverify"
                mutedReceipt
              />
              <ProbeRow
                num="4b"
                probe="Duplicate signer key injection (offset 74)"
                result="EXPECTED-REJECT"
                wire="7,682 B"
                detail={
                  <>
                    RPC <code>-32602</code>:{" "}
                    <code>invalid transaction: Account loaded twice</code>
                  </>
                }
                cu="0 CU"
                receipt="Rejected at sanitize"
                mutedReceipt
              />
              <ProbeRow
                num="5a"
                probe={
                  <>
                    ConfigMask <code>priorityFeeLamports: 25,000</code> +{" "}
                    <code>computeUnitLimit: 50,000</code>
                  </>
                }
                wire="3,906 B"
                detail={
                  <>
                    Slot <code>1449156</code> (+8 B header, +25,000 lamports fee
                    delta)
                  </>
                }
                cu="150 CU / 30,000"
                receipt={
                  <EdgenetTx tx="e51c64c5e3dd62f881de91f3a747035737b66856494887147438ff4ae45f37e9">
                    e51c64c5...45f37e9
                  </EdgenetTx>
                }
              />
              <ProbeRow
                num="5b"
                probe={
                  <>
                    ConfigMask <code>computeUnitLimit: 100</code> enforcement
                  </>
                }
                wire="3,877 B"
                detail={
                  <>
                    Memo halted at <code>100 of 100 compute units</code> (
                    <code>ProgramFailedToComplete</code>)
                  </>
                }
                cu="100 CU"
                receipt="RPC simulation"
                mutedReceipt
              />
              <ProbeRow
                num="6"
                probe={
                  <>
                    <code>simulateTransaction</code> returnData + logs (SPL +
                    Memo)
                  </>
                }
                wire="3,894 B / 3,871 B"
                detail={
                  <>
                    Slots <code>1449167</code> / <code>1449168</code> · decoded{" "}
                    <code>MS4yMzQ1Njc=</code> -&gt; <code>1.234567</code>
                  </>
                }
                cu="412 / 8,290 CU"
                receipt="RPC simulation"
                mutedReceipt
              />
              <ProbeRow
                num="7a"
                probe="Off-curve ML-DSA-44 PDA System transfer (bump 252)"
                wire="3,898 B"
                detail={
                  <>
                    Slot <code>1449170</code> (<code>isOnCurve=false</code>, PDA{" "}
                    <code>CGYYtq...cWWE1S</code>)
                  </>
                }
                cu="150 CU / 5,000"
                receipt={
                  <EdgenetTx tx="40751073891503093aeefdbe141eb85a9cfa9541e79fd756aaf70f4de38402e0">
                    40751073...de38402e0
                  </EdgenetTx>
                }
              />
              <ProbeRow
                num="7b/c"
                probe={
                  <>
                    Off-curve ML-DSA-44 PDA SPL ATA + <code>MintTo</code>
                  </>
                }
                wire="4,002 B"
                detail={
                  <>
                    Slot <code>1449176</code> (
                    <code>allowOwnerOffCurve=true</code>; minted{" "}
                    <code>1.234567</code>; setup mint slot <code>1449162</code>)
                  </>
                }
                cu="16,690 CU / 5,000"
                receipt={
                  <>
                    <EdgenetTx tx="f06c0c7d0ed99f5468c05d882aa350e85f51fe436369bde60c56d0ff06488ca1" />{" "}
                    ·{" "}
                    <EdgenetTx tx="69459b9d6dbdc35746ea4e3aab2fe3ebf7b952abb5e8cfc0e72cf048bd2ac189">
                      Mint
                    </EdgenetTx>
                  </>
                }
              />
            </tbody>
          </table>
        </TableScroll>

        <p className="replay-footnote">
          <strong>Live Edgenet SDK gotchas observed:</strong> (1) Omitting{" "}
          <code>loadedAccountsDataSizeLimit</code> via{" "}
          <code>setLoadedAccountsDataSizeLimit(...)</code> triggered{" "}
          <code>MaxLoadedAccountsDataSizeExceeded</code> (0 CU); explicitly
          setting <code>2 * 1024 * 1024</code> resolved it across all probes.
          (2) ML-DSA-44 PDAs are off-curve (<code>isOnCurve=false</code>), so{" "}
          <code>@solana/spl-token</code> ATA derivation throws{" "}
          <code>TokenOwnerOffCurveError</code> unless{" "}
          <code>allowOwnerOffCurve: true</code> is passed.
        </p>
      </section>
    </>
  );
}
