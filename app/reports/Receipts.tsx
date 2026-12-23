import TableScroll from "../TableScroll";
import { findReport } from "../../lib/reports";

// SIMD-0772 splits one ML-DSA-44 signature across three chunks.
const voteBytes = 2420 + 3 * 44;
const rawKiB = (1300 * voteBytes) / 1024;
const proofKiB = 252.2;
const sizeRatio = (rawKiB / proofKiB).toFixed(2);
const rawSize = rawKiB.toLocaleString("en-US", { maximumFractionDigits: 1 });

const kindClass = {
  measured: "tag-mint",
  modeled: "tag-gold",
  source: "tag-neutral",
  exact: "tag-mint",
} as const;

const kindLabel = {
  measured: "Measured",
  modeled: "Modeled",
  source: "Source",
  exact: "Exact",
} as const;

type ReceiptKind = keyof typeof kindLabel;

function Kind({ kind }: { kind: ReceiptKind }) {
  return <span className={kindClass[kind]}>{kindLabel[kind]}</span>;
}

function Links({ items }: { items: { href: string; label: string }[] }) {
  return (
    <div className="receipt-links">
      {items.map((item) => (
        <a
          key={item.href}
          className="replay-repo-btn"
          href={item.href}
          target={item.href.startsWith("http") ? "_blank" : undefined}
          rel={item.href.startsWith("http") ? "noopener noreferrer" : undefined}
        >
          {item.label}
        </a>
      ))}
    </div>
  );
}

