export const reportPages = {
  "/roadmap/": {
    name: "Roadmap",
    title: "The post-quantum roadmap for Solana",
    description:
      "What is live, what is planned and what you need to do, for larger transactions, ML-DSA-44 signatures, post-quantum finality and Quantumglow. Checked against the original sources.",
    sections: {
      "pq-roadmap": "Where Solana stands",
      "upgrade-progress": "Upgrade progress",
      "roadmap-timeline": "Timeline",
      "what-to-do": "What to do",
      "roadmap-risks": "What could change",
    },
  },
  "/transactions/": {
    name: "Transactions",
    title: "Post-quantum transactions on Solana",
    description:
      "Check any mainnet transaction as V2, see which programs outgrow 8 and 12 KiB, and compare tests of published Solana SDKs.",
    sections: {
      inspector: "Check a transaction",
      "saved-replay": "Saved replay",
      replay: "Mainnet transactions",
      "by-program": "Results by program",
      "sdk-tests": "SDK tests",
      "wire-boundaries": "12 KiB probes",
      "provider-tests": "Provider SDKs",
      "invalid-tests": "Invalid transactions",
      "code-matrix": "SDK and wallet code",
      simulator: "Size simulator",
    },
  },
  "/ecosystem/": {
    name: "Ecosystem",
    title: "Post-quantum work across Solana",
    description:
      "Upstream SDK blockers, validator client coverage, wallet and custody progress, mainnet program exposure, other networks and open-source tools for Solana’s post-quantum migration.",
    sections: {
      "upstream-blockers": "Upstream blockers",
      "validator-clients": "Validator clients",
      "wallet-custody-matrix": "Wallets and custody",
      "cross-chain-pq": "Other networks",
      "mainnet-exposure": "Mainnet exposure",
      "engineering-suite": "Engineering tools",
      "community-prototypes": "Community prototypes",
    },
  },
  "/research/": {
    name: "Research",
    title: "Solana post-quantum research",
    description:
      "Dated test receipts, attack timing, risks beyond wallet signatures, storage costs, block capacity, fees, migration time and benchmarks for Solana.",
    sections: {
      "benchmark-index": "Benchmark data",
      "validator-speed": "Validator speed",
      "block-capacity": "Block capacity",
      "post-quantum-fees": "Fees",
      "migration-time": "Migration time",
      "dec22-receipts": "Dec 22 receipts",
      "beyond-signatures": "Beyond signatures",
      "qday-velocity": "Q-Day scenarios",
      "pq-storage": "Storage and payloads",
      "tpu-operator-reqs": "TPU requirements",
      "falcon512-bench": "Signature benchmarks",
      "edgenet-probes": "Edgenet probes",
    },
  },
  "/pulse/": {
    name: "Pulse",
    title: "SolPQ Pulse",
    description:
      "Follow changes to Solana post-quantum readiness, validator releases, protocol proposals and SolPQ tools. Trace each update to its source.",
    sections: {
      "pulse-updates": "Updates",
      "pulse-retests": "Retest queue",
      "pulse-sources": "Sources and feeds",
    },
  },
  "/sync/": {
    name: "Sync",
    title: "SolPQ Sync",
    description:
      "Trace Solana infrastructure dependencies, compare validator releases and check which protocol changes have activated on mainnet.",
    sections: {
      infrastructure: "Infrastructure",
      "validator-upgrades": "Validator upgrades",
      "protocol-map": "Protocol map",
      "sync-changes": "What changed",
      "dependency-graph": "V2 retests",
      "payment-replay": "Payment replay",
    },
  },
  "/interop/": {
    name: "Interop",
    title: "SolPQ Interop",
    description:
      "Replay an Edgenet payment across three readers, compare stable and preview builds, and trace a dependency change to the projects that need a retest.",
    sections: {
      "payment-readers": "Payment readers",
      "release-matrix": "Release matrix",
      "reviewed-retests": "Reviewed retests",
      "retest-queue": "Retest queue",
      downstream: "Downstream tests",
      "resolved-dependencies": "Resolved dependencies",
      validators: "Validators",
      "release-retests": "Automated retests",
    },
  },
  "/developers/": {
    name: "Developers",
    title: "Check Solana PQ readiness in your checkout",
    description:
      "Find the source lines behind a score, compare your branch with a base commit and test how your build handles V2 transactions.",
    sections: {
      "raise-your-score": "Raise your score",
      "top-unblockers": "Top unblockers",
      "local-check": "Local CLI",
      "agent-setup": "Agent setup",
      "ci-check": "CI checks",
      "check-guidance": "Review checks",
      "runtime-tests": "Runtime tests",
    },
  },
} as const;
export type ReportPath = keyof typeof reportPages;

// These sections used to live on the home page. Old links to them still arrive there.
export const movedSections: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(reportPages).flatMap(([path, page]) =>
      Object.keys(page.sections).map((id) => [id, path]),
    ),
  ),
  "jito-bundle-receipt": "/research/",
  "falcon512-diff-receipt": "/research/",
  "firedancer-quic-receipt": "/research/",
  "quantumglow-stark-receipt": "/research/",
  "simd-0772-verifier-receipt": "/research/",
  "wallet-recovery": "/ecosystem/",
  starkraft: "/ecosystem/",
};

/** In-page destinations shared by the section menu and keyboard search. */
export const indexSections = {
  "/": {
    Repositories: "#repositories",
    "Scoring rules": "#scoring",
    "Mainnet programs": "#mainnet-elf-layer",
    "Check a repository": "#start",
  },
  "/constellation/": {
    Repositories: "#repositories",
    "Scoring rules": "#scoring",
  },
  "/demo/": {
    "Generate a wallet": "#wallet",
    "Derive an ATA": "#ata",
    "Sign in": "#sign-in",
    "Inspect a transaction": "#transaction",
  },
} as const;
