import { strict as assert } from "node:assert";
import { ed25519 } from "@noble/curves/ed25519.js";
import { encodeBase58, decodeBase58 } from "../lib/sdk/pda";
import {
  deserializeTransactionV2,
  inspectTransactionV2Bytes,
  serializeTransactionV2,
  serializeTypedSignature,
  verifyTransactionV2Signatures,
} from "../lib/sdk/txv2";

export const genesis = "wnK3YuJPu95kQmNkCsSNZVphQBANPDxqXVrwBQndFWk";
// All five finalized transactions involve this address, including its legacy funding transfer.
const address = "CGYYtqxvS9KEMtTLP9JofHnwELAW8y9QNRe1xgcWWE1S";

export type Receipt = {
  id: string;
  slot: number;
  index: number;
  bytes: number;
  fee: number;
  legacy?: true;
  schemes: ("mlDsa44" | "ed25519")[];
};

export const receipts: Receipt[] = [
  {
    id: "99ab23ba80879ff36abefed53c93df5c35a02a0e2c47dcc29af8e42e5f4ab5ff",
    slot: 1449136,
    index: 0,
    bytes: 3898,
    fee: 5000,
    schemes: ["mlDsa44"],
  },
  {
    id: "35f8d93e7d3206643b57de49831c61a7ca284c842232d88c46d2124d7cf4278c",
    slot: 1449141,
    index: 0,
    bytes: 4013,
    fee: 10000,
    schemes: ["mlDsa44", "ed25519"],
  },
  {
    id: "c34c2b76dd24b6ebcd30e0d7bb8b4a1d0be81ee8b6d583da0ee7980ca9ff4ba3",
    slot: 1449147,
    index: 0,
    bytes: 8192,
    fee: 10000,
    schemes: ["mlDsa44", "mlDsa44"],
  },
  {
    id: "e51c64c5e3dd62f881de91f3a747035737b66856494887147438ff4ae45f37e9",
    slot: 1449156,
    index: 1,
    bytes: 3906,
    fee: 30000,
    schemes: ["mlDsa44"],
  },
  {
    id: "2XFZvTPjyosqjSgRVYUkTzMCKdjTY67vj54Psf9LWubPY738dA6uNmwN4uAXKC5d4ZcqZqXLtWAP7BtiZAHdiwLx",
    slot: 1449131,
    index: 0,
    bytes: 215,
    legacy: true,
    fee: 5000,
    schemes: ["ed25519"],
  },
];

export type Rpc = (method: string, params: unknown[]) => Promise<unknown>;
export class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

export function record(value: unknown, name: string): Record<string, unknown> {
  assert(
    value && typeof value === "object" && !Array.isArray(value),
    name + " missing or invalid",
  );
  return value as Record<string, unknown>;
}

function checkWire(wire: Uint8Array, receipt: Receipt, upgraded: boolean) {
  assert.equal(wire.length, receipt.bytes, "wire size");
  if (receipt.legacy === true) {
    assert.equal(wire[0], 1, "legacy signature count");
    assert.equal(
      encodeBase58(wire.subarray(1, 65)),
      receipt.id,
      "legacy signature",
    );
    // After the 64-byte signature, check the three header bytes and the key count.
    assert.deepEqual([...wire.subarray(65, 69)], [1, 0, 1, 3], "legacy header");
    assert(
      ed25519.verify(
        wire.subarray(1, 65),
        wire.subarray(65),
        wire.subarray(69, 101),
      ),
      "legacy signature verification",
    );
    return {
      payer: encodeBase58(wire.subarray(69, 101)),
      signatures: [receipt.id],
    };
  }
  const tx = deserializeTransactionV2(wire);
  assert.equal(
    inspectTransactionV2Bytes(wire).txidHex,
    receipt.id,
    "transaction hash",
  );
  assert.deepEqual(serializeTransactionV2(tx), wire, "wire round trip");
  assert(
    verifyTransactionV2Signatures(tx).valid,
    "typed signature verification",
  );
  assert.equal(
    encodeBase58(tx.message.accountKeys[0]),
    address,
    "ML-DSA-44 fee payer",
  );
  const signatures = tx.signatures.map((entry) =>
    entry.scheme === 0
      ? {
          scheme: "ed25519",
          signature: Buffer.from(entry.signature).toString("hex"),
        }
      : {
          scheme: "mlDsa44",
          signature: Buffer.from(entry.signature).toString("hex"),
          publicKey: Buffer.from(entry.publicKey).toString("hex"),
          bump: entry.bump,
        },
  );
  assert.deepEqual(
    signatures.map((x) => x.scheme),
    receipt.schemes,
    "signature schemes",
  );
  if (upgraded) return { payer: address, signatures };
  // The original RPC serialized Ed25519 without the wire tag.
  return {
    payer: address,
    signatures: tx.signatures.map((s) =>
      encodeBase58(s.scheme === 0 ? s.signature : serializeTypedSignature(s)),
    ),
  };
}

