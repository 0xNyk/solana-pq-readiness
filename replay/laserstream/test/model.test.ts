import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { b58decode, b58encode } from "../src/base58.ts";
import { decodeWireTransaction, rebuildV2Message, encodeCompactU16 } from "../src/wire.ts";
import { ED25519_SLOT, ML_DSA_44_SLOT, measureTx, modeledSize, pqSigners } from "../src/model.ts";
import { grpcTxToInput, serializeGrpcTransaction } from "../src/grpc-convert.ts";
import { redact } from "../src/rpc.ts";
import { resolveEndpoint } from "../src/laserstream.ts";

interface Fixture {
  slot: number; version: unknown; transaction: string;
  meta: { err: unknown; preBalances: number[]; postBalances: number[]; loadedAddresses: { writable: string[]; readonly: string[] } };
  expected: { signers: number; one_off_signers: number; accounts: number; instructions: number; message_bytes: number };
}
const fixtures: Record<string, Fixture> = JSON.parse(fs.readFileSync(new URL("../fixtures/replay-examples-full.json", import.meta.url), "utf8"));

function input(f: Fixture) {
  return {
    raw: Uint8Array.from(Buffer.from(f.transaction, "base64")),
    rpcVersion: f.version,
    meta: {
      err: f.meta.err, preBalances: f.meta.preBalances, postBalances: f.meta.postBalances,
      loadedWritable: f.meta.loadedAddresses.writable.map(b58decode),
      loadedReadonly: f.meta.loadedAddresses.readonly.map(b58decode),
    },
  };
}

test("constants match the study", () => {
  assert.equal(ML_DSA_44_SLOT, 3734);
  assert.equal(ED25519_SLOT, 65);
});

test("scenario signer counts match verify.py", () => {
  // n=3, one_off=1, unfunded=1
  assert.equal(pqSigners("payer", 3, 1, 1), 1);
  assert.equal(pqSigners("sponsored", 3, 1, 1), 1);
  assert.equal(pqSigners("sponsored", 1, 0, 0), 1);
  assert.equal(pqSigners("funded", 3, 1, 1), 1);
  assert.equal(pqSigners("wallets", 3, 1, 1), 2);
  assert.equal(pqSigners("all", 3, 1, 1), 3);
  assert.equal(modeledSize(1000, 2, 3), 1000 + 2 * 3734 + 65);
});

test("base58 round trip", () => {
  for (const s of ["11111111111111111111111111111111", "Vote111111111111111111111111111111111111111", "SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf"]) {
    assert.equal(b58encode(b58decode(s)), s);
  }
});

test("compact-u16 encoding", () => {
  assert.deepEqual(encodeCompactU16(0), [0]);
  assert.deepEqual(encodeCompactU16(127), [127]);
  assert.deepEqual(encodeCompactU16(128), [128, 1]);
  assert.deepEqual(encodeCompactU16(16384), [128, 128, 1]);
});

test("rebuilt TxV2 message matches solana-pq-readiness replay examples (legacy, v0, v1)", () => {
  const versions = new Set<string>();
  let n = 0;
  for (const [sig, f] of Object.entries(fixtures)) {
    const inp = input(f);
    const d = decodeWireTransaction(inp.raw, inp.rpcVersion);
    versions.add(String(d.version));
    const m = rebuildV2Message(d, [inp.meta.loadedWritable, inp.meta.loadedReadonly]);
    assert.equal(d.numRequiredSignatures, f.expected.signers, sig + " signers");
    assert.equal(m.messageBytes, f.expected.message_bytes, sig + " message_bytes");
    assert.equal(m.accounts, f.expected.accounts, sig + " accounts");
    assert.equal(m.instructions, f.expected.instructions, sig + " instructions");
    const row = measureTx(0, inp)!;
    assert.equal(row.oneOffSigners, f.expected.one_off_signers, sig + " one_off");
    assert.equal(row.originalBytes, inp.raw.length);
    n++;
  }
  assert.equal(n, 20);
  assert.deepEqual([...versions].sort(), ["0", "1", "legacy"]);
});

