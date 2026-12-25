// Signing and RPC helpers for the Edgenet scripts. Keys stay in memory.
import { createHash, randomBytes } from "node:crypto";
import { ed25519 } from "@noble/curves/ed25519.js";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";

export const RPC = "https://edgenet.solana.com";
const sha = (...parts) =>
  createHash("sha256")
    .update(Buffer.concat(parts.map((x) => Buffer.from(x))))
    .digest();
const offCurve = (address) => {
  try {
    ed25519.Point.fromBytes(address, true);
    return false;
  } catch {
    return true;
  }
};
export function postQuantum(seed) {
  const key = ml_dsa44.keygen(
    new Uint8Array(sha("solana-ml-dsa-44-key-derive-v1", seed)),
  );
  const hash = sha(key.publicKey);
  for (let bump = 255; bump >= 0; bump--) {
    const address = sha(
      "typed-signer",
      [1],
      hash,
      [bump],
      new Uint8Array(32),
      "ProgramDerivedAddress",
    );
    if (offCurve(address))
      return {
        address,
        sign: (m, context = address) =>
          Buffer.concat([
            Buffer.from([1, bump]),
            key.publicKey,
            ml_dsa44.sign(m, key.secretKey, {
              context: new Uint8Array(context),
              extraEntropy: false,
            }),
          ]),
      };
  }
}
export function classic(secret = randomBytes(32)) {
  return {
    address: Buffer.from(ed25519.getPublicKey(secret)),
    sign: (m) => Buffer.concat([Buffer.from([0]), ed25519.sign(m, secret)]),
  };
}
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export const decode58 = (s) => {
  let n = 0n;
  for (const c of s) n = n * 58n + BigInt(ALPHABET.indexOf(c));
  return Buffer.from(n.toString(16).padStart(64, "0"), "hex");
};
function retryDelay(response, attempt, backoffMs) {
  const raw = response.headers?.get?.("retry-after");
  if (raw !== null && raw !== undefined && raw.trim() !== "") {
    const seconds = Number(raw);
    if (Number.isFinite(seconds)) {
      return Math.max(0, Math.min(seconds * 1000, 10_000));
    }
    const dateMs = Date.parse(raw);
    if (Number.isFinite(dateMs)) {
      return Math.max(0, Math.min(dateMs - Date.now(), 10_000));
    }
  }
  return backoffMs * 2 ** attempt;
}

export async function rpc(
  method,
  params,
  {
    fetchImpl = fetch,
    retries = 3,
    backoffMs = 500,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = {},
) {
  for (let attempt = 0; ; attempt++) {
    let response;
    let text;
    try {
      response = await fetchImpl(RPC, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(20_000),
      });
      text = await response.text();
    } catch (error) {
      if (attempt < retries) {
        await sleep(backoffMs * 2 ** attempt);
        continue;
      }
      throw new Error(
        `Edgenet RPC ${method} transport error: ${error?.message ?? error}`,
        { cause: error },
      );
    }
    if (!response.ok) {
      if (
        (response.status === 429 || response.status >= 500) &&
        attempt < retries
      ) {
        await sleep(retryDelay(response, attempt, backoffMs));
        continue;
      }
      throw new Error(
        `Edgenet RPC ${method} HTTP ${response.status}: ${text.slice(0, 120)}`,
      );
    }
    let body;
    try {
      body = JSON.parse(text);
    } catch (error) {
      throw new Error(
        `Edgenet RPC ${method} returned non-JSON (HTTP ${response.status}): ${text.slice(0, 120)}`,
        { cause: error },
      );
    }
    if (
      !body ||
      typeof body !== "object" ||
      body.jsonrpc !== "2.0" ||
      (!("result" in body) && !("error" in body))
    ) {
      throw new Error(
        `Edgenet RPC ${method} returned invalid JSON-RPC payload: ${text.slice(0, 120)}`,
      );
    }
    if (
      "error" in body &&
      (!body.error ||
        typeof body.error !== "object" ||
        typeof body.error.code !== "number" ||
        typeof body.error.message !== "string")
    ) {
      throw new Error(
        `Edgenet RPC ${method} returned malformed JSON-RPC error: ${text.slice(0, 120)}`,
      );
    }
    return body;
  }
}
