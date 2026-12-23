export interface ReceiptCalloutLink {
  href: string;
  label: string;
}

export interface ReceiptCallout {
  repo: string;
  summary: string;
  links: ReceiptCalloutLink[];
}

// Static scores stay on the scanned commit. These notes point at separate
// Dec 22 measurements and name that split in the summary.
export const receiptCallouts: ReceiptCallout[] = [
  {
    repo: "jito-foundation/jito-solana",
    summary:
      "The static wire-limit check does not cover BAM ingest. At 4e860363, BAM hard-rejects 100% of SIMD-0759 v2 ML-DSA-44 transactions, and measured 5-tx bundle capacity falls from 2,291 Ed25519 bundles to 457 one-signer ML-DSA-44 bundles (5.01x).",
    links: [
      {
        href: "/research/#jito-bundle-receipt",
        label: "Dec 22 Jito bundle receipt",
      },
    ],
  },
  {
    repo: "firedancer-io/firedancer",
    summary:
      "The Dec 22 study reports that both 2,048 B QUIC TLS buffers at Firedancer f37f01eb abort ML-KEM-768 handshakes. The separate Falcon study reports 5 consensus bugs in closed PR #9446 at 0db222e1.",
    links: [
      {
        href: "/research/#firedancer-quic-receipt",
        label: "Dec 22 QUIC and Rotor receipt",
      },
      {
        href: "/research/#falcon512-diff-receipt",
        label: "Falcon-512 differential fuzz receipt",
      },
    ],
  },
  {
    repo: "Squads-Protocol/v4",
    summary:
      "The Dec 22 Falcon-512 study tested Blueshift solana-falcon512 0ee114f6 and vector-falcon512 57eda6bd. It found 0 divergences versus PQClean in 150,000 cases, and 0 of 100 signatures matched NIST FN-DSA.",
    links: [
      {
        href: "/research/#falcon512-diff-receipt",
        label: "Dec 22 Falcon-512 receipt",
      },
    ],
  },
  {
    repo: "apfitzge/agave",
    summary:
      "In a Dec 22 test of STARK vote aggregation, one leanVM 2-to-1 merge took 231.1 ms on 8 cores, longer than a 200 ms slot. Quantumglow avoids this step.",
    links: [
      {
        href: "/research/#quantumglow-stark-receipt",
        label: "Dec 22 STARK aggregation receipt",
      },
    ],
  },
  {
    repo: "anza-xyz/agave",
    summary:
      "A Dec 22 test of STARK vote aggregation used leanVM e3869eba and Plonky3 PR #2533. One 2-to-1 merge took 231.1 ms on an 8-core Xeon. Quantumglow avoids this step.",
    links: [
      {
        href: "/research/#quantumglow-stark-receipt",
        label: "Dec 22 STARK aggregation receipt",
      },
    ],
  },
];

const byRepo = new Map(receiptCallouts.map((item) => [item.repo, item]));

export function receiptFor(repo: string): ReceiptCallout | undefined {
  return byRepo.get(repo);
}
