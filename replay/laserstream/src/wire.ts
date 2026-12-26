/**
 * Solana wire decoding (legacy, v0, v1) and TxV2 message rebuild.
 *
 * Port of the byte model in replay/blocks.py (rebuild_message) and
 * replay/replay.py (decode_wire_transaction).
 *
 * TxV2 message layout used by the study:
 *   [0x82][num_required_signatures][num_readonly_signed][num_readonly_unsigned]
 *   [config_mask u32 LE][lifetime token 32B][num_instructions u8][num_accounts u8]
 *   [account keys 32B each][config values][instruction headers 4B each][instruction payloads]
 * Lookup-table addresses are inlined into the account keys (TxV2 has no ALTs).
 * ComputeBudget instructions 1..4 move into the config header.
 */
import { b58decode } from "./base58.ts";

export const COMPUTE_BUDGET = b58decode("ComputeBudget111111111111111111111111111111");
export const VOTE_PROGRAM = b58decode("Vote111111111111111111111111111111111111111");

export type Version = "legacy" | 0 | 1;

export interface Instruction {
  programIdIndex: number;
  accountIndexes: number[];
  data: Uint8Array;
}

export interface DecodedTx {
  originalWireBytes: number;
  version: Version;
  numSignatures: number;
  numRequiredSignatures: number;
  numReadonlySigned: number;
  numReadonlyUnsigned: number;
  staticKeys: Uint8Array[];
  instructions: Instruction[];
  altResolvedAccounts: number;
  v1ConfigMask: number | null;
  signatures: Uint8Array[];
}

class Reader {
  off = 0;
  constructor(readonly buf: Uint8Array) {}
  u8(): number {
    if (this.off >= this.buf.length) throw new Error("wire decode: unexpected end");
    return this.buf[this.off++];
  }
  take(n: number): Uint8Array {
    if (n < 0 || this.off + n > this.buf.length) throw new Error("wire decode: unexpected end");
    const s = this.buf.subarray(this.off, this.off + n);
    this.off += n;
    return s;
  }
  compactU16(): number {
    let value = 0;
    for (let i = 0; i < 3; i++) {
      const b = this.u8();
      value |= (b & 0x7f) << (7 * i);
      if ((b & 0x80) === 0) return value;
    }
    return value;
  }
  u16le(): number {
    const lo = this.u8();
    const hi = this.u8();
    return lo | (hi << 8);
  }
  u32le(): number {
    return (this.u8() | (this.u8() << 8) | (this.u8() << 16) | (this.u8() << 24)) >>> 0;
  }
}

