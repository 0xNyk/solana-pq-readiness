export type CanonicalDef = {
  key: string;
  label: string;
  upstreamRepo?: string;
};

export const CANONICAL_PACKAGE_MAP: Record<string, CanonicalDef> = {
  "@solana/web3.js": {
    key: "@solana/web3.js",
    label: "@solana/web3.js",
    upstreamRepo: "solana-foundation/solana-web3.js",
  },
  "solana-transaction": {
    key: "solana-transaction",
    label: "solana-transaction / solana-sdk",
    upstreamRepo: "anza-xyz/solana-sdk",
  },
  "solana-transaction (wincode)": {
    key: "solana-transaction",
    label: "solana-transaction / solana-sdk",
    upstreamRepo: "anza-xyz/solana-sdk",
  },
  "solana-sdk": {
    key: "solana-transaction",
    label: "solana-transaction / solana-sdk",
    upstreamRepo: "anza-xyz/solana-sdk",
  },
  "@solana/kit": {
    key: "@solana/kit",
    label: "@solana/kit",
    upstreamRepo: "anza-xyz/kit",
  },
  "@solana/transactions": {
    key: "@solana/kit",
    label: "@solana/kit",
    upstreamRepo: "anza-xyz/kit",
  },
  "agave-transaction-view": {
    key: "agave-transaction-view",
    label: "agave-transaction-view",
    upstreamRepo: "anza-xyz/agave",
  },
  "solana-go": {
    key: "solana-go",
    label: "solana-go",
    upstreamRepo: "solana-foundation/solana-go",
  },
  Firedancer: {
    key: "Firedancer",
    label: "Firedancer",
    upstreamRepo: "firedancer-io/firedancer",
  },
  "Harmonic Firedancer": {
    key: "Firedancer",
    label: "Firedancer",
    upstreamRepo: "firedancer-io/firedancer",
  },
  FireBAM: {
    key: "Firedancer",
    label: "Firedancer",
    upstreamRepo: "firedancer-io/firedancer",
  },
};

export const SHARED_UPSTREAM_LABELS: Record<string, string> =
  Object.fromEntries(
    Object.values(CANONICAL_PACKAGE_MAP).map((def) => [def.key, def.label]),
  );

export const SHARED_UPSTREAM_KEYS = new Set(
  Object.keys(SHARED_UPSTREAM_LABELS),
);

export const UPSTREAM_FILTER_LABELS: Record<string, string> = {
  all: "All blocked readers",
  standalone: "Individually tested",
  ...SHARED_UPSTREAM_LABELS,
};

export function canonicalFamilyOf(pkg: string): CanonicalDef {
  return CANONICAL_PACKAGE_MAP[pkg] ?? { key: pkg, label: pkg };
}

export function upstreamFamilyKey(pkg: string): string {
  return canonicalFamilyOf(pkg).key;
}
