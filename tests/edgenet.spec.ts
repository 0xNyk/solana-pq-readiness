import { expect, test } from "@playwright/test";
import { withKit } from "../scripts/edgenet-cli";
import wires from "./fixtures/edgenet/wires.json";
import { encodeBase58 } from "../lib/sdk/pda";
import {
  checkReceipt,
  checkSuite,
  genesis,
  receipts,
  RpcError,
  type Receipt,
  type Rpc,
} from "../scripts/edgenet";
import { computeTransactionV2Id } from "../lib/sdk/txv2";

// Captured base64 transactions from getTransaction at the slots listed in receipts.
// Model the proposed RPC independently of the SDK decoder, using the fixed wire layout.
const encoded: Record<string, string> = wires;
// First signature of the legacy funding transfer, encoded as an RPC transaction ID.
const legacyId =
  "4c1abd9779654ee2ed6dc67a1611b57de1f62f3f81ad15f8f713c4290ea81a5be08cda9e8a22cb75c6d7685236fb342d09fd60d151b9c35c39c3ad444fce6205";
const mixed = receipts.find((r) => r.schemes.join() === "mlDsa44,ed25519")!;
const oldBlock = new RpcError(
  -32602,
  "Invalid params: data did not match any variant of untagged enum RpcEncodingConfigWrapper.",
);
function signatures(receipt: Receipt, upgraded: boolean) {
  if (receipt.legacy) return [receipt.id];
  const wire = Buffer.from(encoded[receipt.id], "base64");
  let end = wire.length;
  return [...receipt.schemes]
    .reverse()
    .map((scheme) => {
      const start = end - (scheme === "ed25519" ? 65 : 3734);
      const bytes = wire.subarray(start, end);
      end = start;
      if (scheme === "ed25519")
        return upgraded
          ? { scheme, signature: bytes.subarray(1).toString("hex") }
          : encodeBase58(bytes.subarray(1));
      return upgraded
        ? {
            scheme,
            bump: bytes[1],
            publicKey: bytes.subarray(2, 1314).toString("hex"),
            signature: bytes.subarray(1314).toString("hex"),
          }
        : encodeBase58(bytes);
    })
    .reverse();
}

function replay(mode: "baseline" | "upgraded" | "mixed"): Rpc {
  return async (method, params) => {
    switch (method) {
      case "getGenesisHash":
        return genesis;
      case "getVersion":
        return { "solana-core": "fixture", "feature-set": 1 };
      case "getSlot":
        return 1500000;
      case "getSignaturesForAddress":
        return receipts.map((r) => ({
          signature: r.id,
          confirmationStatus: "finalized",
          transactionIndex: r.index,
          slot: r.slot,
          err: null,
        }));
    }
    const r = receipts.find((r) => r.slot === params[0] || r.id === params[0]);
    if (!r) throw new Error("unknown receipt");
    const upgraded = mode === "upgraded" || (mode === "mixed" && r === mixed);
    const transactionId = r.legacy ? legacyId : r.id;
    if (method === "getBlock") {
      if (!upgraded) throw oldBlock;
      return {
        transactionIds: [
          ...Array(r.index).fill("aa".repeat(32)),
          transactionId,
        ],
      };
    }
    if (method !== "getTransaction")
      throw new Error("unexpected method " + method);
    const { encoding } = params[1] as { encoding: string };
    const payer = r.legacy
      ? "HFTBk75qQYRsFN9c4mfjCsVPDHsa3ZWP9oRWi696aiJq"
      : "CGYYtqxvS9KEMtTLP9JofHnwELAW8y9QNRe1xgcWWE1S";
    const accountKeys = [
      encoding === "json"
        ? payer
        : { pubkey: payer, signer: true, writable: true },
    ];
    return {
      slot: r.slot,
      transactionIndex: r.index,
      version: r.legacy ? "legacy" : 2,
      meta: { err: null, fee: r.fee },
      ...(upgraded ? { transactionId } : {}),
      transaction:
        encoding === "base64"
          ? [encoded[r.id], encoding]
          : { signatures: signatures(r, upgraded), message: { accountKeys } },
    };
  };
}

test("matches the finalized mixed TxV2 ID with both signatures excluded", () => {
  const message = Buffer.from(encoded[mixed.id], "base64").subarray(
    0,
    -3734 - 65,
  );
  expect(Buffer.from(computeTransactionV2Id(message)).toString("hex")).toBe(
    mixed.id,
  );
});

