import type { ReactNode } from "react";
import snapshot from "../../data/scoreboard.json";

const starkraftPr = [...snapshot.open_prs, ...snapshot.closed_prs].find(
  (pr) => pr.repo === "blueshift-gg/starkraft" && pr.number === 7,
);

function PrototypeCard({
  id,
  meta,
  href,
  title,
  slug,
  description,
  metrics,
  boundaryLabel,
  boundary,
  links,
  children,
}: {
  id?: string;
  meta: string;
  href: string;
  title: string;
  slug: string;
  description: string;
  metrics?: { label: string; items: string[] };
  boundaryLabel: string;
  boundary: string;
  links?: { href: string; label: string }[];
  children?: ReactNode;
}) {
  return (
    <article id={id} className="cp-card">
      <div className="cp-card-top">
        <span className="cp-badge cp-badge-unscored">Unscored</span>
        <span className="cp-badge cp-badge-meta">{meta}</span>
      </div>
      <h3 className="cp-card-title">
        <a href={href} target="_blank" rel="noopener noreferrer">
          {title}
        </a>
      </h3>
      <div className="cp-repo-slug">{slug}</div>
      <p className="cp-card-desc">{description}</p>
      {metrics && (
        <div className="cp-metrics" aria-label={metrics.label}>
          {metrics.items.map((item) => (
            <span key={item} className="cp-metric-chip">
              {item}
            </span>
          ))}
        </div>
      )}
      <div className="cp-boundary">
        <span className="cp-boundary-label">{boundaryLabel}</span>
        <p>{boundary}</p>
      </div>
      {children}
      {links && (
        <div className="cp-links">
          {links.map((link) => {
            const external = link.href.startsWith("http");
            return (
              <a
                key={link.href}
                className="cp-link-pill"
                href={link.href}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
              >
                {link.label}
              </a>
            );
          })}
        </div>
      )}
    </article>
  );
}

