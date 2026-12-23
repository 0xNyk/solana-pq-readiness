// Signs rebuilt mainnet messages with real ML-DSA-44 keys and simulates them on Edgenet.
// usage: node replay/edgenet_shapes.mjs <funded ML-DSA-44 wallet JSON with a "seed" field>
// Only the fee payer needs a funded wallet. Every other signer is a throwaway key kept in memory.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { RPC, classic, decode58, postQuantum, rpc } from "./edgenet.mjs";

const here = (name) => new URL(name, import.meta.url);

const payer = postQuantum(
  Uint8Array.from(JSON.parse(readFileSync(process.argv[2])).seed),
);
const shapes = JSON.parse(readFileSync(here("edgenet-shapes.in.json")));
const { blockhash } = (
  await rpc("getLatestBlockhash", [{ commitment: "confirmed" }])
).result.value;

async function simulate(
  { message, ed25519: classicSigners, ...shape },
  tamper = false,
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
  const reply = await rpc("simulateTransaction", [
    wire.toString("base64"),
    { encoding: "base64", sigVerify: true, commitment: "confirmed" },
  ]);
  return {
    ...shape,
    signers: signers.length,
    ed25519_signers: classicSigners.length,
    refused: reply.error?.message ?? null,
    simulation: reply.error ? null : (reply.result.value.err ?? "ok"),
  };
}

const results = [];
for (let i = 0; i < shapes.length; i += 4)
  results.push(
    ...(await Promise.all(
      shapes.slice(i, i + 4).map((shape) => simulate(shape)),
    )),
  );
// A changed signature must be refused, otherwise the results above prove nothing about signing.
const control = await simulate(
  shapes.find((s) => s.bytes <= 8192),
  true,
);
const { result: node } = await rpc("getVersion", []);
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
  JSON.stringify([r.bytes > 8192 ? "over" : "fits", r.refused ?? r.simulation]),
);
for (const [key, group] of tally) console.log(group.length, key.slice(0, 220));