test("gRPC protobuf conversion reproduces the exact RPC wire bytes", () => {
  // Build the protobuf-shaped object from the decoded wire tx, then re-serialize and compare bytes.
  for (const [sig, f] of Object.entries(fixtures)) {
    const inp = input(f);
    const raw = inp.raw;
    const d = decodeWireTransaction(raw, inp.rpcVersion);
    const msg = grpcShapeFromWire(raw, d.version, inp.rpcVersion);
    const out = serializeGrpcTransaction({
      transaction: { signatures: d.signatures, message: msg },
      meta: { err: null, preBalances: f.meta.preBalances, postBalances: f.meta.postBalances,
        loadedWritableAddresses: inp.meta.loadedWritable, loadedReadonlyAddresses: inp.meta.loadedReadonly },
    });
    assert.equal(Buffer.from(out.raw).toString("base64"), f.transaction, sig + " reserialized bytes");
    const gi = grpcTxToInput({ transaction: { signatures: d.signatures, message: msg }, meta: { preBalances: f.meta.preBalances, postBalances: f.meta.postBalances, loadedWritableAddresses: inp.meta.loadedWritable, loadedReadonlyAddresses: inp.meta.loadedReadonly } });
    assert.equal(measureTx(0, gi)!.messageBytes, f.expected.message_bytes, sig + " grpc path message_bytes");
  }
});

/** Minimal protobuf-like decomposition of wire bytes (fields the gRPC proto carries). */
function grpcShapeFromWire(raw: Uint8Array, version: unknown, rpcVersion: unknown) {
  const buf = Buffer.from(raw);
  let off = 0;
  const cu = () => { let v = 0; for (let i = 0; i < 3; i++) { const b = buf[off++]; v |= (b & 0x7f) << (7 * i); if (!(b & 0x80)) break; } return v; };
  if (version === 1) {
    off = 1;
    const header = { numRequiredSignatures: buf[off], numReadonlySignedAccounts: buf[off + 1], numReadonlyUnsignedAccounts: buf[off + 2] };
    off += 3;
    const mask = buf.readUInt32LE(off); off += 4;
    const recentBlockhash = buf.subarray(off, off + 32); off += 32;
    const numIxs = buf[off++], numKeys = buf[off++];
    const accountKeys: Buffer[] = [];
    for (let i = 0; i < numKeys; i++) { accountKeys.push(buf.subarray(off, off + 32)); off += 32; }
    const config: Record<string, unknown> = {};
    if ((mask & 3) === 3) { config.priorityFee = buf.readBigUInt64LE(off); off += 8; }
    if (mask & 4) { config.computeUnitLimit = buf.readUInt32LE(off); off += 4; }
    if (mask & 8) { config.loadedAccountsDataSizeLimit = buf.readUInt32LE(off); off += 4; }
    if (mask & 16) { config.heapSize = buf.readUInt32LE(off); off += 4; }
    const hs: [number, number, number][] = [];
    for (let i = 0; i < numIxs; i++) { hs.push([buf[off], buf[off + 1], buf.readUInt16LE(off + 2)]); off += 4; }
    const instructions = hs.map(([p, na, dl]) => { const accounts = buf.subarray(off, off + na); off += na; const data = buf.subarray(off, off + dl); off += dl; return { programIdIndex: p, accounts, data }; });
    return { header, accountKeys, recentBlockhash, instructions, versioned: true, addressTableLookups: [], config };
  }
  const ns = cu(); off += ns * 64;
  let versioned = false;
  if (buf[off] & 0x80) { versioned = true; off++; }
  const header = { numRequiredSignatures: buf[off], numReadonlySignedAccounts: buf[off + 1], numReadonlyUnsignedAccounts: buf[off + 2] };
  off += 3;
  const nk = cu();
  const accountKeys: Buffer[] = [];
  for (let i = 0; i < nk; i++) { accountKeys.push(buf.subarray(off, off + 32)); off += 32; }
  const recentBlockhash = buf.subarray(off, off + 32); off += 32;
  const ni = cu();
  const instructions = [];
  for (let i = 0; i < ni; i++) {
    const p = buf[off++]; const na = cu(); const accounts = buf.subarray(off, off + na); off += na; const dl = cu(); const data = buf.subarray(off, off + dl); off += dl;
    instructions.push({ programIdIndex: p, accounts, data });
  }
  const addressTableLookups = [];
  if (versioned) {
    const c = cu();
    for (let i = 0; i < c; i++) { const accountKey = buf.subarray(off, off + 32); off += 32; const nw = cu(); const writableIndexes = buf.subarray(off, off + nw); off += nw; const nr = cu(); const readonlyIndexes = buf.subarray(off, off + nr); off += nr; addressTableLookups.push({ accountKey, writableIndexes, readonlyIndexes }); }
  }
  void rpcVersion;
  return { header, accountKeys, recentBlockhash, instructions, versioned, addressTableLookups, config: null };
}