export default function Receipts() {
  const firedancer = findReport({ owner: "firedancer-io", name: "firedancer" });
  const edgenet = findReport({ owner: "apfitzge", name: "agave" });
  const agave = findReport({ owner: "anza-xyz", name: "agave" });
  const jito = findReport({ owner: "jito-foundation", name: "jito-solana" });
  return (
    <>
      <section
        id="dec22-receipts"
        className="replay-section qd-section bench-section"
        aria-labelledby="dec22-receipts-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 22, 2026 · primary-source receipts
            </div>
            <h2 id="dec22-receipts-heading">
              Dec 22, 2026 PQ Research Receipts
            </h2>
            <p className="sim-sub">
              The author of this index ran all five tests. Each report links to
              the code. <strong>Measured</strong> numbers were taken directly
              from the named run. Four of those runs used an 8-core Intel Xeon.{" "}
              <strong>Modeled</strong> numbers are explicit simulations and are
              marked modeled. <strong>Source</strong> rows are line-pinned reads
              of the named commit. <strong>Exact</strong> rows are arithmetic on
              those measurements. The SIMD-0772 verifier receipt records a Rust
              test suite. These research results do not affect repository
              scores.
            </p>
          </div>
        </div>
        <div className="qd-grid">
          <div className="qd-card">
            <h3>
              <a href="#jito-bundle-receipt">Jito bundles</a>
            </h3>
            <p className="qd-note">
              <Kind kind="measured" /> BAM rejects 100% of SIMD-0759 v2
              ML-DSA-44 transactions at <code>4e860363</code>. 5-tx capacity
              falls <strong>5.01x</strong> (2,291 to 457).
            </p>
          </div>
          <div className="qd-card">
            <h3>
              <a href="#falcon512-diff-receipt">Falcon-512 fuzz</a>
            </h3>
            <p className="qd-note">
              <Kind kind="measured" /> Blueshift matches PQClean with{" "}
              <strong>0</strong> divergences in 150,000 cases, and matches NIST
              FN-DSA on <strong>0/100</strong> signatures.
            </p>
          </div>
          <div className="qd-card">
            <h3>
              <a href="#firedancer-quic-receipt">Firedancer QUIC and Rotor</a>
            </h3>
            <p className="qd-note">
              <Kind kind="source" /> Both TLS buffers are 2,048 B at{" "}
              <code>f37f01eb</code>. <Kind kind="modeled" /> A 500-tx block hits
              225.8 ms p50 and misses 200 ms.
            </p>
          </div>
          <div className="qd-card">
            <h3>
              <a href="#quantumglow-stark-receipt">STARK vote aggregation</a>
            </h3>
            <p className="qd-note">
              <Kind kind="measured" /> One leanVM 2-to-1 merge is{" "}
              <strong>231.1 ms</strong>. <Kind kind="modeled" /> 64-core
              projections still miss 200 ms. Quantumglow avoids this step.
            </p>
          </div>
          <div className="qd-card qd-wide">
            <h3>
              <a href="#simd-0772-verifier-receipt">SIMD-0772 verifier</a>
            </h3>
            <p className="qd-note">
              <Kind kind="measured" /> <strong>13/13</strong> tests passing at{" "}
              <code>008d6ffe</code>. 0 mismatches in 7 interoperability cases.
              About 96.6 us/verify.
            </p>
          </div>
        </div>
      </section>

      <section
        id="jito-bundle-receipt"
        className="replay-section qd-section bench-section"
        aria-labelledby="jito-bundle-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 22, 2026 · jito-solana 4e860363 · measured on 8-core Xeon
            </div>
            <h2 id="jito-bundle-heading">
              Jito MEV and BAM PQ Bundle Breakage
            </h2>
            <p className="sim-sub">
              Index entry{" "}
              <a href="/repositories/jito-foundation/jito-solana/">
                Jito-Solana Validator
              </a>{" "}
              uses the source scan at <code>{jito.short_sha}</code>. This bundle
              bench pins <code>4e860363</code>. Sigverify times are measured
              medians. Slot packing uses the measured transaction sizes against
              the 10 MiB entry budget (10,485,760 B) for a 200 ms slot. Agave
              4.5.1 later cut that budget to 5 MiB, which halves the bundle
              counts and leaves the ratio unchanged.
            </p>
          </div>
          <Links
            items={[
              {
                href: "https://github.com/0xNyk/jito-pq-bundle-bench",
                label: "jito-pq-bundle-bench",
              },
              {
                href: "https://github.com/jito-foundation/jito-solana/issues/1885",
                label: "Issue #1885",
              },
              {
                href: "https://github.com/0xNyk/jito-solana/tree/fix/simd0759-v2-packet-size-gates",
                label: "Patch branch",
              },
            ]}
          />
        </div>
        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">BAM v2 reject rate</span>
            <strong className="replay-kpi-val is-red">100%</strong>
            <small>Measured ingest. SIMD-0759 v2 ML-DSA-44 txs</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">5-tx bundle sigverify</span>
            <strong className="replay-kpi-val is-gold">2.25x</strong>
            <small>Measured on 1 thread. 526.5 us vs 233.7 us Ed25519</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">5-tx bundle capacity</span>
            <strong className="replay-kpi-val is-red">5.01x</strong>
            <small>Measured sizes. 2,291 Ed25519 to 457 ML-DSA-44</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Lean 4</span>
            <strong className="replay-kpi-val is-mint">11 / 0</strong>
            <small>
              Theorems / gaps in their proofs. They cover sizes and limits, not
              the tested software
            </small>
          </div>
        </div>
        <TableScroll>
          <table className="replay-table bench-table">
            <thead>
              <tr>
                <th>Finding</th>
                <th>Kind</th>
                <th>Verified result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>BAM prefix gate</strong>
                </td>
                <td>
                  <Kind kind="source" />
                </td>
                <td>
                  <a
                    href="https://github.com/jito-foundation/jito-solana/blob/4e8603638f03cc80ffb2ffbc56d44a75e9149d8e/core/src/banking_stage/transaction_scheduler/bam_receive_and_buffer.rs#L670"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    bam_receive_and_buffer.rs:670
                  </a>{" "}
                  accepts a packet only when the first byte is{" "}
                  <code>V1_PREFIX</code> (129). Every other prefix, including
                  SIMD-0759 v2, uses <code>PACKET_DATA_SIZE</code> (1,232 B) at
                  line 674. Measured outcome: BAM hard-rejects 100% of v2
                  ML-DSA-44 transactions.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Block Engine packet cap</strong>
                </td>
                <td>
                  <Kind kind="source" />
                </td>
                <td>
                  <a
                    href="https://github.com/jito-foundation/jito-solana/blob/4e8603638f03cc80ffb2ffbc56d44a75e9149d8e/core/src/lib.rs#L71"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    core/src/lib.rs:71
                  </a>{" "}
                  (<code>proto_packet_to_packet</code> starts at line 70)
                  discards packets larger than v1{" "}
                  <code>MAX_TRANSACTION_SIZE</code> (4,096 B). After the 42 B
                  fixed header and one 3,734 B ML-DSA-44 signer, 320 B remain,
                  so a 1-signer transaction with 11 or more accounts does not
                  fit.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Bundle signature check</strong>
                </td>
                <td>
                  <Kind kind="source" />
                </td>
                <td>
                  <a
                    href="https://github.com/jito-foundation/jito-solana/blob/4e8603638f03cc80ffb2ffbc56d44a75e9149d8e/core/src/bundle_sigverify_stage.rs#L61"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    bundle_sigverify_stage.rs:61
                  </a>{" "}
                  calls <code>ed25519_verify</code> only.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>ML-DSA-44 sigverify</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  8-core Xeon medians for a whole 5-tx bundle, not one
                  signature. 1 thread: 526.5 us ML-DSA-44 vs 233.7 us Ed25519
                  (2.25x). 8 threads: 175.9 us vs 60.8 us.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>200 ms slot, 10 MiB entries</strong>
                </td>
                <td>
                  <Kind kind="exact" />
                </td>
                <td>
                  Max 5-tx arb + tip bundles from measured sizes: 2,291 Ed25519,
                  457 one-signer, 252 two-signer, 173 three-signer ML-DSA-44.
                  The one-signer case is a 5.01x collapse. Four signers make
                  each transaction 15,952 B, over the 12,288 B cap, so that
                  bundle does not fit.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>SubscribeBundlesResponse</strong>
                </td>
                <td>
                  <Kind kind="exact" />
                </td>
                <td>
                  tonic&apos;s default decode cap is 4,194,304 B. A frame of
                  maximum 12,288 B bundles overflows at 69 or more bundles.
                </td>
              </tr>
            </tbody>
          </table>
        </TableScroll>
        <p className="replay-footnote">
          Bench repo{" "}
          <a
            href="https://github.com/0xNyk/jito-pq-bundle-bench"
            target="_blank"
            rel="noopener noreferrer"
          >
            0xNyk/jito-pq-bundle-bench
          </a>{" "}
          (11 Lean 4 theorems, 0 sorry). Upstream{" "}
          <a
            href="https://github.com/jito-foundation/jito-solana/issues/1885"
            target="_blank"
            rel="noopener noreferrer"
          >
            jito-solana#1885
          </a>
          . Patch branch{" "}
          <a
            href="https://github.com/0xNyk/jito-solana/tree/fix/simd0759-v2-packet-size-gates"
            target="_blank"
            rel="noopener noreferrer"
          >
            fix/simd0759-v2-packet-size-gates
          </a>
          .
        </p>
      </section>

      <section
        id="falcon512-diff-receipt"
        className="replay-section qd-section bench-section"
        aria-labelledby="falcon512-diff-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 22, 2026 · solana-falcon512 0ee114f6 · vector-falcon512
              57eda6bd
            </div>
            <h2 id="falcon512-diff-heading">
              Falcon-512 Differential Fuzzing and NIST FN-DSA
            </h2>
            <p className="sim-sub">
              Blueshift / Squads verification versus PQClean, and versus the
              experimental fixed-point FN-DSA implementation. The{" "}
              <a href="/repositories/squads-protocol/v4/">Squads v4</a> score
              uses the separate source scan. Closed Firedancer PR #9446 is not
              on Firedancer main.
            </p>
          </div>
          <Links
            items={[
              {
                href: "https://github.com/0xNyk/falcon512-diff-fuzz",
                label: "falcon512-diff-fuzz",
              },
              {
                href: "https://github.com/firedancer-io/firedancer/pull/9446",
                label: "Firedancer PR #9446",
              },
              {
                href: "https://github.com/blueshift-gg/solana-falcon512",
                label: "solana-falcon512",
              },
            ]}
          />
        </div>
        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">Blueshift vs PQClean</span>
            <strong className="replay-kpi-val is-mint">0</strong>
            <small>Measured divergences across 150,000 cases</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">NIST FN-DSA wire match</span>
            <strong className="replay-kpi-val is-red">0/100</strong>
            <small>Measured. pornin/c-fn-dsa-fx32.64 10e9c031</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">PR #9446 compact reject</span>
            <strong className="replay-kpi-val is-gold">16.8%</strong>
            <small>Measured. 168 of 1,000 valid compact sigs</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Lean 4</span>
            <strong className="replay-kpi-val is-mint">16 / 0</strong>
            <small>
              Theorems / gaps in their proofs. They cover a small model of
              Falcon&apos;s number checks, not the tested software
            </small>
          </div>
        </div>
        <TableScroll>
          <table className="replay-table bench-table">
            <thead>
              <tr>
                <th>Finding</th>
                <th>Kind</th>
                <th>Verified result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Blueshift parity</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  <code>blueshift-gg/solana-falcon512</code>{" "}
                  <code>0ee114f6</code> and <code>vector-falcon512</code>{" "}
                  <code>57eda6bd</code> have 0 divergences versus PQClean across
                  150,000 differential fuzz cases, plus 1,000 valid signatures.
                  Exact L2 norm boundary: 34,034,726 accepts and 34,034,727
                  rejects, on PQClean and Blueshift.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Experimental fixed-point FN-DSA</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  100% wire-incompatible in this sample (0/100). The formats
                  differ by design between Round 3 Falcon and the experimental
                  FN-DSA implementation targeting FIPS 206,{" "}
                  <code>pornin/c-fn-dsa-fx32.64</code> <code>10e9c031</code>{" "}
                  (BUFF, domain separation, <code>B_INF = 840</code>).
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Firedancer PR #9446</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  <a
                    href="https://github.com/firedancer-io/firedancer/pull/9446"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    firedancer#9446
                  </a>{" "}
                  (<code>0db222e1</code>) closed without merging on Jul 8, 2026.
                  Five confirmed consensus bugs in <code>fd_falcon.c</code>:
                  16.8% false reject on compact signatures (832/1,000 pass),{" "}
                  <code>-0</code> malleability accepted, <code>mag = 2048</code>{" "}
                  accepted, trailing zero bytes accepted, and{" "}
                  <code>tail == 0</code> double-counting reproduced.
                </td>
              </tr>
            </tbody>
          </table>
        </TableScroll>
        <p className="replay-footnote">
          Bench repo{" "}
          <a
            href="https://github.com/0xNyk/falcon512-diff-fuzz"
            target="_blank"
            rel="noopener noreferrer"
          >
            0xNyk/falcon512-diff-fuzz
          </a>{" "}
          (16 Lean 4 theorems, 0 sorry). Also see the{" "}
          <a href="/repositories/firedancer-io/firedancer/">
            Firedancer Validator
          </a>{" "}
          row, which scans a different commit.
        </p>
      </section>

      <section
        id="firedancer-quic-receipt"
        className="replay-section qd-section bench-section"
        aria-labelledby="firedancer-quic-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 22, 2026 · firedancer f37f01eb · QUIC modeled at 5,000
              trials/cell
            </div>
            <h2 id="firedancer-quic-heading">
              Firedancer QUIC TLS Overflow and Rotor 32:32
            </h2>
            <p className="sim-sub">
              The{" "}
              <a href="/repositories/firedancer-io/firedancer/">
                Firedancer Validator
              </a>{" "}
              score combines the source scan at{" "}
              <code>{firedancer.short_sha}</code> with the separate V2 parser
              test. This receipt pins <code>f37f01eb</code>. Shred counts are
              exact geometry. WAN handshake delay and 2-hop Rotor propagation
              latency are modeled. Reed-Solomon CPU times are measured means.
            </p>
          </div>
          <Links
            items={[
              {
                href: "https://github.com/0xNyk/rotor-quic-pq-bench",
                label: "rotor-quic-pq-bench",
              },
              {
                href: "https://github.com/firedancer-io/firedancer/issues/13183",
                label: "Issue #13183",
              },
              {
                href: "https://github.com/firedancer-io/firedancer/pull/13184",
                label: "PR #13184",
              },
              {
                href: "https://github.com/firedancer-io/firedancer/issues/13033",
                label: "Issue #13033",
              },
            ]}
          />
        </div>
        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">TLS handshake buffers</span>
            <strong className="replay-kpi-val is-red">2,048 B</strong>
            <small>Source. TX line 36 and RX line 161, both directions</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">X.509 extra-RTT misses</span>
            <strong className="replay-kpi-val is-gold">37.3%</strong>
            <small>Modeled. 80 ms RTT, 5% loss, 5,000 trials</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">FEC packing</span>
            <strong className="replay-kpi-val is-red">12.5x</strong>
            <small>Exact geometry. 25 txs/set to 2 for 12,288 B</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Lean 4</span>
            <strong className="replay-kpi-val is-mint">32 / 0</strong>
            <small>
              Theorems / gaps in their proofs. They cover sizes and limits, not
              the tested software
            </small>
          </div>
        </div>
        <TableScroll>
          <table className="replay-table bench-table">
            <thead>
              <tr>
                <th>Finding</th>
                <th>Kind</th>
                <th>Verified result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>QUIC TLS buffers</strong>
                </td>
                <td>
                  <Kind kind="source" />
                </td>
                <td>
                  <a
                    href="https://github.com/firedancer-io/firedancer/blob/f37f01eb7ed165e35c0dbbd06f426d6a92579061/src/waltz/quic/tls/fd_quic_tls.h#L36"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    fd_quic_tls.h:36
                  </a>{" "}
                  sets <code>FD_QUIC_TLS_HS_DATA_SZ</code> to{" "}
                  <code>2048UL</code>.{" "}
                  <a
                    href="https://github.com/firedancer-io/firedancer/blob/f37f01eb7ed165e35c0dbbd06f426d6a92579061/src/waltz/quic/tls/fd_quic_tls.h#L161"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Line 161
                  </a>{" "}
                  sets <code>FD_QUIC_TLS_RX_DATA_SZ</code> to{" "}
                  <code>2048UL</code>. Both TX and RX are 2,048 B.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>PQ handshake abort</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  Those 2,048 B buffers abort 100% of ML-KEM-768 + Falcon-512
                  and ML-KEM-768 + ML-DSA-44 handshakes. Raising both constants
                  to <code>16384UL</code> passes 1-way and mTLS handshakes
                  (14,208 B aligned). That change is{" "}
                  <a
                    href="https://github.com/firedancer-io/firedancer/pull/13184"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    PR #13184
                  </a>
                  , linked from{" "}
                  <a
                    href="https://github.com/firedancer-io/firedancer/issues/13183"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    issue #13183
                  </a>{" "}
                  (both closed Dec 22 into{" "}
                  <a
                    href="https://github.com/firedancer-io/firedancer/issues/13033"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    issue #13033
                  </a>{" "}
                  <code>tls: post-quantum</code>).
                </td>
              </tr>
              <tr>
                <td>
                  <strong>ML-DSA-44 X.509 on the WAN</strong>
                </td>
                <td>
                  <Kind kind="modeled" />
                </td>
                <td>
                  Modeled WAN QUIC, 5,000 trials per cell. ML-KEM-768 +
                  ML-DSA-44 X.509 is 8,036 B on the wire, over RFC 9000&apos;s
                  7,200 B cap after two Initials, so the handshake takes one
                  extra RTT. 37.3% of trials miss 200 ms at 80 ms RTT and 5%
                  loss. 100% miss at 120 ms RTT.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>RFC 7250 raw public keys</strong>
                </td>
                <td>
                  <Kind kind="modeled" />
                </td>
                <td>
                  Same modeled harness. ML-KEM-768 + ML-DSA-44 raw public keys
                  are 5,283 B and do not take that extra RTT stall.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>12,288 B shred geometry</strong>
                </td>
                <td>
                  <Kind kind="exact" />
                </td>
                <td>
                  A 12,288 B PQ v2 transaction takes 13 chained shreds and 14
                  resigned shreds. Chained FEC packing falls from 25
                  transactions per 32-shred set to 2 (12.5x).
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Rotor 32:32 propagation</strong>
                </td>
                <td>
                  <Kind kind="modeled" />
                </td>
                <td>
                  Modeled 2-hop Rotor latency, not a WAN measurement. A 500-tx
                  block at 1 Gbps, 80 ms RTT, and 2% loss has p50 225.8 ms
                  (Bernoulli) and p50 303.9 ms (burst-16). 100% of those trials
                  miss 200 ms.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>GF(2^8) 32:32 Reed-Solomon</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  8-core Xeon means: encode 353.5 us, 32-erasure recover 355.0
                  us.
                </td>
              </tr>
            </tbody>
          </table>
        </TableScroll>
        <p className="replay-footnote">
          Bench repo{" "}
          <a
            href="https://github.com/0xNyk/rotor-quic-pq-bench"
            target="_blank"
            rel="noopener noreferrer"
          >
            0xNyk/rotor-quic-pq-bench
          </a>{" "}
          (32 Lean 4 theorems, 0 sorry). Propagation latency and QUIC loss/RTT
          cells above are modeled. Buffer sizes, handshake fit, shred counts,
          and Reed-Solomon CPU times are not.
        </p>
      </section>

      <section
        id="quantumglow-stark-receipt"
        className="replay-section qd-section bench-section"
        aria-labelledby="quantumglow-stark-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 22, 2026 · leanVM e3869eba · Plonky3 PR #2533 9d4e1ce0 ·
              AVX-512
            </div>
            <h2 id="quantumglow-stark-heading">
              STARK Vote Aggregation, a Step Quantumglow Avoids
            </h2>
            <p className="sim-sub">
              This tests an alternative to Quantumglow, which{" "}
              <a
                href="https://www.anza.xyz/blog/quantumglow-will-solana%E2%80%99s-performance-survive-quantum-computing"
                target="_blank"
                rel="noopener noreferrer"
              >
                avoids combining vote signatures
              </a>
              . These timings do not measure Quantumglow itself. They were
              measured on an 8-core Xeon with AVX-512. This is not a rescore of{" "}
              <a href="/repositories/apfitzge/agave/">Agave Edgenet</a> (
              <code>{edgenet.short_sha}</code>) or{" "}
              <a href="/repositories/anza-xyz/agave/">Agave mainnet</a> (
              <code>{agave.short_sha}</code>). The 64-core totals are modeled.
              The 14.5 ms verify and 240.9 KiB proof belong to the single-proof
              leanVM path, not the depth-1 4-to-1 path.
            </p>
          </div>
          <Links
            items={[
              {
                href: "https://github.com/0xNyk/quantumglow-stark-bench",
                label: "quantumglow-stark-bench",
              },
              {
                href: "https://github.com/Plonky3/Plonky3/pull/2533",
                label: "Plonky3 PR #2533",
              },
            ]}
          />
        </div>
        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">One 2-to-1 merge</span>
            <strong className="replay-kpi-val is-red">231.1 ms</strong>
            <small>Measured. 209.0 ms prove + 22.1 ms verify</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">1,024-sig Plonky3</span>
            <strong className="replay-kpi-val is-red">636.9 ms</strong>
            <small>Measured compute-only. 585.0 ms prove, 2.61x AVX-512</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">64-core projection</span>
            <strong className="replay-kpi-val is-gold">221.9 ms</strong>
            <small>Modeled Plonky3. 4-to-1 leanVM modeled at 208.5 ms</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">1,300-validator votes</span>
            <strong className="replay-kpi-val is-mint">{sizeRatio}x</strong>
            <small>
              {rawSize} KiB of votes vs. {proofKiB} KiB proof
            </small>
          </div>
        </div>
        <TableScroll>
          <table className="replay-table bench-table">
            <thead>
              <tr>
                <th>Finding</th>
                <th>Kind</th>
                <th>Verified result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Single 2-to-1 leanVM merge</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  209.0 ms prove + 22.1 ms verify = 231.1 ms. That merge alone
                  breaches 200 ms. Peak RSS on the recorded runs stayed under
                  4.7 GiB (highest sample 4,703.6 MiB) and every recorded run
                  returned rc 0.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Plonky3 Flock, 1,024 sigs</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  Compute-only 636.9 ms, of which prove is 585.0 ms. AVX-512 is
                  2.61x the AVX2 prove time. RSS is 2.10 GiB (2,148.9 MiB).
                  Proof is 304.2 KiB. Plonky3 PR #2533 (<code>9d4e1ce0</code>)
                  is closed and was not merged.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Depth-1 4-to-1 leanVM, 1,024 sigs</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  Compute-only 681.1 ms: 290.0 ms for the 256-sig leaves, 369.0
                  ms for the 4-to-1 merge, and 22.0 ms verify. Proof is 302.9
                  KiB.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Single-proof leanVM, 1,024 sigs</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  Verify 14.5 ms and proof 240.9 KiB. Compute-only for that
                  single proof is 927.55 ms, which is slower than the depth-1
                  4-to-1 path.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>64-core CPU plus WAN</strong>
                </td>
                <td>
                  <Kind kind="modeled" />
                </td>
                <td>
                  Explicitly modeled, not measured on 64 cores. Assumptions:
                  4.5x scaling from 8 cores, verify left single-threaded, and 40
                  ms WAN. Totals still miss 200 ms: 221.9 ms for Plonky3 and
                  208.5 ms for depth-1 4-to-1 leanVM.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Bandwidth versus SIMD-0772</strong>
                </td>
                <td>
                  <Kind kind="exact" />
                </td>
                <td>
                  The{" "}
                  <a href="https://github.com/solana-foundation/solana-improvement-documents/pull/772/files">
                    SIMD-0772
                  </a>{" "}
                  uses {voteBytes.toLocaleString("en-US")} B per vote before
                  QUIC framing. Each vote carries a 2,420 B signature and three
                  44 B headers. For 1,300 validators, the votes total {rawSize}{" "}
                  KiB, about {sizeRatio} times the size of the {proofKiB} KiB
                  leanVM proof. The benchmark used XMSS signatures, so this
                  comparison alone tells us nothing about network throughput.
                </td>
              </tr>
            </tbody>
          </table>
        </TableScroll>
        <p className="replay-footnote">
          Bench repo{" "}
          <a
            href="https://github.com/0xNyk/quantumglow-stark-bench"
            target="_blank"
            rel="noopener noreferrer"
          >
            0xNyk/quantumglow-stark-bench
          </a>{" "}
          (13 Lean 4 theorems, 0 sorry). leanVM <code>e3869eba</code>.{" "}
          <a
            href="https://github.com/Plonky3/Plonky3/pull/2533"
            target="_blank"
            rel="noopener noreferrer"
          >
            Plonky3#2533
          </a>{" "}
          at <code>9d4e1ce0</code>.
        </p>
      </section>

      <section
        id="simd-0772-verifier-receipt"
        className="replay-section qd-section bench-section"
        aria-labelledby="simd-0772-verifier-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Dec 22, 2026 · simd-0772-verifier 008d6ffe · MIT · fips204 v0.4.6
            </div>
            <h2 id="simd-0772-verifier-heading">
              SIMD-0772 ML-DSA-44 QUIC Datagram Verifier
            </h2>
            <p className="sim-sub">
              Standalone Rust verifier for{" "}
              <a
                href="https://github.com/solana-foundation/solana-improvement-documents/pull/772"
                target="_blank"
                rel="noopener noreferrer"
              >
                SIMD-0772
              </a>
              . The crate depends on <code>fips204</code> v0.4.6. This receipt
              does not change repository scores.
            </p>
            <p className="sim-sub">
              <strong>These results cover an earlier draft.</strong> At{" "}
              <code>008d6ffe</code> the crate followed commit{" "}
              <code>2d40958c</code> of the proposal, where each vote chunk
              starts with a 76-byte header that names the vote account. The
              version merged on December 23 uses a 44-byte header and finds the
              vote account from the sender&apos;s QUIC identity. The signed
              message and context are the same in both.{" "}
              <a
                href="https://github.com/0xNyk/simd-0772-verifier/commit/0723f97bee2d0b05d10689aaac5f42e0bd3f70b9"
                target="_blank"
                rel="noopener noreferrer"
              >
                Version 0.2.0
              </a>{" "}
              follows the merged format, and its 15 tests pass. We haven&apos;t
              repeated the timing below with it.
            </p>
          </div>
          <Links
            items={[
              {
                href: "https://github.com/0xNyk/simd-0772-verifier",
                label: "simd-0772-verifier",
              },
              {
                href: "https://github.com/0xNyk/simd-0772-verifier/actions/runs/50950464057",
                label: "CI run 50950464057",
              },
              {
                href: "https://github.com/solana-foundation/solana-improvement-documents/pull/772",
                label: "SIMD-0772 PR #772",
              },
            ]}
          />
        </div>
        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">Test suite</span>
            <strong className="replay-kpi-val is-mint">13/13</strong>
            <small>11 conformance, 2 interop. Debug and release</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Mismatches</span>
            <strong className="replay-kpi-val is-mint">0</strong>
            <small>Compared with the results published by qavvi</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Fixture replay</span>
            <strong className="replay-kpi-val is-mint">7 cases</strong>
            <small>10 steps, 30 raw QUIC datagrams, 9 ML-DSA-44 verifies</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">ML-DSA-44 verify</span>
            <strong className="replay-kpi-val is-mint">96.6 us</strong>
            <small>About 96.6 us/verify across 9 verifies</small>
          </div>
        </div>
        <TableScroll>
          <table className="replay-table bench-table">
            <thead>
              <tr>
                <th>Finding</th>
                <th>Kind</th>
                <th>Verified result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Pinned crate</strong>
                </td>
                <td>
                  <Kind kind="source" />
                </td>
                <td>
                  <a
                    href="https://github.com/0xNyk/simd-0772-verifier/commit/008d6ffe0956186c8bed9c2b95bf3f434c04af9e"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    0xNyk/simd-0772-verifier
                  </a>{" "}
                  at <code>008d6ffe0956186c8bed9c2b95bf3f434c04af9e</code> on{" "}
                  <code>main</code>. License MIT. Standalone Rust SIMD-0772
                  ML-DSA-44 QUIC datagram verifier and test suite.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Debug and release tests</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  13/13 tests passing: 11 in <code>tests/conformance.rs</code>{" "}
                  and 2 interoperability tests, in both debug and release.
                  GitHub Actions CI run{" "}
                  <a
                    href="https://github.com/0xNyk/simd-0772-verifier/actions/runs/50950464057"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    50950464057
                  </a>{" "}
                  is green on the same commit.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Interoperability</strong>
                </td>
                <td>
                  <Kind kind="measured" />
                </td>
                <td>
                  0 mismatches with the expected results in 7 cases from qavvi,
                  including <code>late-proof-across-rotation</code>: 10 steps,
                  30 raw QUIC datagrams and 9 ML-DSA-44 verifies (about 96.6
                  us/verify). This run used only Rust <code>fips204</code>.
                  Qavvi&apos;s own tool checks such votes with Noble and
                  OpenSSL.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Related SIMD</strong>
                </td>
                <td>
                  <Kind kind="source" />
                </td>
                <td>
                  <a
                    href="https://github.com/solana-foundation/solana-improvement-documents/pull/772"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    SIMD-0772
                  </a>{" "}
                  (Post-Quantum Consensus Safety), Solana Foundation improvement
                  document PR #772.
                </td>
              </tr>
            </tbody>
          </table>
        </TableScroll>
        <p className="replay-footnote">
          Verifier repo{" "}
          <a
            href="https://github.com/0xNyk/simd-0772-verifier"
            target="_blank"
            rel="noopener noreferrer"
          >
            0xNyk/simd-0772-verifier
          </a>{" "}
          at <code>008d6ffe</code>. Related proposal{" "}
          <a
            href="https://github.com/solana-foundation/solana-improvement-documents/pull/772"
            target="_blank"
            rel="noopener noreferrer"
          >
            SIMD-0772 PR #772
          </a>
          .
        </p>
      </section>
    </>
  );
}
