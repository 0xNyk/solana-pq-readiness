// Offline only. Synthetic lifetime and disposable signers, no wallet or RPC.
import { postQuantum } from "../../replay/edgenet.mjs";
import { readFileSync } from "node:fs";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa";

// Public test inputs make all SDKs see identical signatures across reruns.
const keys = Array.from({ length: 3 }, (_, i) =>
  postQuantum(new Uint8Array(32).fill(i + 1)),
);
function wire(bytes, count) {
  const signers = keys.slice(0, count);
  const config = Buffer.alloc(8);
  config.writeUInt32LE(200000);
  config.writeUInt32LE(1 << 20, 4);
  const prefix = Buffer.concat([
    Buffer.from([130, count, 0, 1, 12, 0, 0, 0]),
    Buffer.alloc(32, 7),
    Buffer.from([1, count + 1]),
    ...signers.map((k) => k.address),
    Buffer.alloc(32),
    config,
  ]);
  // One padded zero-lamport System transfer from the payer to itself.
  const length = bytes - prefix.length - 6 - count * 3734;
  if (length < 12 || length > 65535)
    throw new Error("Invalid instruction length");
  const data = Buffer.alloc(length);
  data.writeUInt32LE(2);
  const message = new Uint8Array(
    Buffer.concat([
      prefix,
      Buffer.from([count, 2, length & 255, length >> 8, 0, 0]),
      data,
    ]),
  );
  const slots = signers.map((k) => {
    const slot = k.sign(message);
    if (
      !ml_dsa44.verify(
        new Uint8Array(slot.subarray(2, 1314)),
        message,
        new Uint8Array(slot.subarray(1314)),
        new Uint8Array(k.address),
      )
    )
      throw new Error("Signature did not verify");
    return slot;
  });
  const result = Buffer.concat([message, ...slots]);
  if (result.length !== bytes) throw new Error("Wrong fixture size");
  return new Uint8Array(result);
}

export const boundaries = [8191, 8192, 8193, 12287, 12288, 12289].flatMap(
  (bytes) =>
    (bytes >= 3 * 3734 ? [1, 2, 3] : [1, 2]).map((signers) => ({
      bytes,
      signers,
      wire: wire(bytes, signers),
    })),
);

// Probes outside this folder read these files instead of signing again. They must match byte for byte.
const saved = JSON.parse(
  readFileSync(new URL("../sizes.json", import.meta.url), "utf8"),
);
const expected = boundaries
  .filter(({ bytes }) => bytes === 8192 || bytes === 12288)
  .map(({ wire, ...rest }) => ({
    ...rest,
    wire: Buffer.from(wire).toString("base64"),
  }));
if (JSON.stringify(saved) !== JSON.stringify(expected))
  throw new Error("compat/sizes.json differs from the generated transactions");
