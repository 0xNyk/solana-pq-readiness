/**
 * TxV2 + ML-DSA-44 wire-size model, identical to the solana-pq-readiness replay study.
 *
 *   ML-DSA-44 signer slot = 3,734 B = 1 B scheme tag + 1 B bump + 1,312 B pubkey + 2,420 B signature
 *   Ed25519 signer slot   =    65 B = 1 B tag + 64 B signature (the Ed25519 pubkey is already an account key)
 *   modeled wire size     = TxV2 message bytes + pq * 3,734 + (signers - pq) * 65
 */
import { b58decode, b58encode, hex } from "./base58.ts";
import { VOTE_PROGRAM, decodeWireTransaction, eq, rebuildV2Message, type DecodedTx, type Version } from "./wire.ts";

export const ML_DSA_44_PUBKEY = 1312;
export const ML_DSA_44_SIG = 2420;
export const ML_DSA_44_SLOT = 1 + 1 + ML_DSA_44_PUBKEY + ML_DSA_44_SIG; // 3734
export const ED25519_SLOT = 65;
export const CAP_8K = 8192;
export const CAP_12K = 12288;
export const LEGACY_PACKET = 1232;

export const SCENARIOS = ["payer", "sponsored", "funded", "wallets", "all"] as const;
export type Scenario = (typeof SCENARIOS)[number];
export const SCENARIO_TEXT: Record<Scenario, string> = {
  payer: "Only the fee payer is post-quantum",
  sponsored: "The fee payer keeps Ed25519 when other wallets sign, and those wallets are post-quantum",
  funded: "Every signer that holds SOL",
  wallets: "Every signer except keys for accounts created in the transaction",
  all: "Every signer",
};

export function pqSigners(s: Scenario, n: number, oneOff: number, unfunded: number): number {
  switch (s) {
    case "payer": return 1;
    case "sponsored": return Math.max(n - oneOff - 1, 1);
    case "funded": return n - oneOff - unfunded;
    case "wallets": return n - oneOff;
    case "all": return n;
  }
}

export function modeledSize(messageBytes: number, pq: number, signers: number): number {
  return messageBytes + pq * ML_DSA_44_SLOT + (signers - pq) * ED25519_SLOT;
}

/** Same program groups as replay/blocks.py in solana-pq-readiness. */
export const PROGRAMS: Record<string, string[]> = {
  "Jupiter v6": ["JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4"],
  "Kamino Lending": ["KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD"],
  "Raydium": ["675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8", "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK", "CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C"],
  "Squads v4": ["SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf"],
  "Orca Whirlpools": ["whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc"],
  "Meteora DLMM": ["LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo"],
  "Pump.fun": ["6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P", "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA"],
  "marginfi v2": ["MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA"],
  "Drift (Velocity)": ["vELoC1audYbSYVRXn1vPaV8Axoa9oU6BYmNGZZBDZ1P", "dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH"],
  "Token-2022": ["TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"],
  "Jito tips": ["3AVi9Tg9Uo68tJfuvoKvqKNWKkC5wPdSSdeBnizKZ6jT", "ADuUkR4vqLUMWXxW9gh6D6L8pMSawimctcNZ5pGwDcEt", "ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49", "96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5", "DfXygSm4jCyNCybVYYK6DwvWqjKee8pbDmJGcLWNDXjh", "HFqU5x63VTqvQss8hp11i4wVV8bD44PvwucfZ2bU7gRe", "Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY", "DttWaMuVvTiduZRnguLF7jNxTgiMBZ1hyAumKUiL2KRL"],
};
const IDS = new Map<string, string>();
for (const [name, addrs] of Object.entries(PROGRAMS)) for (const a of addrs) IDS.set(hex(b58decode(a)), name);

export interface TxInput {
  raw: Uint8Array;
  rpcVersion?: unknown;
  meta: {
    err: unknown;
    preBalances: Array<number | string>;
    postBalances: Array<number | string>;
    loadedWritable: Uint8Array[];
    loadedReadonly: Uint8Array[];
  };
}

export interface TxRow {
  index: number;
  signature: string;
  version: Version;
  succeeded: boolean;
  originalBytes: number;
  signers: number;
  oneOffSigners: number;
  unfundedSigners: number;
  accounts: number;
  instructions: number;
  messageBytes: number | null;
  altAddressesInlined: number;
  programs: string[];
  sizes: Record<Scenario, number | null>;
}

export function isVote(d: DecodedTx): boolean {
  return d.instructions.some((ix) => {
    const k = d.staticKeys[ix.programIdIndex];
    return k !== undefined && eq(k, VOTE_PROGRAM);
  });
}

/** Returns null for vote transactions (excluded, as in the study). */
export function measureTx(index: number, tx: TxInput): TxRow | null {
  const d = decodeWireTransaction(tx.raw, tx.rpcVersion);
  if (isVote(d)) return null;
  const loaded: [Uint8Array[], Uint8Array[]] = [tx.meta.loadedWritable, tx.meta.loadedReadonly];
  const altCount = loaded[0].length + loaded[1].length;
  if (altCount !== d.altResolvedAccounts) throw new Error("lookup table addresses do not match the message");
  const rebuilt = rebuildV2Message(d, loaded);
  const n = d.numRequiredSignatures;
  const pre = tx.meta.preBalances.map(Number);
  const post = tx.meta.postBalances.map(Number);
  let oneOff = 0;
  let unfunded = 0;
  for (let i = 1; i < n; i++) {
    if (pre[i] === 0 && post[i] > 0) oneOff++;
    if (pre[i] === 0 && post[i] === 0) unfunded++;
  }
  const every = [...d.staticKeys, ...loaded[0], ...loaded[1]];
  const programs = [...new Set(every.map((k) => IDS.get(hex(k))).filter((x): x is string => !!x))].sort();
  const sizes = {} as Record<Scenario, number | null>;
  for (const s of SCENARIOS) {
    sizes[s] = rebuilt.messageBytes === null ? null : modeledSize(rebuilt.messageBytes, pqSigners(s, n, oneOff, unfunded), n);
  }
  const sig = d.signatures[0] ? b58encode(d.signatures[0]) : "";
  return {
    index, signature: sig, version: d.version, succeeded: tx.meta.err === null || tx.meta.err === undefined,
    originalBytes: d.originalWireBytes, signers: n, oneOffSigners: oneOff, unfundedSigners: unfunded,
    accounts: rebuilt.accounts, instructions: rebuilt.instructions, messageBytes: rebuilt.messageBytes,
    altAddressesInlined: altCount, programs, sizes,
  };
}
