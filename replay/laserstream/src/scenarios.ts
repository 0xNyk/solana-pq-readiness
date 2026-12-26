// Browser and CLI share the model. Keep this module free of Node dependencies.
export const ML_DSA_44_PUBKEY = 1312;
export const ML_DSA_44_SIG = 2420;
export const ML_DSA_44_SLOT = 1 + 1 + ML_DSA_44_PUBKEY + ML_DSA_44_SIG; // 3734
export const ED25519_SLOT = 65;
export const CAP_8K = 8192;
export const CAP_12K = 12288;
export const LEGACY_PACKET = 1232;

export const SCENARIOS = [
  "payer",
  "sponsored",
  "funded",
  "wallets",
  "all",
] as const;
export type Scenario = (typeof SCENARIOS)[number];
export const SCENARIO_TEXT: Record<Scenario, string> = {
  payer: "Only the fee payer is post-quantum",
  sponsored:
    "The fee payer keeps Ed25519 when other wallets sign, and those wallets are post-quantum",
  funded: "Every signer that holds SOL",
  wallets: "Every signer except keys for accounts created in the transaction",
  all: "Every signer",
};

export function pqSigners(
  s: Scenario,
  n: number,
  oneOff: number,
  unfunded: number,
): number {
  switch (s) {
    case "payer":
      return 1;
    case "sponsored":
      return Math.max(n - oneOff - 1, 1);
    case "funded":
      return n - oneOff - unfunded;
    case "wallets":
      return n - oneOff;
    case "all":
      return n;
  }
}

export function modeledSize(
  messageBytes: number,
  pq: number,
  signers: number,
): number {
  return messageBytes + pq * ML_DSA_44_SLOT + (signers - pq) * ED25519_SLOT;
}

export function signerBalances(
  n: number,
  pre: readonly number[],
  post: readonly number[],
) {
  let oneOff = 0,
    unfunded = 0;
  if (
    !Array.isArray(pre) ||
    !Array.isArray(post) ||
    pre.length < n ||
    post.length < n
  )
    return undefined;
  for (let i = 1; i < n; i++) {
    if (
      !Number.isInteger(pre[i]) ||
      !Number.isInteger(post[i]) ||
      pre[i] < 0 ||
      post[i] < 0
    )
      return undefined;
    if (pre[i] === 0) {
      if (post[i] > 0) oneOff++;
      else unfunded++;
    }
  }
  return { oneOff, unfunded };
}

export const SCENARIO_LABELS: Record<Scenario, string> = {
  payer: "Fee payer only",
  sponsored: "Sponsored",
  funded: "Funded signers",
  wallets: "Wallets",
  all: "Every signer",
};
