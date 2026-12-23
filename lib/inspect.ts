import { ed25519 } from "@noble/curves/ed25519";

// Sizes a legacy, v0 or V1 transaction as V2. This follows compute_txv2_metrics in replay/replay.py,
// and tests/inspector.spec.ts compares both on real transactions.
export const SCHEMES = [
  { key: "ed25519", name: "Ed25519", slot: 65 },
  { key: "fn_dsa_512", name: "FN-DSA-512", slot: 1_565 },
  { key: "ml_dsa_44", name: "ML-DSA-44", slot: 3_734 },
] as const;
export const EDGENET_LIMIT = 8_192;
export const MODEL_LIMIT = 12_288;
export const MAX_ACCOUNTS = 64;
export const MAX_INSTRUCTIONS = 64;
export const MAX_SIGNATURES = 12;

const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const COMPUTE_BUDGET = base58("ComputeBudget111111111111111111111111111111");
const HEADER = 42;

export type Rebuilt = {
  format: string;
  originalBytes: number;
  signers: number;
  accounts: number;
  fromTables: number;
  tableBytes: number;
  instructions: number;
  messageBytes: number;
};

export function base58(text: string) {
  const bytes: number[] = [];
  for (const char of text) {
    let carry = alphabet.indexOf(char);
    if (carry < 0) throw new Error("This is not valid base58.");
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 255;
      carry >>= 8;
    }
    for (; carry; carry >>= 8) bytes.push(carry & 255);
  }
  for (const char of text) {
    if (char !== "1") break;
    bytes.push(0);
  }
  return Uint8Array.from(bytes.reverse());
}

/** A Solana secret key is 64 bytes too: the seed, then the public key it derives. */
function isSecretKey(bytes: Uint8Array) {
  return (
    bytes.length === 64 &&
    ed25519
      .getPublicKey(bytes.subarray(0, 32))
      .every((byte, i) => byte === bytes[32 + i])
  );
}

/** Tell a signature from a serialized transaction. */
export function readInput(text: string) {
  const value = text.replace(/\s+/g, "");
  if (!value) throw new Error("Paste a signature or a base64 transaction.");
  if (/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(value)) {
    const bytes = base58(value);
    if (isSecretKey(bytes))
      throw new Error(
        "This is a secret key, not a signature. It was not sent anywhere. Clear it from this page and your clipboard.",
      );
    if (bytes.length === 64) return { signature: value };
    throw new Error("A transaction signature decodes to 64 bytes.");
  }
  try {
    return { raw: fromBase64(value) };
  } catch {
    throw new Error("This is neither a signature nor base64.");
  }
}

export function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

export function rebuild(raw: Uint8Array): Rebuilt {
  let at = 0;
  const take = (n: number) => {
    if (at + n > raw.length)
      throw new Error(
        "The transaction ends early. Check that you copied it all.",
      );
    return raw.subarray(at, (at += n));
  };
  const u8 = () => take(1)[0];
  const compact = () => {
    let value = 0;
    for (let shift = 0; shift < 21; shift += 7) {
      const byte = u8();
      value |= (byte & 127) << shift;
      if (!(byte & 128)) return value;
    }
    throw new Error("This is not a serialized transaction.");
  };

  let format: string;
  let signers: number;
  let keys: Uint8Array[];
  let fromTables = 0;
  let tableBytes = 0;
  let config: number | undefined;
  const instructions: {
    program: number;
    accounts: Uint8Array;
    data: Uint8Array;
  }[] = [];

  if (raw[0] === 0x82) throw new Error("This is already a V2 transaction.");
  if (raw[0] === 0x81) {
    format = "V1";
    take(1);
    signers = u8();
    take(2);
    const mask = take(4)[0];
    take(32);
    const count = u8();
    const size = u8();
    keys = Array.from({ length: size }, () => take(32));
    // V2 needs both the compute limit and the loaded data limit.
    config = 8;
    if ((mask & 3) === 3) config += 8;
    if (mask & 16) config += 4;
    take(config - (mask & 4 ? 0 : 4) - (mask & 8 ? 0 : 4));
    const headers = Array.from({ length: count }, () => take(4));
    for (const h of headers)
      instructions.push({
        program: h[0],
        accounts: take(h[1]),
        data: take(h[2] | (h[3] << 8)),
      });
    take(signers * 64);
  } else {
    const signatures = compact();
    take(signatures * 64);
    format = raw[at] & 128 ? "v" + (u8() & 127) : "legacy";
    if (format !== "legacy" && format !== "v0")
      throw new Error("This message version is not supported.");
    signers = u8();
    if (signers !== signatures || !signers)
      throw new Error("This is not a serialized transaction.");
    take(2);
    keys = Array.from({ length: compact() }, () => take(32));
    take(32);
    for (let left = compact(); left > 0; left--)
      instructions.push({
        program: u8(),
        accounts: take(compact()),
        data: take(compact()),
      });
    if (format === "v0") {
      const start = at;
      for (let left = compact(); left > 0; left--) {
        take(32);
        for (const _ of ["writable", "readonly"]) {
          const count = compact();
          take(count);
          fromTables += count;
        }
      }
      tableBytes = at - start;
    }
  }
  if (at !== raw.length)
    throw new Error("There are extra bytes after the transaction.");
  if (
    signers > keys.length ||
    instructions.some((ix) => ix.program >= keys.length)
  )
    throw new Error("This is not a serialized transaction.");

  // Compute budget instructions 1 to 4 become header fields.
  const budget = keys.findIndex((key) =>
    key.every((byte, i) => byte === COMPUTE_BUDGET[i]),
  );
  const isBudget = (ix: (typeof instructions)[number]) =>
    ix.program === budget && ix.data[0] >= 1 && ix.data[0] <= 4;
  const moved = instructions.filter(isBudget);
  const kept = instructions.filter((ix) => !isBudget(ix));
  config ??=
    8 +
    (moved.some((ix) => ix.data[0] === 3) ? 8 : 0) +
    (moved.some((ix) => ix.data[0] === 1) ? 4 : 0);
  const unused =
    moved.length > 0 &&
    budget >= signers &&
    !kept.some((ix) => ix.program === budget || ix.accounts.includes(budget));
  const accounts = keys.length - (unused ? 1 : 0) + fromTables;
  return {
    format,
    originalBytes: raw.length,
    signers,
    accounts,
    fromTables,
    tableBytes,
    instructions: kept.length,
    messageBytes:
      HEADER +
      32 * accounts +
      config +
      kept.reduce(
        (sum, ix) => sum + 4 + ix.accounts.length + ix.data.length,
        0,
      ),
  };
}

/** Wire size with `signers` keys on one scheme and the rest on Ed25519. */
export function wireSize(tx: Rebuilt, slot: number, signers = tx.signers) {
  return tx.messageBytes + signers * slot + (tx.signers - signers) * 65;
}

/** V2 limits that a larger packet does not lift. */
export function structuralLimits(tx: Rebuilt) {
  return [
    { label: "accounts", value: tx.accounts, max: MAX_ACCOUNTS },
    { label: "instructions", value: tx.instructions, max: MAX_INSTRUCTIONS },
    { label: "signatures", value: tx.signers, max: MAX_SIGNATURES },
  ].filter((limit) => limit.value > limit.max);
}

/** Keys that sign only because the transaction creates their account. */
export function newAccountSigners(tx: Rebuilt, pre: number[], post: number[]) {
  let count = 0;
  for (let i = 1; i < tx.signers; i++) if (pre[i] === 0 && post[i] > 0) count++;
  return count;
}
