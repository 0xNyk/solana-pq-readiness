import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { checkSuite, record, RpcError, type Rpc } from "./edgenet";

const endpoint = "https://edgenet.solana.com";
const methods = new Set([
  "getVersion",
  "getGenesisHash",
  "getSlot",
  "getBlock",
  "getTransaction",
  "getSignaturesForAddress",
]);

let requestId = 0;
const read: Rpc = async (method, params) => {
  assert(methods.has(method), "unexpected Edgenet method");
  const id = ++requestId;
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  assert(response.ok, method + " HTTP " + response.status);
  const body = record(await response.json(), method);
  assert(
    body.jsonrpc === "2.0" && body.id === id,
    method + " invalid RPC envelope",
  );
  if (body.error) {
    const error = record(body.error, method);
    assert(
      typeof error.code === "number" && typeof error.message === "string",
      "invalid RPC error",
    );
    throw new RpcError(error.code, error.message);
  }
  assert("result" in body, method + " missing result");
  return body.result;
};

// Replay the exact response through a trusted, locally built Kit without sending another request.
export function withKit(rpc: Rpc, path: string): Rpc {
  const kit = require(resolve(path));
  return async (method, params) => {
    const result = await rpc(method, params);
    if (
      method === "getTransaction" ||
      method === "getBlock" ||
      method === "getSignaturesForAddress"
    ) {
      const client = kit.createSolanaRpcFromTransport(
        async ({ payload }: { payload: { id: unknown } }) => ({
          id: payload.id,
          jsonrpc: "2.0",
          result: structuredClone(result),
        }),
      );
      const transformed = await client[method](...params).send();
      if (method === "getSignaturesForAddress") {
        assert(Array.isArray(result), "invalid address history");
        result.forEach((entry, index) => {
          assert.equal(
            transformed[index].signature,
            entry.signature,
            "Kit history ID",
          );
          assert.equal(
            transformed[index].transactionIndex,
            entry.transactionIndex,
            "Kit history index",
          );
          assert.equal(
            transformed[index].slot,
            BigInt(entry.slot),
            "Kit history slot",
          );
        });
        return result;
      }
      const raw = record(result, method);
      if (method === "getBlock") {
        assert.deepEqual(
          transformed.transactionIds,
          raw.transactionIds,
          "Kit block IDs",
        );
      } else {
        assert.equal(
          transformed.transactionId,
          raw.transactionId,
          "Kit transaction ID",
        );
        assert.equal(transformed.slot, BigInt(raw.slot as number), "Kit slot");
        assert.equal(
          transformed.transactionIndex,
          raw.transactionIndex,
          "Kit transactionIndex",
        );
        if (Array.isArray(raw.transaction)) {
          const wire = Buffer.from(raw.transaction[0], "base64");
          const tx = kit.getTransactionDecoder().decode(wire);
          assert.equal(
            kit.getSignatureFromTransaction(tx),
            params[0],
            "Kit wire ID",
          );
          assert(
            Buffer.from(kit.getTransactionEncoder().encode(tx)).equals(wire),
            "Kit wire round trip",
          );
        } else {
          assert.deepEqual(
            transformed.transaction.signatures,
            record(raw.transaction, "transaction").signatures,
            "Kit signature transformation",
          );
        }
      }
    }
    return result;
  };
}

async function main() {
  const {
    values: { expect, kit },
  } = parseArgs({
    options: {
      expect: { type: "string", default: "auto" },
      kit: { type: "string" },
    },
  });
  assert(
    expect === "baseline" || expect === "upgraded" || expect === "auto",
    "--expect must be baseline, upgraded or auto",
  );
  const rpc = kit ? withKit(read, kit) : read;
  const report = await checkSuite(rpc, expect);
  console.log(
    JSON.stringify({ endpoint, kitChecked: Boolean(kit), ...report }, null, 2),
  );
  if (!report.passed) process.exitCode = 1;
}
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
