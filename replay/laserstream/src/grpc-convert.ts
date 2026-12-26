/**
 * Convert a LaserStream / Yellowstone gRPC SubscribeUpdateTransactionInfo into the
 * same raw wire bytes + meta shape that JSON-RPC getBlock (base64) returns, so both
 * modes run through one decoder and one byte model.
 */
import { encodeCompactU16 } from "./wire.ts";
import type { TxInput } from "./model.ts";

type Bytes = Uint8Array | Buffer | string | null | undefined;

export function toBytes(b: Bytes): Uint8Array {
  if (b == null) return new Uint8Array();
  if (typeof b === "string") return Uint8Array.from(Buffer.from(b, "base64"));
  return Uint8Array.from(b);
}

function num(v: unknown): number {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v);
  if (typeof (v as { toNumber?: () => number }).toNumber === "function") return (v as { toNumber: () => number }).toNumber();
  return Number(v);
}

interface GrpcMessage {
  header?: { numRequiredSignatures?: number; numReadonlySignedAccounts?: number; numReadonlyUnsignedAccounts?: number } | null;
  accountKeys?: Bytes[];
  recentBlockhash?: Bytes;
  instructions?: { programIdIndex?: number; accounts?: Bytes; data?: Bytes }[];
  versioned?: boolean;
  addressTableLookups?: { accountKey?: Bytes; writableIndexes?: Bytes; readonlyIndexes?: Bytes }[];
  config?: { priorityFee?: unknown; computeUnitLimit?: unknown; loadedAccountsDataSizeLimit?: unknown; heapSize?: unknown } | null;
}

export interface GrpcTxInfo {
  signature?: Bytes;
  isVote?: boolean;
  index?: unknown;
  transaction?: { signatures?: Bytes[]; message?: GrpcMessage | null } | null;
  meta?: {
    err?: { err?: Bytes } | null;
    preBalances?: unknown[];
    postBalances?: unknown[];
    loadedWritableAddresses?: Bytes[];
    loadedReadonlyAddresses?: Bytes[];
  } | null;
}

export function serializeGrpcTransaction(info: GrpcTxInfo): { raw: Uint8Array; version: "legacy" | 0 | 1 } {
  const tx = info.transaction;
  const m = tx?.message;
  if (!tx || !m) throw new Error("gRPC transaction has no message");
  const h = m.header ?? {};
  const keys = (m.accountKeys ?? []).map(toBytes);
  const sigs = (tx.signatures ?? []).map(toBytes);
  const ixs = m.instructions ?? [];
  const out: number[] = [];

  if (m.config != null) {
    // v1 (SIMD-0385): message first, signatures appended.
    const c = m.config;
    let mask = 0;
    const cfg: number[] = [];
    if (c.priorityFee != null) {
      mask |= 0b11;
      let v = BigInt(String(typeof c.priorityFee === "object" && c.priorityFee !== null && "toString" in c.priorityFee ? c.priorityFee.toString() : c.priorityFee));
      for (let i = 0; i < 8; i++) { cfg.push(Number(v & 0xffn)); v >>= 8n; }
    }
    const u32 = (x: unknown) => { const n = num(x); cfg.push(n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff); };
    if (c.computeUnitLimit != null) { mask |= 0b100; u32(c.computeUnitLimit); }
    if (c.loadedAccountsDataSizeLimit != null) { mask |= 0b1000; u32(c.loadedAccountsDataSizeLimit); }
    if (c.heapSize != null) { mask |= 0b10000; u32(c.heapSize); }
    out.push(0x81, num(h.numRequiredSignatures), num(h.numReadonlySignedAccounts), num(h.numReadonlyUnsignedAccounts));
    out.push(mask & 0xff, (mask >>> 8) & 0xff, (mask >>> 16) & 0xff, (mask >>> 24) & 0xff);
    out.push(...toBytes(m.recentBlockhash));
    out.push(ixs.length, keys.length);
    for (const k of keys) out.push(...k);
    out.push(...cfg);
    for (const ix of ixs) {
      const data = toBytes(ix.data);
      out.push(num(ix.programIdIndex), toBytes(ix.accounts).length, data.length & 0xff, (data.length >> 8) & 0xff);
    }
    for (const ix of ixs) out.push(...toBytes(ix.accounts), ...toBytes(ix.data));
    for (const s of sigs) out.push(...s);
    return { raw: Uint8Array.from(out), version: 1 };
  }

  out.push(...encodeCompactU16(sigs.length));
  for (const s of sigs) out.push(...s);
  const versioned = !!m.versioned;
  if (versioned) out.push(0x80);
  out.push(num(h.numRequiredSignatures), num(h.numReadonlySignedAccounts), num(h.numReadonlyUnsignedAccounts));
  out.push(...encodeCompactU16(keys.length), ...keys.flatMap((k) => [...k]));
  out.push(...toBytes(m.recentBlockhash));
  out.push(...encodeCompactU16(ixs.length));
  for (const ix of ixs) {
    const accts = toBytes(ix.accounts);
    const data = toBytes(ix.data);
    out.push(num(ix.programIdIndex), ...encodeCompactU16(accts.length), ...accts, ...encodeCompactU16(data.length), ...data);
  }
  if (versioned) {
    const lookups = m.addressTableLookups ?? [];
    out.push(...encodeCompactU16(lookups.length));
    for (const l of lookups) {
      const w = toBytes(l.writableIndexes);
      const r = toBytes(l.readonlyIndexes);
      out.push(...toBytes(l.accountKey), ...encodeCompactU16(w.length), ...w, ...encodeCompactU16(r.length), ...r);
    }
  }
  return { raw: Uint8Array.from(out), version: versioned ? 0 : "legacy" };
}

export function grpcTxToInput(info: GrpcTxInfo): TxInput {
  const { raw, version } = serializeGrpcTransaction(info);
  const meta = info.meta ?? {};
  return {
    raw,
    rpcVersion: version,
    meta: {
      err: meta.err ? toBytes(meta.err.err) : null,
      preBalances: (meta.preBalances ?? []).map((x) => String(x)),
      postBalances: (meta.postBalances ?? []).map((x) => String(x)),
      loadedWritable: (meta.loadedWritableAddresses ?? []).map(toBytes),
      loadedReadonly: (meta.loadedReadonlyAddresses ?? []).map(toBytes),
    },
  };
}