test("API key redaction", () => {
  const prev = process.env.HELIUS_API_KEY;
  process.env.HELIUS_API_KEY = "unit-test-placeholder-key";
  try {
    assert.ok(!redact("failed https://mainnet.helius-rpc.com/?api-key=unit-test-placeholder-key x").includes("unit-test-placeholder-key"));
    assert.ok(!redact("token unit-test-placeholder-key rejected").includes("unit-test-placeholder-key"));
  } finally {
    if (prev === undefined) delete process.env.HELIUS_API_KEY; else process.env.HELIUS_API_KEY = prev;
  }
});

test("region endpoints", () => {
  assert.equal(resolveEndpoint("fra"), "https://laserstream-mainnet-fra.helius-rpc.com");
  assert.throws(() => resolveEndpoint("https://laserstream-devnet-ewr.helius-rpc.com"));
  assert.equal(resolveEndpoint(resolveEndpoint("fra")), resolveEndpoint("fra"));
  assert.throws(() => resolveEndpoint("mars"));
});

import { scenarioStats } from "../src/aggregate.ts";
import { createBenchmark } from "../src/report.ts";
import { sampleLatestBlocks } from "../src/rpc.ts";

test("large samples do not spread transaction sizes into function arguments", () => {
  const row = measureTx(0, input(Object.values(fixtures)[0]))!;
  const stats = scenarioStats(Array(300000).fill(row), "all");
  assert.equal(stats.measured, 300000);
  assert.equal(stats.maxBytes, row.sizes.all);
});

test("incomplete RPC samples fail instead of publishing fewer slots", async (t) => {
  const previous = process.env.HELIUS_API_KEY;
  process.env.HELIUS_API_KEY = "offline";
  t.mock.method(globalThis, "fetch", async () => Response.json({result: null}));
  try {
    await assert.rejects(sampleLatestBlocks(2, 1), /Incomplete RPC sample/);
  } finally {
    if (previous === undefined) delete process.env.HELIUS_API_KEY;
    else process.env.HELIUS_API_KEY = previous;
  }
});

test("incremental block reports retain slot order and count decode errors separately", () => {
  const sample = createBenchmark("laserstream");
  const tx = input(Object.values(fixtures)[0]);
  for (const slot of [42,43]) sample.addBlock({slot, source:"laserstream",blockTime:null,txs:[tx,{...tx, raw:new Uint8Array()}]});
  const {bench} = sample.finish("offline");
  assert.deepEqual(bench.totals.slots,[42,43]);
  assert.equal(bench.totals.decodeErrors,2);
  assert.equal(bench.totals.nonVoteTransactions,2);
  assert.equal(bench.totals.voteTransactions,0);
});
