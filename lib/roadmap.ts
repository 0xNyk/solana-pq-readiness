import protocol from "../data/protocol-map.json";
import { offlineSigners } from "./offlineSigners";
import { reportPath } from "./site";

// Checked by hand against the linked sources. Update `checked` with every change.
export const checked = "December 26, 2026";

const simd =
  "https://github.com/solana-foundation/solana-improvement-documents";
const news = "https://solana.com/news/";
const announcement =
  news +
  "solana-accelerates-post-quantum-roadmap-to-february-including-consensus";
const firstPlan = news + "solana-is-going-post-quantum";
export const links = {
  announcement,
  firstPlan,
  signing: "https://solana.com/upgrades/post-quantum-transaction-signing",
  registry: "https://github.com/solana-program/pq-key-registry",
  betaLimits:
    "https://github.com/anza-xyz/agave/blob/v5.0.0-beta.0/runtime-transaction/src/transaction_limits.rs",
  placeholder: "https://github.com/anza-xyz/agave-block-production/pull/136",
  nonces: simd + "/pull/723",
};

// "done" is live or accepted, "partial" is under way, "none" has not started.
export type Tone = "done" | "partial" | "none";
export type Step = { text: string; tone: Tone; href?: string };

export const protections: {
  name: string;
  target: string;
  today: string;
  next: string;
}[] = [
  {
    name: "Your funds",
    target: "February 2027",
    today:
      "Every mainnet transaction still needs an Ed25519 signature, which a large quantum computer could forge.",
    next: "ML-DSA-44 keys can sign and pay fees. You opt in by moving funds to a new address.",
  },
  {
    name: "Finalized blocks",
    target: "February 2027",
    today:
      "Validators vote with elliptic-curve keys. Someone who breaks them could fake proof that a block is final.",
    next: "Validators also sign finalized blocks with ML-DSA-44. Exchanges can choose to wait for that proof. It only helps while stake records can be trusted, so not if Ed25519 breaks while it still controls stake.",
  },
  {
    name: "A running network",
    target: "End of 2027",
    today: "Producing blocks also depends on elliptic-curve signatures.",
    next: "Quantumglow replaces them with hash-based signatures, so the network can keep running.",
  },
  {
    name: "Backup keys",
    target: "December 2026",
    today:
      "The registry is a demo. It is not audited and has no fixed program address.",
    next: "Holders register post-quantum keys before an attack. If Ed25519 breaks, validators would need an update before they accept those keys.",
  },
];

export const upgrades: {
  name: string;
  target: string;
  steps: [Step, Step, Step, Step, Step];
}[] = [
  {
    name: "8 KB transactions",
    target: "Jan 2027",
    steps: [
      {
        text: "SIMD-0742 merged",
        tone: "done",
        href: simd + "/pull/742",
      },
      {
        text: "On a branch",
        tone: "partial",
        href: "https://github.com/anza-xyz/agave-block-production/pull/106",
      },
      {
        text: "PR #13199, in progress",
        tone: "partial",
        href: "https://github.com/firedancer-io/firedancer/pull/13199",
      },
      { text: "Active", tone: "done" },
      { text: "Off", tone: "none" },
    ],
  },
  {
    name: "12 KB transactions",
    target: "Feb 2027",
    steps: [
      {
        text: "SIMD-0791 open",
        tone: "partial",
        href: simd + "/pull/791",
      },
      { text: "None found", tone: "none" },
      { text: "None found", tone: "none" },
      { text: "Refused", tone: "none" },
      { text: "Off", tone: "none" },
    ],
  },
  {
    name: "ML-DSA-44 signatures (V2 transactions)",
    target: "Feb 2027",
    steps: [
      {
        text: "SIMD-0759 merged",
        tone: "done",
        href: simd + "/pull/759",
      },
      {
        text: "Development build",
        tone: "partial",
        href: links.signing,
      },
      {
        text: "PR #13202, rough draft",
        tone: "partial",
        href: "https://github.com/firedancer-io/firedancer/pull/13202",
      },
      { text: "Active", tone: "done" },
      { text: "Off", tone: "none" },
    ],
  },
  {
    name: "Post-quantum finality",
    target: "Feb 2027",
    steps: [
      {
        text: "SIMD-0772 merged",
        tone: "done",
        href: simd + "/pull/772",
      },
      {
        text: "PR #17677, draft",
        tone: "partial",
        href: "https://github.com/anza-xyz/agave/pull/17677",
      },
      { text: "None found", tone: "none" },
      { text: "Not listed", tone: "none" },
      { text: "Off", tone: "none" },
    ],
  },
];

// Read from the feature accounts on each cluster. Edgenet starts with its features on.
export const gates = [
  ["4 KB V1 transactions", "Active", "Active", "Active", "Active"],
  ["96 account locks (SIMD-0596)", "Off", "Off", "Off", "No account"],
  ["128 account locks", "Off", "Off", "Off", "No account"],
  ["8 KB V1 transactions (SIMD-0742)", "Off", "Off", "Off", "Active"],
  ["V2 transactions (SIMD-0759)", "Off", "Off", "Off", "Active"],
];

