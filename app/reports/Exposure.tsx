import Programs from "../Programs";
import {
  programs_verified_at_utc,
  programs_verified_slot,
} from "../../public/mainnet-exposure.json";

export default function Exposure() {
  return (
    <>
      {" "}
      <section
        id="mainnet-exposure"
        className="replay-section bench-section exposure-section"
        aria-labelledby="exposure-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">
              Read-Only Mainnet RPC Audit · Finalized Slot 484,121,804 · Dec 21,
              2026 08:43 CET
            </div>
            <h2 id="exposure-heading">Solana Mainnet Quantum Exposure</h2>
            <p className="sim-sub">
              Off-curve PDAs resist direct Shor forgery, but a protocol is not
              quantum-safe if its LoaderV3 upgrade authority is still mutable
              under classical Ed25519 signers, or if its price feeds and
              cross-chain bridges still verify classical secp256k1/Ed25519
              signatures. Snapshot audited at 200ms slots (5 slots/sec) with
              zero writes. We rechecked program metadata at finalized slot{" "}
              {programs_verified_slot.toLocaleString("en-US")} on{" "}
              {programs_verified_at_utc.slice(0, 10)} at{" "}
              {programs_verified_at_utc.slice(11, 16)} UTC.
            </p>
          </div>
          <span className="bench-cluster-pill">
            30 Programs · Slot 484,121,804
          </span>
        </div>

        <div className="replay-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">Immutable Programs</span>
            <strong className="replay-kpi-val is-mint">5 / 30 (16.7%)</strong>
            <small>
              SPL Token, ATA (BPF Loader 2), Metaplex, Squads v3 &amp; v4
            </small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">PDA / Multisig Auth</span>
            <strong className="replay-kpi-val is-gold">24 / 30 (80.0%)</strong>
            <small>
              Off-curve PDAs; underlying governance signers remain Ed25519
            </small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">On-Curve EOA (High Risk)</span>
            <strong className="replay-kpi-val is-red">1 / 30 (3.3%)</strong>
            <small>
              Save (Solend) exposes raw Ed25519 pubkey RY93CZ...mJfh
            </small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Mainnet PQ Oracles</span>
            <strong className="replay-kpi-val is-red">0 / 17 (0%)</strong>
            <small>
              Wormhole, Pyth, Switchboard, deBridge, LayerZero all classical
            </small>
          </div>
        </div>

        <Programs>
          <div>
            <h3 className="exposure-subhead">
              1. Mainnet LoaderV3 / V2 Upgrade Authority Audit (30 Programs)
            </h3>
            <p className="exp-sub-note">
              Both Squads v3 and Squads v4 are frozen, giving protocols an
              immutable multisig base to rotate underlying signers to PQ.
              Raydium AMM v4, CLMM, and CPMM share a single off-curve PDA
              authority (<code>FytDrV...ceZQK</code>).
            </p>
          </div>
        </Programs>
        <div className="exposure-subhead-row exposure-subhead-spaced">
          {" "}
          <div>
            <h3 className="exposure-subhead">
              2. Mainnet Oracle &amp; Bridge PQ Gap (0 / 17 PQ on Mainnet)
            </h3>
            <p className="exp-sub-note">
              0 of 17 tracked global oracle networks use PQ signatures on
              mainnet today (source: <code>pqtracker.xyz/oracles/</code>, Dec
              21, 2026). Even if Solana user accounts migrate to ML-DSA-44 or
              Falcon-512, forged classical price-feed or bridge attestations
              still drain lending, perps, and bridged pools.
            </p>
          </div>
        </div>

        <div className="replay-table-wrap">
          <table className="replay-table oracle-table">
            <thead>
              <tr>
                <th>Oracle / Bridge</th>
                <th>Solana Program ID(s)</th>
                <th>Signature Scheme</th>
                <th>Mainnet PQ Status</th>
                <th>Quantum Attack Vector</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Wormhole Core &amp; Token Bridge</strong>
                </td>
                <td className="tx-links">
                  <a
                    href="https://explorer.solana.com/address/worm2ZoG2kUd4vFXhvjh93UUH596ayRfgQ2MgjNMTth"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="worm2ZoG2kUd4vFXhvjh93UUH596ayRfgQ2MgjNMTth"
                  >
                    <code>worm2Z...jNMTth</code>
                  </a>{" "}
                  ·{" "}
                  <a
                    href="https://explorer.solana.com/address/wormDTUJ6AWPNvk59vGQbDvGJmqbDTdgWgAqcLBCgUb"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="wormDTUJ6AWPNvk59vGQbDvGJmqbDTdgWgAqcLBCgUb"
                  >
                    <code>wormDT...LBCgUb</code>
                  </a>
                </td>
                <td>13-of-19 Guardian secp256k1 ECDSA (VAA)</td>
                <td>
                  <span className="tag-red">CLASSICAL ONLY</span>
                  <br />
                  <small className="exp-cell-note">
                    Classical only (no PQ mainnet deployment)
                  </small>
                </td>
                <td>
                  Shor attack on 13 Guardian secp256k1 keys forges arbitrary
                  cross-chain VAAs and mints or unlocks bridged assets on
                  Solana.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Pyth Network (Solana Receiver)</strong>
                </td>
                <td className="tx-links">
                  <a
                    href="https://explorer.solana.com/address/rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ"
                  >
                    <code>rec5EK...v5LtFJ</code>
                  </a>
                </td>
                <td>3-of-5 Wormhole/Pythnet secp256k1 ECDSA attestations</td>
                <td>
                  <span className="tag-red">CLASSICAL ONLY</span>
                  <br />
                  <small className="exp-cell-note">
                    Classical only (joined Base PQWG Dec 17, 2026; no scheme or
                    date announced)
                  </small>
                </td>
                <td>
                  Forged price-update VAAs trigger mass bad-debt liquidations
                  across Solana lending and perp venues even if user wallets are
                  PQ.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Switchboard On-Demand</strong>
                </td>
                <td className="tx-links">
                  <a
                    href="https://explorer.solana.com/address/SBondMDrcV3K4kxZR1HNVT7osZxAHVHgYXL5Ze1oMUv"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="SBondMDrcV3K4kxZR1HNVT7osZxAHVHgYXL5Ze1oMUv"
                  >
                    <code>SBondM...e1oMUv</code>
                  </a>
                </td>
                <td>
                  Ed25519 + secp256k1 oracle quote signatures (TEE-attested)
                </td>
                <td>
                  <span className="tag-red">CLASSICAL ONLY</span>
                  <br />
                  <small className="exp-cell-note">
                    Classical only (no published PQ migration plan)
                  </small>
                </td>
                <td>
                  Exposed oracle Ed25519 and secp256k1 keys allow forged quote
                  payloads once Shor breaks discrete log.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>deBridge DLN</strong>
                </td>
                <td className="tx-links">
                  <a
                    href="https://explorer.solana.com/address/src5qyZHqTqecJV4aY6Cb6zDZLMDzrDKKezs22MPHr4"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="src5qyZHqTqecJV4aY6Cb6zDZLMDzrDKKezs22MPHr4"
                  >
                    <code>src5qy...2MPHr4</code>
                  </a>
                </td>
                <td>Validator threshold secp256k1 ECDSA signatures</td>
                <td>
                  <span className="tag-red">CLASSICAL ONLY</span>
                  <br />
                  <small className="exp-cell-note">
                    Classical only (no PQ mainnet deployment)
                  </small>
                </td>
                <td>
                  Forged validator threshold signatures authorize arbitrary
                  cross-chain order fulfillment or unlocks.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>LayerZero Endpoint v2</strong>
                </td>
                <td className="tx-links">
                  <a
                    href="https://explorer.solana.com/address/76y77prsiCMvXMjuoZ5VRrhG5qYBrUMYTE5WgHqgjEn6"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="76y77prsiCMvXMjuoZ5VRrhG5qYBrUMYTE5WgHqgjEn6"
                  >
                    <code>76y77p...qgjEn6</code>
                  </a>
                </td>
                <td>
                  Configurable DVN attestations (predominantly secp256k1 /
                  Ed25519)
                </td>
                <td>
                  <span className="tag-red">CLASSICAL ONLY</span>
                  <br />
                  <small className="exp-cell-note">
                    Classical only by default (DVN-dependent; zero PQ DVNs live
                    on mainnet)
                  </small>
                </td>
                <td>
                  Compromising configured DVN signing keys forges cross-chain
                  packet verification on Solana.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="exposure-subhead-row exposure-subhead-spaced">
          <div>
            <h3 className="exposure-subhead">
              3. Q-Day Wallet Recovery Paths: <code>pq-key-registry</code>{" "}
              (#67/#68) vs <code>blueshift-gg/starkraft</code>
            </h3>
            <p className="exp-sub-note">
              Full wallet coverage requires both rails: proactive pre-Q-Day
              registration for active accounts, and reactive post-Q-Day STARK
              seed-preimage proofs for dormant or cold Ed25519 wallets.
            </p>
          </div>
        </div>

        <div className="replay-table-wrap">
          <table className="replay-table recovery-table">
            <thead>
              <tr>
                <th>Dimension</th>
                <th>
                  <code>solana-program/pq-key-registry</code> (#67 / #68)
                </th>
                <th>
                  <code>blueshift-gg/starkraft</code> (Plonky3 STARK)
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Primary Source</strong>
                </td>
                <td className="tx-links">
                  <a
                    href="https://github.com/solana-program/pq-key-registry/pull/68"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    #68 (merged) · Key index removed
                  </a>{" "}
                  <a
                    href="https://github.com/solana-program/pq-key-registry/pull/67"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    #67 (open) · Proposed ML-DSA-44 update and close auth
                  </a>
                </td>
                <td>
                  blueshift-gg/starkraft (config 33 key proofs, experimental)
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Timing Window</strong>
                </td>
                <td>
                  Proactive (must register BEFORE Q-Day while Ed25519 is
                  uncompromised)
                </td>
                <td>
                  Reactive post-Q-Day (works even AFTER Shor breaks Ed25519)
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Cryptographic Basis</strong>
                </td>
                <td>
                  Merkle root (height 5, 32 leaves, 1 key/scheme per #68) +
                  ML-DSA-44 leaf-0 auth for Update/Close (#67)
                </td>
                <td>
                  Plonky3 BabyBear SHA-256 Merkle FRI STARK proving 32 B Ed25519
                  seed -&gt; SHA-512 -&gt; clamp -&gt; A = a*B (100-bit proven
                  soundness, BCHKS25)
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Why Shor Cannot Forge</strong>
                </td>
                <td>
                  Update/Close requires 3,736 B ML-DSA-44 Authorization (PK +
                  sig + u32 slot expiry) + compact Merkle proof; forged Ed25519
                  alone fails
                </td>
                <td>
                  Shor recovers scalar a from A = a*B, NOT the 32 B SHA-512
                  preimage seed; registry accepts only a verified STARK receipt,
                  never an Ed25519 sig
                </td>
              </tr>
              <tr>
                <td>
                  <strong>On-Chain Footprint &amp; Tx Count</strong>
                </td>
                <td>
                  1 registration tx; 82 B registry PDA (down from 114 B in #67);
                  default 3-scheme key set is 7 B (#68); Update is 4,056 B /
                  4,096 B v1 tx (~1,337k CU, max 7 schemes)
                </td>
                <td>
                  ~109 KB proof split across ~30 v1 (4 KiB) txs (&lt;820k CU
                  each), or ~4x more (~120) legacy 1,232 B txs; one-time final
                  entry per key
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Proving / Client Cost</strong>
                </td>
                <td>Milliseconds (standard ML-DSA-44 keygen + Merkle root)</td>
                <td>~5-15 s proving time, ~0.8-1 GB RAM per wallet</td>
              </tr>
              <tr>
                <td>
                  <strong>200ms Slot &amp; Adversarial DoS</strong>
                </td>
                <td>
                  Single-slot finality (200ms slot); u32 expiry (updated_slot +
                  expiry, ~27 yr horizon) + sequence counter + Close
                  UpdatedThisSlot check stops replay of abandoned or
                  recreated-account Update/Close txs
                </td>
                <td>
                  Streaming/buffered chunk hash commitments make chunk
                  submission permissionless so attackers cannot corrupt or stall
                  a session; mass post-Q-Day panic (~30 txs/wallet) still
                  contends for 200ms block space
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Operational Coverage</strong>
                </td>
                <td>Only protects wallets that actively opt in before Q-Day</td>
                <td>
                  Rescues dormant, cold, or unmigrated Ed25519 wallets that kept
                  their 32 B seed (does NOT rescue raw scalar-only keys without
                  a seed)
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="replay-footnote">
          <strong>Audit receipts &amp; caveats:</strong> Read-only Solana
          mainnet RPC snapshot at finalized slot <code>484,121,804</code>{" "}
          (2026-12-21 08:43:34 CET, 200ms slot baseline). On-curve
          classification uses Ed25519 curve decompression on each{" "}
          <code>ProgramData</code> upgrade authority pubkey. Raw
          machine-readable JSON:{" "}
          <a
            href="./mainnet-exposure.json"
            target="_blank"
            rel="noopener noreferrer"
          >
            mainnet-exposure.json
          </a>
          .
        </p>
      </section>
    </>
  );
}
