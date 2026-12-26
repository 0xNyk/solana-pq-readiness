/** Read-only Helius JSON-RPC block sampling. The API key is read from env and never logged. */
import { b58decode } from "./base58.ts";
import type { TxInput } from "./model.ts";

export interface SampledBlock {
  slot: number;
  blockTime: number | null;
  source: "rpc" | "laserstream" | "offline";
  txs: TxInput[];
}

export function redact(text: string): string {
  const key = process.env.HELIUS_API_KEY;
  let out = text.replace(/api-key=[^&\s"']+/gi, "api-key=<redacted>");
  if (key) out = out.split(key).join("<redacted>");
  return out;
}

function rpcUrl(): string {
  const key = process.env.HELIUS_API_KEY;
  if (!key) throw new Error("HELIUS_API_KEY is not set");
  return "https://mainnet.helius-rpc.com/?api-key=" + key;
}

export async function rpcCall<T>(
  method: string,
  params: unknown[],
  tries = 5,
): Promise<T> {
  let lastErr = "";
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      const res = await fetch(rpcUrl(), {
        method: "POST",
        signal: AbortSignal.timeout(60000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      if (res.status === 429 || res.status >= 500) {
        lastErr = `HTTP ${res.status}`;
        await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
        continue;
      }
      const j = (await res.json()) as {
        result?: T;
        error?: { code: number; message: string };
      };
      if (j.error) {
        // -32009 / -32007: slot skipped or missing. Surface as a typed skip.
        const err = new Error(
          `RPC ${method} error ${j.error.code}: ${redact(j.error.message)}`,
        ) as Error & { code?: number };
        err.code = j.error.code;
        throw err;
      }
      return j.result as T;
    } catch (e) {
      const err = e as Error & { code?: number };
      if (err.code !== undefined) throw err;
      lastErr = redact(err.message);
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
  }
  throw new Error(`RPC ${method} failed after ${tries} tries: ${lastErr}`);
}

interface RpcBlock {
  blockTime: number | null;
  transactions: {
    transaction: [string, string];
    version?: unknown;
    meta: {
      err: unknown;
      preBalances: number[];
      postBalances: number[];
      loadedAddresses?: { writable?: string[]; readonly?: string[] };
    } | null;
  }[];
}

export async function getFinalizedSlot(): Promise<number> {
  return rpcCall<number>("getSlot", [{ commitment: "finalized" }]);
}

export async function getBlock(slot: number): Promise<SampledBlock | null> {
  let b: RpcBlock | null;
  try {
    b = await rpcCall<RpcBlock | null>("getBlock", [
      slot,
      {
        encoding: "base64",
        maxSupportedTransactionVersion: 1,
        transactionDetails: "full",
        rewards: false,
        commitment: "finalized",
      },
    ]);
  } catch (e) {
    const code = (e as { code?: number }).code;
    if (code === -32007 || code === -32009 || code === -32004) return null; // skipped slot
    throw e;
  }
  if (b === null) return null;
  if (!Array.isArray(b?.transactions))
    throw new Error("Missing block transactions");
  return {
    slot,
    blockTime: b.blockTime,
    source: "rpc",
    txs: b.transactions.map((t) => transactionInput(t, slot)),
  };
}

export type RpcTransaction = RpcBlock["transactions"][number];
export function transactionInput(t: RpcTransaction, slot: number): TxInput {
  if (!t.meta) throw new Error("Missing transaction metadata at slot " + slot);
  const la = t.meta.loadedAddresses ?? {};
  return {
    raw: Uint8Array.from(Buffer.from(t.transaction[0], "base64")),
    rpcVersion: t.version,
    meta: {
      err: t.meta.err,
      preBalances: t.meta.preBalances,
      postBalances: t.meta.postBalances,
      loadedWritable: (la.writable ?? []).map(b58decode),
      loadedReadonly: (la.readonly ?? []).map(b58decode),
    },
  };
}

/** Latest N produced finalized blocks, walking back from the finalized tip (minus a small margin). */
export async function sampleLatestBlocks(
  n: number,
  startSlot?: number,
): Promise<{ blocks: SampledBlock[]; skipped: number[] }> {
  let slot = startSlot ?? (await getFinalizedSlot()) - 5;
  const blocks: SampledBlock[] = [];
  const skipped: number[] = [];
  let guard = 0;
  while (slot >= 0 && blocks.length < n && guard++ < n * 10 + 50) {
    const b = await getBlock(slot);
    if (b) blocks.push(b);
    else skipped.push(slot);
    slot--;
  }
  if (blocks.length !== n)
    throw new Error(
      `Incomplete RPC sample: got ${blocks.length} of ${n} blocks`,
    );
  return { blocks: blocks.reverse(), skipped };
}
