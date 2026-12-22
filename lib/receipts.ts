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
      "The static wire-limit pass does not cover BAM ingest. At 4e860363, BAM hard-rejects 100% of SIMD-0759 v2 ML-DSA-44 transactions, and measured 5-tx bundle capacity falls from 2,291 Ed25519 bundles to 457 one-signer ML-DSA-44 bundles (5.01x).",
    links: [
      { href: "/#jito-bundle-receipt", label: "Dec 22 Jito bundle receipt" },
    ],
  },
  {
    repo: "firedancer-io/firedancer",
    summary:
      "This row is the static scan of 606260d2. Separate Dec 22 receipts pin firedancer f37f01eb, where both QUIC TLS buffers are 2,048 B and abort ML-KEM-768 handshakes, and closed Falcon PR #9446 (0db222e1) has 5 consensus bugs.",
    links: [
      {
        href: "/#firedancer-quic-receipt",
        label: "Dec 22 QUIC and Rotor receipt",
      },
      {
        href: "/#falcon512-diff-receipt",
        label: "Falcon-512 differential fuzz receipt",
      },
    ],
  },
  {
    repo: "Squads-Protocol/v4",
    summary:
      "This v4 score is a static scan of 8c41b259. The Dec 22 Falcon-512 receipt measures Blueshift solana-falcon512 0ee114f6 and vector-falcon512 57eda6bd: 0 divergences versus PQClean in 150,000 cases, and 0 of 100 signatures match NIST FN-DSA.",
    links: [
      {
        href: "/#falcon512-diff-receipt",
        label: "Dec 22 Falcon-512 receipt",
      },
    ],
  },
  {
    repo: "apfitzge/agave",
    summary:
      "The 90/100 score is the static scan of 6f54b247. The Dec 22 Quantumglow receipt is a separate 8-core measurement: one leanVM 2-to-1 merge takes 231.1 ms and misses a 200 ms slot. Modeled 64-core projections still miss 200 ms.",
    links: [
      {
        href: "/#quantumglow-stark-receipt",
        label: "Dec 22 Quantumglow STARK receipt",
      },
    ],
  },
  {
    repo: "anza-xyz/agave",
    summary:
      "The 70/100 score is the static scan of 0b6de5d0. The Dec 22 Quantumglow STARK receipt measures leanVM e3869eba and Plonky3 PR #2533, not this commit. A single 2-to-1 merge takes 231.1 ms on an 8-core Xeon.",
    links: [
      {
        href: "/#quantumglow-stark-receipt",
        label: "Dec 22 Quantumglow STARK receipt",
      },
    ],
  },
];

const byRepo = new Map(receiptCallouts.map((item) => [item.repo, item]));

export function receiptFor(repo: string): ReceiptCallout | undefined {
  return byRepo.get(repo);
}