export function eq(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function decodeWireTransaction(raw: Uint8Array, rpcVersion?: unknown): DecodedTx {
  const n = raw.length;
  const r = new Reader(raw);

  // v1 message-first envelope (first byte 0x81 or RPC version == 1)
  if (rpcVersion === 1 || (n >= 42 && raw[0] === 0x81)) {
    const ver = r.u8();
    if (ver !== 0x81) throw new Error(`expected 0x81 for v1, got ${ver.toString(16)}`);
    const numReq = r.u8();
    const roSigned = r.u8();
    const roUnsigned = r.u8();
    const mask = r.u32le();
    r.take(32); // lifetime token
    const numIxs = r.u8();
    const numKeys = r.u8();
    const staticKeys: Uint8Array[] = [];
    for (let i = 0; i < numKeys; i++) staticKeys.push(r.take(32));
    if ((mask & 3) === 3) r.take(8);
    if (mask & 4) r.take(4);
    if (mask & 8) r.take(4);
    if (mask & 16) r.take(4);
    const headers: [number, number, number][] = [];
    for (let i = 0; i < numIxs; i++) headers.push([r.u8(), r.u8(), r.u16le()]);
    const instructions: Instruction[] = headers.map(([p, na, dl]) => ({
      programIdIndex: p,
      accountIndexes: Array.from(r.take(na)),
      data: r.take(dl),
    }));
    const signatures: Uint8Array[] = [];
    for (let i = 0; i < numReq; i++) signatures.push(r.take(64));
    if (r.off !== n) throw new Error(`v1 wire decode length mismatch: ${r.off} != ${n}`);
    return {
      originalWireBytes: n, version: 1, numSignatures: numReq, numRequiredSignatures: numReq,
      numReadonlySigned: roSigned, numReadonlyUnsigned: roUnsigned, staticKeys, instructions,
      altResolvedAccounts: 0, v1ConfigMask: mask, signatures,
    };
  }

  // legacy or v0 (signatures first)
  const numSigs = r.compactU16();
  const signatures: Uint8Array[] = [];
  for (let i = 0; i < numSigs; i++) signatures.push(r.take(64));
  let version: Version = "legacy";
  if (raw[r.off] & 0x80) {
    version = (r.u8() & 0x7f) as Version;
    if (version !== 0) throw new Error(`unsupported transaction version ${version}`);
  }
  const numReq = r.u8();
  const roSigned = r.u8();
  const roUnsigned = r.u8();
  const numKeys = r.compactU16();
  const staticKeys: Uint8Array[] = [];
  for (let i = 0; i < numKeys; i++) staticKeys.push(r.take(32));
  r.take(32); // recent blockhash
  const numIxs = r.compactU16();
  const instructions: Instruction[] = [];
  for (let i = 0; i < numIxs; i++) {
    const p = r.u8();
    const na = r.compactU16();
    const accountIndexes = Array.from(r.take(na));
    const dl = r.compactU16();
    instructions.push({ programIdIndex: p, accountIndexes, data: r.take(dl) });
  }
  let altResolved = 0;
  if (version === 0) {
    const altCount = r.compactU16();
    for (let i = 0; i < altCount; i++) {
      r.take(32);
      const nw = r.compactU16();
      r.take(nw);
      const nr = r.compactU16();
      r.take(nr);
      altResolved += nw + nr;
    }
  }
  if (r.off !== n) throw new Error(`legacy/v0 wire decode length mismatch: ${r.off} != ${n}`);
  return {
    originalWireBytes: n, version, numSignatures: numSigs, numRequiredSignatures: numReq,
    numReadonlySigned: roSigned, numReadonlyUnsigned: roUnsigned, staticKeys, instructions,
    altResolvedAccounts: altResolved, v1ConfigMask: null, signatures,
  };
}

export interface RebuiltMessage {
  /** Serialized TxV2 message bytes, or null when it cannot be encoded (>255 accounts/instructions). */
  message: Uint8Array | null;
  messageBytes: number | null;
  accounts: number;
  instructions: number;
}

export function rebuildV2Message(d: DecodedTx, loaded: [Uint8Array[], Uint8Array[]]): RebuiltMessage {
  const keys = d.staticKeys;
  const signers = d.numRequiredSignatures;
  let price: number | null = null;
  let heap: number | null = null;
  const kept: Instruction[] = [];
  for (const ix of d.instructions) {
    const prog = keys[ix.programIdIndex];
    if (prog && eq(prog, COMPUTE_BUDGET) && ix.data.length > 0 && ix.data[0] >= 1 && ix.data[0] <= 4) {
      // SIMD-0385 ignores these instructions in V1, so they set nothing there.
      if (d.version !== 1 && ix.data[0] === 1) heap = 32768;
      if (d.version !== 1 && ix.data[0] === 3) price = 0;
    } else {
      kept.push(ix);
    }
  }
  let mask = 0b1100;
  const config: number[] = [];
  if (d.version === 1) {
    const old = d.v1ConfigMask ?? 0;
    mask |= old;
    price = old & 3 ? 0 : null;
    heap = old & 16 ? 32768 : null;
  }
  if (price !== null) {
    mask |= 0b11;
    config.push(0, 0, 0, 0, 0, 0, 0, 0);
  }
  config.push(0, 0, 0, 0, 0, 0, 0, 0); // computeUnitLimit u32 + loadedAccountsDataSizeLimit u32
  if (heap !== null) {
    mask |= 0b10000;
    config.push(0, 0, 0, 0);
  }
  const roUnsigned = d.numReadonlyUnsigned;
  let drop: number | null = null;
  const cbIndex = keys.findIndex((k) => eq(k, COMPUTE_BUDGET));
  if (kept.length < d.instructions.length && cbIndex >= 0) {
    if (cbIndex >= signers && !kept.some((ix) => ix.programIdIndex === cbIndex || ix.accountIndexes.includes(cbIndex))) {
      drop = cbIndex;
    }
  }
  const [writable, readonly] = loaded;
  const total = keys.length;
  let order = [
    ...range(0, total - roUnsigned),
    ...range(total, total + writable.length),
    ...range(total - roUnsigned, total),
    ...range(total + writable.length, total + writable.length + readonly.length),
  ];
  order = order.filter((i) => i !== drop);
  const every = [...keys, ...writable, ...readonly];
  if (order.length > 255 || kept.length > 255 || kept.some((ix) => ix.accountIndexes.length > 255)) {
    return { message: null, messageBytes: null, accounts: order.length, instructions: kept.length };
  }
  const remap = new Map(order.map((old, i) => [old, i]));
  const parts: number[] = [0x82, signers, d.numReadonlySigned, roUnsigned - (drop !== null ? 1 : 0) + readonly.length];
  parts.push(mask & 0xff, (mask >>> 8) & 0xff, (mask >>> 16) & 0xff, (mask >>> 24) & 0xff);
  for (let i = 0; i < 32; i++) parts.push(0);
  parts.push(kept.length, order.length);
  for (const i of order) parts.push(...every[i]);
  parts.push(...config);
  for (const ix of kept) {
    const p = remap.get(ix.programIdIndex);
    if (p === undefined) throw new Error("instruction program index points at a dropped account");
    parts.push(p, ix.accountIndexes.length, ix.data.length & 0xff, (ix.data.length >> 8) & 0xff);
  }
  for (const ix of kept) {
    for (const a of ix.accountIndexes) {
      const m = remap.get(a);
      if (m === undefined) throw new Error("instruction account index points at a dropped account");
      parts.push(m);
    }
    parts.push(...ix.data);
  }
  const message = Uint8Array.from(parts);
  return { message, messageBytes: message.length, accounts: order.length, instructions: kept.length };
}

function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i < b; i++) out.push(i);
  return out;
}

/** Re-serialize a decoded legacy/v0/v1 transaction. Used to get exact wire bytes from gRPC protobuf messages. */
export function encodeCompactU16(v: number): number[] {
  const out: number[] = [];
  let x = v;
  for (;;) {
    const b = x & 0x7f;
    x >>= 7;
    if (x === 0) { out.push(b); return out; }
    out.push(b | 0x80);
  }
}
