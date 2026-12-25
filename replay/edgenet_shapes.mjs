// Signs rebuilt mainnet messages with real ML-DSA-44 keys and simulates them on Edgenet.
// usage: node replay/edgenet_shapes.mjs <funded ML-DSA-44 wallet JSON with a "seed" field>
// Only the fee payer needs a funded wallet. Every other signer is a throwaway key kept in memory.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RPC, classic, decode58, postQuantum, rpc } from "./edgenet.mjs";

const here = (name) => new URL(name, import.meta.url);
// JSON-RPC codes that indicate the node refused the transaction itself rather than a server failure.
const REFUSAL_CODES = new Set([-32602, -32002, -32015]);

async function rpcResult(method, params, callRpc = rpc) {
  const reply = await callRpc(method, params);
  if (reply.error)
    throw new Error(
      `Edgenet RPC ${method} error ${reply.error.code}: ${reply.error.message}`,
    );
  return reply.result;
}

export async function simulate(
  { message, ed25519: classicSigners, ...shape },
  tamper = false,
  { payer, blockhash, rpc: callRpc = rpc },
) {
  const bytes = Buffer.from(message, "base64");
  const signers = Array.from({ length: bytes[1] }, (_, i) =>
    i === 0
      ? payer
      : classicSigners.includes(i)
        ? classic()
        : postQuantum(randomBytes(32)),
  );
  decode58(blockhash).copy(bytes, 8);
  signers.forEach((s, i) => s.address.copy(bytes, 42 + 32 * i));
  // The study leaves the compute and data limits at zero. Give them usable values.
  const config = 42 + 32 * bytes[41] + (bytes[4] & 3 ? 8 : 0);
  bytes.writeUInt32LE(1_400_000, config);
  bytes.writeUInt32LE(64 * 1024 * 1024, config + 4);
  const wire = Buffer.concat([
    bytes,
    ...signers.map((s) => s.sign(new Uint8Array(bytes))),
  ]);
  if (wire.length !== shape.bytes)
    throw new Error(
      `${shape.slot}/${shape.index}: built ${wire.length} B, model says ${shape.bytes} B`,
    );
  if (tamper) wire[wire.length - 1] ^= 1;
  const reply = await callRpc("simulateTransaction", [
    wire.toString("base64"),
    { encoding: "base64", sigVerify: true, commitment: "confirmed" },
  ]);
  if (reply.error) {
    if (!REFUSAL_CODES.has(reply.error.code))
      throw new Error(
        `Edgenet RPC simulateTransaction error ${reply.error.code}: ${reply.error.message}`,
      );
    return {
      ...shape,
      signers: signers.length,
      ed25519_signers: classicSigners.length,
      refused: reply.error.message,
      simulation: null,
    };
  }
  if (
    !reply.result ||
    typeof reply.result !== "object" ||
    !reply.result.value ||
    typeof reply.result.value !== "object"
  )
    throw new Error("Edgenet RPC simulateTransaction returned no result.value");
  return {
    ...shape,
    signers: signers.length,
    ed25519_signers: classicSigners.length,
    refused: null,
    simulation: reply.result.value.err ?? "ok",
  };
}

async function main() {
  const payer = postQuantum(
    Uint8Array.from(JSON.parse(readFileSync(process.argv[2])).seed),
  );
  const shapes = JSON.parse(readFileSync(here("edgenet-shapes.in.json")));
  const { blockhash } = (
    await rpcResult("getLatestBlockhash", [{ commitment: "confirmed" }])
  ).value;
  const opts = { payer, blockhash };
  const results = [];
  for (let i = 0; i < shapes.length; i += 4)
    results.push(
      ...(await Promise.all(
        shapes.slice(i, i + 4).map((shape) => simulate(shape, false, opts)),
      )),
    );
  // A changed signature must be refused, otherwise the results above prove nothing about signing.
  const control = await simulate(
    shapes.find((s) => s.bytes <= 8192),
    true,
    opts,
  );
  const node = await rpcResult("getVersion", []);
  writeFileSync(
    here("edgenet-shapes.json"),
    JSON.stringify(
      {
        tested_at: new Date().toISOString().slice(0, 16) + "Z",
        rpc: RPC,
        node: node["solana-core"],
        tampered_signature: control.refused ?? control.simulation,
        results,
      },
      null,
      1,
    ) + "\n",
  );
  console.log("tampered signature:", control.refused ?? control.simulation);
  const tally = Map.groupBy(results, (r) =>
    JSON.stringify([
      r.bytes > 8192 ? "over" : "fits",
      r.refused ?? r.simulation,
    ]),
  );
  for (const [key, group] of tally)
    console.log(group.length, key.slice(0, 220));
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1])
) {
  await main();
}
