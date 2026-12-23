import TableScroll from "../TableScroll";
import Programs from "../Programs";
import {
  programs,
  summary,
  programs_verified_at_utc,
  programs_verified_slot,
  recovery_comparison,
  sbpf_v3_only,
} from "../../public/mainnet-exposure.json";

const slot = programs_verified_slot.toLocaleString("en-US");
const captured =
  programs_verified_at_utc.slice(0, 16).replace("T", " ") + " UTC";
const total = summary.total_programs_audited;
const share = (count: number, percent: number) =>
  `${count} / ${total} (${percent.toFixed(1)}%)`;

const v3Since = new Date(sbpf_v3_only.active_since_utc).toLocaleDateString(
  "en-US",
  { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" },
);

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
              Read-only mainnet RPC audit · Finalized slot {slot} · {captured}
            </div>
            <h2 id="exposure-heading">Solana Mainnet Quantum Exposure</h2>
            <p className="sim-sub">
              The table shows who can upgrade each program and what its deployed
              bytecode contains. An off-curve authority alone tells us little
              about the signers behind it. Drift now runs as Velocity under a
              new program ID. The old program is still deployed, but its latest
              1,000 transactions all failed when we checked on December 23,
              2026.
            </p>
          </div>
          <span className="bench-cluster-pill">
            {programs.length} Programs · Slot {slot}
          </span>
        </div>

        <div className="replay-kpis exposure-kpis">
          <div className="replay-kpi">
            <span className="replay-kpi-label">Immutable Programs</span>
            <strong className="replay-kpi-val is-mint">
              {share(summary.immutable_count, summary.immutable_pct)}
            </strong>
            <small>
              Including SPL Token, Metaplex Token Metadata, Squads v3 &amp; v4
            </small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">PDA / Multisig Auth</span>
            <strong className="replay-kpi-val is-gold">
              {share(
                summary.pda_or_multisig_count,
                summary.pda_or_multisig_pct,
              )}
            </strong>
            <small>
              Off-curve PDAs; underlying governance signers remain Ed25519
            </small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">On-Curve Key</span>
            <strong className="replay-kpi-val is-red">
              {share(summary.eoa_on_curve_count, summary.eoa_on_curve_pct)}
            </strong>
            <small>A single Ed25519 public key controls upgrades</small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Built for sBPF v3</span>
            <strong className="replay-kpi-val is-gold">
              {summary.sbpf_v3_count} / {summary.deployed_count}
            </strong>
            <small>
              {summary.needs_v3_rebuild_count} need a v3 rebuild before their
              next upgrade
            </small>
          </div>
          <div className="replay-kpi">
            <span className="replay-kpi-label">Classical Crypto Found</span>
            <strong className="replay-kpi-val is-gold">
              {summary.classical_crypto_count} / {summary.deployed_count}
            </strong>
            <small>
              System calls or verifier addresses for secp256k1, Curve25519,
              Ed25519, P-256, pairings or ElGamal proofs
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
              1. Mainnet program check ({programs.length} Programs)
            </h3>
            <p className="exp-sub-note">
              Since {v3Since}, mainnet refuses every deploy and upgrade built
              for sBPF v0, v1 or v2, except core program upgrades that
              validators vote in. Programs already on chain keep running. Of{" "}
              {summary.deployed_count} deployed programs here,{" "}
              {summary.sbpf_v3_count} run v3 and{" "}
              {summary.needs_v3_rebuild_count} must be rebuilt before they can
              ship any change, including a post-quantum one.
            </p>
            <p className="exp-sub-note">
              Validators decode transactions, so programs have no V2 decoder to
              pass or fail. The {summary.reads_instructions_count} programs that
              carry the address of the instructions sysvar can look at the
              transaction around them. Test those with V2 first.
            </p>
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
              On December 21, 2026, <code>pqtracker.xyz/oracles/</code> reported
              no mainnet PQ signatures across 17 tracked oracle networks. Even
              if Solana user accounts migrate to ML-DSA-44 or Falcon-512, forged
              classical price-feed or bridge attestations still drain lending,
              perps, and bridged pools.
            </p>
          </div>
        </div>

        <TableScroll>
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
        </TableScroll>

        <div className="exposure-subhead-row exposure-subhead-spaced">
          <div>
            <h3 className="exposure-subhead" id="wallet-recovery">
              3. Q-Day wallet recovery paths
            </h3>
            <p className="exp-sub-note">
              The PQ Key Registry lets owners register in advance. Starkraft
              explores migration for owners who still have their original seed.
              Neither registry moves funds on its own.
            </p>
          </div>
        </div>

        <TableScroll>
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
                    #67 (merged) · Update and close
                  </a>{" "}
                  <a
                    href="https://github.com/solana-program/pq-key-registry/blob/c9fedb9979a0d928b78c2cc9db03fadb90734958/docs/PROTOCOL.md#registry-account"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Account layout
                  </a>
                </td>
                <td className="tx-links">
                  <a
                    href="https://github.com/blueshift-gg/starkraft"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Starkraft key proofs (config 33)
                  </a>{" "}
                  <a href="#starkraft">View prototype and PR #7</a>
                </td>
              </tr>
              {recovery_comparison.slice(1).map((row) => (
                <tr key={row.dimension}>
                  <td>
                    <strong>{row.dimension}</strong>
                  </td>
                  <td>{row.pq_key_registry}</td>
                  <td>{row.starkraft}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>

        <p className="replay-footnote">
          We read the program records at finalized slot <code>{slot}</code> (
          {captured}). On-curve classification uses Ed25519 curve decompression
          on each <code>ProgramData</code> upgrade authority pubkey. We list
          classical cryptography when the bytecode calls one of its system calls
          or holds the address of a verification program. The code may never use
          it, and we can miss cryptography that is compiled into the program.
          Validators can still change core programs such as Stake through a
          feature vote. Download the program records in{" "}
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
