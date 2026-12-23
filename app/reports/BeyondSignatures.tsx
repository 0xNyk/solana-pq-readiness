import TableScroll from "../TableScroll";
import {
  confidential_tokens,
  features,
  read_at_utc,
  slot,
  validators,
} from "../../public/mainnet-cryptography.json";

const since = (name: keyof typeof features) =>
  features[name].active_since_slot.toLocaleString("en-US");
const github = "https://github.com/";
const simds =
  github +
  "solana-foundation/solana-improvement-documents/blob/5000a473311a39a67fca8f40427b2b9c5d3ef328/proposals/";
const tokens = new Intl.ListFormat("en-GB").format(
  confidential_tokens.map((t) => t.token),
);
// Rounding down keeps 99.9998% from reading as all of the stake.
const stake = Math.floor(validators.stake_with_bls_key_pct * 100) / 100;

const rows = [
  {
    name: "Confidential transfers",
    basis: "ElGamal encryption and Pedersen commitments on Curve25519",
    risk: "Encrypted balances and amounts are public on the ledger. Anyone can save them now and decrypt them later. An attacker could also forge the proofs that keep hidden balances correct.",
    start: "Privacy risk exists today",
    urgent: true,
    mainnet: `The proof program was switched off at slot ${since("confidential_proofs_disabled")} and back on at slot ${since("confidential_proofs_reenabled")}. Several tokens have the feature set up, including ${tokens}. For these, the issuer must approve each account that uses it. We did not measure how many do.`,
    sources: [
      [
        "Encryption source",
        github +
          "solana-program/zk-elgamal-proof/blob/eac70cf565329e608b3d4b94458417434c0bfef7/zk-sdk/src/encryption/elgamal.rs",
      ],
      [
        "Token-2022 account layout",
        github +
          "solana-program/token-2022/blob/23050008d15d60009e59f751df398b20ee801fa8/interface/src/extension/confidential_transfer/mod.rs",
      ],
    ],
  },
  {
    name: "Groth16 proofs",
    basis: "Pairings on BN254 or BLS12-381",
    risk: "An attacker could recover the secrets behind a public verifying key and prove false statements. A program that trusts the proof would accept them.",
    start: "Starts when such a machine exists",
    urgent: false,
    mainnet: `Programs gained BN254 support at slot ${since("bn254_syscalls")} and BLS12-381 support at slot ${since("bls12_381_syscalls")}. Light Protocol checks Groth16 proofs for compressed accounts.`,
    sources: [
      ["SIMD-0388", simds + "0388-bls12-381-syscalls.md"],
      [
        "Light Protocol verifier",
        github +
          "Lightprotocol/light-protocol/blob/bec7b830250126e1f6a2993872599f45af6e0aa0/program-libs/verifier/README.md",
      ],
    ],
  },
  {
    name: "Validator votes",
    basis: "BLS signatures on BLS12-381",
    risk: "An attacker could derive voting keys from the public keys in vote accounts. With keys for enough of the stake, they could forge the votes that finalize blocks.",
    start: "Starts when such a machine exists",
    urgent: false,
    mainnet: `Alpenglow has been active since slot ${since("alpenglow")}. ${validators.with_bls_key} of ${validators.with_stake} validators with stake publish a BLS key. They hold more than ${stake}% of the stake.`,
    sources: [
      ["SIMD-0326", simds + "0326-alpenglow.md"],
      ["SIMD-0387", simds + "0387-bls-pubkey-management-in-vote-account.md"],
    ],
  },
];

export default function BeyondSignatures() {
  return (
    <section
      id="beyond-signatures"
      className="replay-section"
      aria-labelledby="beyond-signatures-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            Mainnet slot {slot.toLocaleString("en-US")} ·{" "}
            {read_at_utc.slice(0, 16).replace("T", " ")} UTC
          </div>
          <h2 id="beyond-signatures-heading">
            What post-quantum wallets do not fix
          </h2>
          <p className="sim-sub">
            Three other parts of Solana also rely on math that a large quantum
            computer could break. ML-DSA-44 wallet signatures protect none of
            them.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href="/mainnet-cryptography.json"
          target="_blank"
          rel="noreferrer"
        >
          Download the data
        </a>
      </div>
      <TableScroll>
        <table
          className="replay-table beyond-table"
          aria-label="Quantum risks beyond wallet signatures"
        >
          <thead>
            <tr>
              <th>Part of Solana</th>
              <th>What an attacker could do</th>
              <th>On mainnet today</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <td>
                  <strong>{row.name}</strong>
                  <small>{row.basis}</small>
                </td>
                <td>
                  <span className={row.urgent ? "tag-red" : "tag-gold"}>
                    {row.start}
                  </span>
                  <p>{row.risk}</p>
                </td>
                <td>
                  <p>{row.mainnet}</p>
                  <p>
                    {row.sources.map(([label, href], i) => (
                      <span key={href}>
                        {i > 0 && " · "}
                        <a href={href} target="_blank" rel="noreferrer">
                          {label}
                        </a>
                      </span>
                    ))}
                  </p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="replay-footnote">
        We searched every merged Solana proposal on December 23, 2026. Only
        SIMD-0759 adds post-quantum signatures, and only to transactions.
        SIMD-0296 names Winternitz signatures as one use for larger
        transactions. Quantumglow, planned for the end of 2027, aims to replace
        the validator signatures. See{" "}
        <a href="#pq-roadmap">the migration roadmap</a>.
      </p>
      <p className="replay-footnote">
        ML-DSA itself rests on lattice problems. In November 2026 Anthropic
        published{" "}
        <a
          href="https://github.com/anthropics/formal-math/tree/main/lattices"
          target="_blank"
          rel="noreferrer"
        >
          faster quantum algorithms for some of them
        </a>
        . Two outside reviews agree that this does not break ML-DSA at the sizes
        in use.{" "}
        <a
          href="https://cirg.org/statements/1/"
          target="_blank"
          rel="noreferrer"
        >
          One
        </a>{" "}
        advises the highest security level an application can support; ML-DSA-44
        is the lowest of the three.{" "}
        <a
          href="https://blog.trailofbits.com/2026/12/01/answering-your-questions-about-anthropics-lattice-cryptography-results/"
          target="_blank"
          rel="noreferrer"
        >
          The other
        </a>{" "}
        advises no immediate action. V2 transactions name their signature
        scheme, so Solana can add another one later.
      </p>
    </section>
  );
}