async function blockMode(rpc: Rpc, receipt: Receipt, lookupId: string) {
  let result;
  try {
    result = await rpc("getBlock", [
      receipt.slot,
      {
        commitment: "finalized",
        transactionDetails: "ids",
        rewards: false,
        maxSupportedTransactionVersion: 2,
      },
    ]);
  } catch (error) {
    // Only the pinned build's specific unsupported-mode response counts as baseline.
    if (
      error instanceof RpcError &&
      error.code === -32602 &&
      error.message.includes("RpcEncodingConfigWrapper")
    )
      return "baseline";
    throw error;
  }
  const block = record(result, "getBlock");
  const ids = block.transactionIds;
  assert(
    Array.isArray(ids) &&
      ids.every(
        (id) =>
          typeof id === "string" && /^(?:[a-f0-9]{64}|[a-f0-9]{128})$/.test(id),
      ),
    "invalid transactionIds",
  );
  assert(
    !("transactions" in block || "signatures" in block || "rewards" in block),
    "unexpected fields in ID-only block",
  );
  assert.equal(ids[receipt.index], lookupId, "block ID at transactionIndex");
  return "upgraded";
}

export async function checkReceipt(
  rpc: Rpc,
  receipt: Receipt,
): Promise<"baseline" | "upgraded"> {
  const legacy = receipt.legacy === true;
  const lookupId = legacy
    ? Buffer.from(decodeBase58(receipt.id)).toString("hex")
    : receipt.id;
  const mode = await blockMode(rpc, receipt, lookupId);
  async function fetchTransaction(encoding: string) {
    const response = record(
      await rpc("getTransaction", [
        receipt.id,
        {
          commitment: "finalized",
          encoding,
          maxSupportedTransactionVersion: 2,
        },
      ]),
      "getTransaction " + encoding,
    );
    assert.equal(response.version, legacy ? "legacy" : 2, "version");
    assert.equal(response.slot, receipt.slot, "slot");
    assert.equal(response.transactionIndex, receipt.index, "transactionIndex");
    const meta = record(response.meta, "meta");
    assert.equal(meta.err, null, "transaction execution");
    assert.equal(meta.fee, receipt.fee, "transaction fee");
    assert.equal(
      response.transactionId,
      mode === "upgraded" ? lookupId : undefined,
      encoding + " transactionId",
    );
    return response.transaction;
  }
  const raw = await fetchTransaction("base64");
  assert(
    Array.isArray(raw) &&
      raw.length === 2 &&
      typeof raw[0] === "string" &&
      raw[1] === "base64",
    "expected base64 wire tuple",
  );
  const wire = Buffer.from(raw[0], "base64");
  assert(wire.toString("base64") === raw[0], "invalid base64");
  const expected = checkWire(
    new Uint8Array(wire),
    receipt,
    mode === "upgraded",
  );
  for (const encoding of ["json", "jsonParsed"]) {
    const tx = record(await fetchTransaction(encoding), encoding);
    assert.deepEqual(
      tx.signatures,
      expected.signatures,
      encoding + " signatures differ from wire",
    );
    const keys = record(tx.message, encoding + " message").accountKeys;
    assert(Array.isArray(keys), encoding + " account keys");
    if (encoding === "json") {
      assert.equal(keys[0], expected.payer, "JSON fee payer");
    } else {
      const payer = record(keys[0], "parsed fee payer");
      assert.equal(payer.pubkey, expected.payer, "parsed fee payer address");
      assert(
        payer.signer === true && payer.writable === true,
        "parsed fee payer permissions",
      );
    }
  }
  const history = await rpc("getSignaturesForAddress", [
    address,
    { commitment: "finalized", limit: 100 },
  ]);
  assert(
    Array.isArray(history) &&
      history.some(
        (item) =>
          item?.signature === receipt.id &&
          item.slot === receipt.slot &&
          item.transactionIndex === receipt.index &&
          item.confirmationStatus === "finalized" &&
          item.err === null,
      ),
    "receipt missing from address history",
  );
  return mode;
}

export async function checkSuite(
  rpc: Rpc,
  expect: "auto" | "baseline" | "upgraded",
) {
  const actualGenesis = await rpc("getGenesisHash", []);
  assert.equal(
    actualGenesis,
    genesis,
    "Edgenet genesis changed. Recheck receipt retention before testing.",
  );
  const version = record(await rpc("getVersion", []), "getVersion");
  const slot = await rpc("getSlot", [{ commitment: "finalized" }]);
  assert(
    typeof slot === "number" &&
      Number.isSafeInteger(slot) &&
      receipts.every((r) => slot >= r.slot) &&
      typeof version["solana-core"] === "string",
    "invalid cluster metadata",
  );
  // Every receipt uses the same address and finalized history query.
  let history: Promise<unknown> | undefined;
  const cached: Rpc = (method, params) =>
    method === "getSignaturesForAddress"
      ? (history ??= rpc(method, params))
      : rpc(method, params);
  const results = [];
  for (const receipt of receipts) {
    try {
      const mode = await checkReceipt(cached, receipt);
      results.push({ ...receipt, mode });
    } catch (error) {
      results.push({
        ...receipt,
        mode: "failed",
        reason:
          error instanceof Error
            ? error.message.slice(0, 300)
            : "Unknown error",
      });
    }
  }
  const modes = new Set(results.map((r) => r.mode));
  const observed = modes.has("failed")
    ? "failed"
    : modes.size === 1
      ? results[0].mode
      : "mixed";
  const passed =
    observed !== "failed" &&
    observed !== "mixed" &&
    (expect === "auto" || expect === observed);
  return {
    checkedAt: new Date().toISOString(),
    genesis,
    version,
    slot,
    expect,
    observed,
    passed,
    results,
  };
}