export default function Community() {
  return (
    <section
      id="community-prototypes"
      className="replay-section cp-section"
      aria-labelledby="community-prototypes-heading"
    >
      <div className="replay-head cp-head">
        <div className="cp-head-copy">
          <div className="cp-eyebrow-row">
            <span className="cp-unscored-pill">UNSCORED</span>
            <span className="sim-eyebrow cp-eyebrow">
              COMMUNITY &amp; RESEARCH PROTOTYPES
            </span>
          </div>
          <h2 id="community-prototypes-heading">
            Community &amp; Research Prototypes
          </h2>
          <p className="sim-sub">
            The main readiness index scores production mainnet protocols,
            wallets, and SDKs only. This unscored section tracks early-stage PQ
            prototypes, off-chain verifiers, formal models, and conformance
            suites with explicit trust boundaries.
          </p>
        </div>
        <a
          className="cp-cta-pill"
          href="https://github.com/0xNyk/solana-pq-readiness/issues/new"
          target="_blank"
          rel="noopener noreferrer"
        >
          Submit via PR or issue →
        </a>
      </div>

      <div className="cp-grid">
        <PrototypeCard
          meta="Registry · Rust"
          href="https://github.com/Solizardking/pqai"
          title="PQai"
          slug="Solizardking/pqai"
          description="Post-quantum key-commitment registry exploring a migration path toward PQ authorization for Solana applications."
          boundaryLabel="Trust boundary"
          boundary="Authority mutations use classical signatures. Experimental prototype; not deployed on-chain PQ enforcement."
        >
          <div className="cp-companions">
            <span className="cp-companions-label">Companion repos</span>
            <ul className="cp-companion-list">
              <li>
                <a
                  className="cp-link-pill"
                  href="https://github.com/Solizardking/pQ-verifier"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Solizardking/pQ-verifier
                </a>
                <span>
                  Off-chain RustCrypto ML-DSA-44 intent verifier (experimental,
                  unaudited).
                </span>
              </li>
              <li>
                <a
                  className="cp-link-pill"
                  href="https://github.com/Solizardking/PqRegistry-Lean-package"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Solizardking/PqRegistry-Lean-package
                </a>
                <span>
                  Dependency-free Lean 4 model of registry transitions and
                  encodings.
                </span>
              </li>
            </ul>
          </div>
        </PrototypeCard>

        <PrototypeCard
          meta="Vault Prototype · Rust"
          href="https://github.com/Solizardking/bunker-mode"
          title="Bunker Mode"
          slug="Solizardking/bunker-mode"
          description="Unaudited 3-of-3 cold-storage vault prototype using Ed25519 attesters (optional FN-DSA check), paired with a separate EdgeNet two-party ML-DSA-44 TxV2 co-signing demo."
          metrics={{
            label: "Reported co-signing demo payload sizes",
            items: ["4,145 B partial", "7,814 B co-signed"],
          }}
          boundaryLabel="Trust boundary"
          boundary="Unaudited vault; no ML-DSA or SLH-DSA on-chain enforcement. Co-signing sizes are simulation evidence only, not a confirmed tx or vault execution."
          links={[
            {
              href: "https://github.com/Solizardking/bunker-mode",
              label: "Repository",
            },
            {
              href: "https://github.com/Solizardking/solana-pq-readiness/blob/ae8b36acc1463128f79541d6f859c48a905ee4b8/docs/PQAI-BUNKER-EVIDENCE.md",
              label: "Evidence packet",
            },
          ]}
        />

        <PrototypeCard
          meta="Conformance Suite · JS"
          href="https://github.com/SrMessiSOL/solana-txv2-conformance"
          title="solana-txv2-conformance"
          slug="SrMessiSOL/solana-txv2-conformance"
          description="Edgenet and local Agave TxV2 conformance suite testing ordered IDs in mixed Legacy/v0/TxV2 blocks, execution status by ID, WebSocket reconnect confirmation retries, and Ed25519 vs ML-DSA-44 Token-2022 fee epochs."
          boundaryLabel="Scope boundary"
          boundary="Recorded runs from Dec 19-20, 2026. Public Edgenet rejected ID-only block requests (-32602); local Agave passes do not establish public RPC support."
          links={[
            {
              href: "https://github.com/SrMessiSOL/solana-txv2-conformance",
              label: "Repository",
            },
            {
              href: "https://srmessisol.github.io/solana-txv2-conformance/",
              label: "Interactive dashboard",
            },
          ]}
        />

        <PrototypeCard
          meta="sBPF Arena · Merged PR #2"
          href="https://github.com/JoeStrangeQ/ratum-verify"
          title="Ratum PQC & sBPF Arena"
          slug="JoeStrangeQ/ratum-verify"
          description="Static sBPF bytecode scanner and live PQC Arena at ratum.xyz. PR #2 merged Dec 21, 2026, pinning solana-pq-recovery-vault and solana-pq-oracle-quorum as the first two 5/5 PQC-NATIVE entries with bit-for-bit Edgenet ELF SHA-256 verification."
          metrics={{
            label: "Pinned Edgenet 5/5 PQC-NATIVE ELF sizes",
            items: ["19,592 B vault ELF", "38,536 B oracle ELF"],
          }}
          boundaryLabel="Verification boundary"
          boundary="Click-to-audit fetches live Edgenet programdata via allowlisted RPC and checks ELF SHA-256 parity against ratum-bench/v1 submissions."
          links={[
            {
              href: "https://github.com/JoeStrangeQ/ratum-verify/pull/2",
              label: "Merged PR #2",
            },
            {
              href: "https://ratum.xyz/",
              label: "ratum.xyz Arena",
            },
          ]}
        />

        <PrototypeCard
          meta="Conformance Suite · Rust"
          href="https://github.com/0xNyk/simd-0772-verifier"
          title="SIMD-0772 Verifier"
          slug="0xNyk/simd-0772-verifier"
          description="Standalone Rust (fips204 v0.4.6) ML-DSA-44 QUIC datagram verifier for an earlier SIMD-0772 draft, with seven interoperability cases. Version 0.2.0 follows the format merged on December 23."
          metrics={{
            label: "Recorded SIMD-0772 verifier results",
            items: ["13/13 tests", "0 mismatches", "96.6 us/verify"],
          }}
          boundaryLabel="Verification boundary"
          boundary="Recorded Dec 22, 2026 at 008d6ffe. All 13 tests passed in debug and release builds. 0 mismatches with the expected results in 7 cases from qavvi, including late-proof-across-rotation: 10 steps, 30 raw QUIC datagrams and 9 ML-DSA-44 verifies. These results are from before version 0.2.0. Off-chain suite only. Does not change scored repository results."
          links={[
            {
              href: "https://github.com/0xNyk/simd-0772-verifier",
              label: "Repository",
            },
            {
              href: "https://github.com/0xNyk/simd-0772-verifier/actions/runs/50950464057",
              label: "CI run",
            },
            {
              href: "https://github.com/solana-foundation/solana-improvement-documents/pull/772",
              label: "SIMD-0772 PR #772",
            },
            {
              href: "/research/#simd-0772-verifier-receipt",
              label: "Dec 22 receipt",
            },
          ]}
        />

        <PrototypeCard
          id="solana-txv2"
          meta="Codec · TypeScript"
          href="https://github.com/0xNyk/solana-txv2"
          title="solana-txv2"
          slug="0xNyk/solana-txv2"
          description="Reads and writes V2 transactions with ML-DSA-44 signers. One file with no dependencies, by the author of SolPQ."
          metrics={{
            label: "Recorded codec results",
            items: ["600,084 transactions", "0 differences"],
          }}
          boundaryLabel="Verification boundary"
          boundary="Recorded Dec 24, 2026 at 22fbabf. On random and damaged transactions it gave the same answer as the two Rust parsers that Agave’s V2 pull request uses, with the network’s limits added. It does not verify signatures and has not been audited."
          links={[
            {
              href: "https://github.com/0xNyk/solana-txv2",
              label: "Repository",
            },
            {
              href: "https://github.com/0xNyk/solana-txv2#how-it-is-tested",
              label: "How it is tested",
            },
          ]}
        />

        <PrototypeCard
          id="starkraft"
          meta="Key migration · Rust"
          href="https://github.com/blueshift-gg/starkraft"
          title="Starkraft"
          slug="blueshift-gg/starkraft"
          description="A wallet owner can prove knowledge of the original 32-byte Ed25519 seed without revealing it. Starkraft verifies the proof on Solana and records a post-quantum key commitment for that wallet."
          boundaryLabel="Trust boundary"
          boundary="Experimental and unaudited. A registry entry records the intended migration. Moving funds requires separate support from the wallet or program that controls them."
          links={[
            {
              href: "#wallet-recovery",
              label: "Compare recovery paths",
            },
            {
              href: "https://github.com/blueshift-gg/starkraft/blob/master/SECURITY.md",
              label: "Security model",
            },
          ]}
        >
          {starkraftPr && (
            <div className="cp-companions">
              <span className="cp-companions-label">Verifier changes</span>
              <a
                className="cp-link-pill"
                href={starkraftPr.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                PR #{starkraftPr.number} · {starkraftPr.status.toLowerCase()}
              </a>
              <p className="cp-card-desc">
                Checks that verification consumes the entire proof before the
                program issues a receipt.
              </p>
            </div>
          )}
        </PrototypeCard>
      </div>
    </section>
  );
}