for (const mode of ["baseline", "upgraded", "mixed"] as const) {
  test(
    "classifies " + mode + " responses across all five receipts",
    async () => {
      const kit = process.env.EDGENET_TEST_KIT;
      const rpc = kit ? withKit(replay(mode), kit) : replay(mode);
      const methods: string[] = [];
      const report = await checkSuite(async (method, params) => {
        methods.push(method);
        return rpc(method, params);
      }, "auto");
      expect(report.results.filter((r) => r.mode === "failed")).toEqual([]);
      expect(report.observed).toBe(mode);
      expect(report.passed).toBe(mode !== "mixed");
      expect(
        methods.filter((m) => m === "getSignaturesForAddress"),
      ).toHaveLength(1);
      expect(methods.filter((m) => m === "getTransaction")).toHaveLength(15);
    },
  );
}
test("preserves the base58 signature and exposes its 128-character legacy ID", async () => {
  const receipt = receipts.find((r) => r.legacy)!;
  const wire = Buffer.from(encoded[receipt.id], "base64");
  expect(wire.subarray(1, 65).toString("hex")).toBe(legacyId);
  await expect(checkReceipt(replay("upgraded"), receipt)).resolves.toBe(
    "upgraded",
  );
});

test("a valid baseline cannot pass the upgrade gate", async () => {
  const report = await checkSuite(replay("baseline"), "upgraded");
  expect(report.observed).toBe("baseline");
  expect(report.passed).toBe(false);
});
test("stops on a cluster reset before reading receipts", async () => {
  const calls: string[] = [];
  await expect(
    checkSuite(async (method) => {
      calls.push(method);
      return "different";
    }, "auto"),
  ).rejects.toThrow("genesis changed");
  expect(calls).toEqual(["getGenesisHash"]);
});
test("checks all three encodings with version 2 enabled", async () => {
  const encodings: string[] = [];
  const rpc = replay("upgraded");
  await checkReceipt(async (method, params) => {
    if (method === "getTransaction") {
      const config = params[1] as { encoding: string };
      expect(config).toMatchObject({
        maxSupportedTransactionVersion: 2,
        commitment: "finalized",
      });
      encodings.push(config.encoding);
    }
    return rpc(method, params);
  }, mixed);
  expect(encodings).toEqual(["base64", "json", "jsonParsed"]);
});

const upgraded = replay("upgraded");
test("rejects a partial upgrade missing the parsed transaction ID", async () => {
  const rpc: Rpc = async (method, params) => {
    const result = await upgraded(method, params);
    if (
      method === "getTransaction" &&
      (params[1] as { encoding: string }).encoding === "jsonParsed"
    )
      delete (result as { transactionId?: string }).transactionId;
    return result;
  };
  await expect(checkReceipt(rpc, mixed)).rejects.toThrow(
    "jsonParsed transactionId",
  );
});

test("rejects a string ML-DSA bump", async () => {
  const rpc: Rpc = async (method, params) => {
    const result = await upgraded(method, params);
    if (
      method === "getTransaction" &&
      (params[1] as { encoding: string }).encoding === "json"
    ) {
      const { transaction } = result as {
        transaction: { signatures: { bump: unknown }[] };
      };
      transaction.signatures[0].bump = String(transaction.signatures[0].bump);
    }
    return result;
  };
  await expect(checkReceipt(rpc, mixed)).rejects.toThrow(
    "json signatures differ from wire",
  );
});

for (const [name, method, replacement, error] of [
  [
    "wrong block ID",
    "getBlock",
    { transactionIds: ["00".repeat(32)] },
    "block ID at transactionIndex",
  ],
  [
    "wrong order",
    "getBlock",
    { transactionIds: ["00".repeat(32), mixed.id] },
    "block ID at transactionIndex",
  ],
  [
    "unrelated invalid params",
    "getBlock",
    new RpcError(-32602, "bad config"),
    "bad config",
  ],
  [
    "provider error",
    "getBlock",
    new RpcError(-32000, "unavailable"),
    "unavailable",
  ],
  ["missing history", "getSignaturesForAddress", [], "receipt missing"],
  ["null transaction", "getTransaction", null, "getTransaction base64"],
] as const) {
  test("rejects " + name, async () => {
    const rpc: Rpc = async (m, p) => {
      if (m !== method) return upgraded(m, p);
      if (replacement instanceof Error) throw replacement;
      return replacement;
    };
    await expect(checkReceipt(rpc, mixed)).rejects.toThrow(error);
  });
}

test("rejects plain JSON when parsed accounts were requested", async () => {
  const rpc: Rpc = async (method, params) => {
    if (
      method === "getTransaction" &&
      (params[1] as { encoding: string }).encoding === "jsonParsed"
    )
      return upgraded(method, [params[0], { encoding: "json" }]);
    return upgraded(method, params);
  };
  await expect(checkReceipt(rpc, mixed)).rejects.toThrow("parsed fee payer");
});