export type Milestone = {
  date: string;
  title: string;
  note?: string;
  status: "Shipped" | "Tested" | "Running" | "Planned";
  href: string;
};
export const past: Milestone[] = [
  {
    date: "Jan 2025",
    title: "Blueshift’s Winternitz Vault",
    note: "A quantum-resistant vault, built as a program.",
    status: "Shipped",
    href: announcement,
  },
  {
    date: "Jul 2026",
    title: "Quantumglow design published",
    note: "Anza’s plan for post-quantum consensus.",
    status: "Shipped",
    href: firstPlan,
  },
  {
    date: "Sep 2026",
    title: "Transactions grow to 4 KB",
    note: "The V1 format raised the limit from 1,232 to 4,096 bytes.",
    status: "Shipped",
    href: firstPlan,
  },
  {
    date: "Oct 2026",
    title: "Alpenglow consensus on mainnet",
    note: "Quantumglow builds on it.",
    status: "Shipped",
    href: announcement,
  },
  {
    date: "Oct 2026",
    title: "First post-quantum prototype cluster",
    note: "Anza ran Agave with post-quantum signatures.",
    status: "Tested",
    href: announcement,
  },
  {
    date: "Dec 2026",
    title: "Squads tests a post-quantum multisig on mainnet",
    note: "The Foundation lists it with ML-DSA-44 and Falcon-512. We found no public release yet.",
    status: "Tested",
    href: announcement,
  },
  {
    date: "Dec 2026",
    title: "Edgenet opens",
    note: "A public test cluster that runs V2 transactions.",
    status: "Running",
    href: "https://edgenet.solana.com",
  },
];
export const planned: Milestone[] = [
  {
    date: "Dec 2026",
    title: "Registry for backup keys",
    note: "Still a demo on December 24.",
    status: "Planned",
    href: links.registry,
  },
  {
    date: "Jan 2027",
    title: "Transactions grow to 8 KB",
    note: "Leaves 4,458 bytes for the message with one ML-DSA-44 signer.",
    status: "Planned",
    href: simd + "/pull/742",
  },
  {
    date: "Feb 2027",
    title: "Transactions grow to 12 KB",
    note: "Leaves 8,554 bytes with one signer. The proposal is not accepted yet.",
    status: "Planned",
    href: simd + "/pull/791",
  },
  {
    date: "Feb 2027",
    title: "ML-DSA-44 signatures on mainnet",
    note: "Part of Solana 3.0, with Agave 5.0 and Firedancer 27.01.",
    status: "Planned",
    href: links.signing,
  },
  {
    date: "Feb 2027",
    title: "Post-quantum finality on mainnet",
    status: "Planned",
    href: simd + "/pull/772",
  },
  {
    date: "End of 2027",
    title: "Quantumglow on mainnet",
    status: "Planned",
    href: announcement,
  },
];

const nonces = protocol.proposals.find((p) => p.id === "SIMD-0723");
const impl = nonces?.implementations.find((i) => i.client === "Agave");
const implementationLinks: [string, string][] = [];
if (impl?.evidence && "number" in impl.evidence) {
  implementationLinks.push([
    `Agave #${impl.evidence.number} · ${impl.status}`,
    impl.evidence.url,
  ]);
}

export const roles: {
  id?: string;
  name: string;
  text: string;
  links: [string, string][];
}[] = [
  {
    name: "Holders",
    text: "Nothing to do yet. Your address will not become post-quantum by itself. Once your wallet supports it, you move your funds to a new address. Exchanges and custodians are expected to migrate for you.",
    links: [["See wallet progress", "/ecosystem/#wallet-custody-matrix"]],
  },
  {
    name: "Wallets and SDKs",
    text: "Read and sign V2 transactions on Edgenet. Kit and web3.js have experimental releases. Allow 8,192 bytes per V2 transaction, and plan for 12,288.",
    links: [
      [
        "See the releases",
        "https://github.com/solana-foundation/solana-com/blob/main/apps/media/content/posts/solana-changelog-december-24-2026.mdx",
      ],
      ["Compare SDKs", "/transactions/#sdk-tests"],
      ["Plan a transaction", "/transactions/#simulator"],
    ],
  },
  {
    name: "Apps and programs",
    text: "Programs with standard signer checks keep working. Do not reject off-curve signers, because every ML-DSA-44 address is off-curve. V2 has no address lookup tables, so list every account in the transaction. A separate proposal, SIMD-0741, would remove V0, the format that uses them. No date is set.",
    links: [
      ["Check your code", "/developers/#raise-your-score"],
      [
        "Read about V0 removal",
        "https://solana.com/upgrades/transaction-v0-removal",
      ],
    ],
  },
  {
    name: "RPC providers and indexers",
    text: "Pass maxSupportedTransactionVersion: 2 on reads. Stop assuming that a signature has 64 bytes or that the first one identifies the transaction.",
    links: [["Test your reader", "/developers/#runtime-tests"]],
  },
  {
    name: "Validators",
    text: "Run Agave 5.0 or Firedancer 27.01 when they ship. SIMD-0772 also requires you to register an ML-DSA-44 key for your vote account. Without one, the account loses its place in consensus once the second feature gate is active.",
    links: [
      ["Prepare for 8 KB", "/research/#tpu-operator-reqs"],
      ["Compare clients", "/ecosystem/#validator-clients"],
    ],
  },
  {
    id: "offline-signing",
    name: "Custody and offline signing",
    text: "SIMD-0723 proposes removing durable nonces. Identify workflows that rely on delayed signing and compare the deployment and audit status of potential replacements. An implementation PR alone does not establish activation.",
    links: [
      ["Check activation", "/sync/?simd=0723#protocol-map"],
      ...implementationLinks,
      ...offlineSigners.map(({ name, repo }): [string, string] => [
        name + " report",
        reportPath(repo) + "#pq-evidence",
      ]),
      [
        "Read the guidance",
        "https://solana.com/upgrades/durable-nonce-deprecation",
      ],
      ["Read SIMD-0723", links.nonces],
    ],
  },
];
