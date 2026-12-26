/**
 * Live LaserStream gRPC block subscriber (helius-laserstream v2, Yellowstone-compatible).
 * Mainnet LaserStream needs a Helius Business or Professional plan.
 * Auth: the SDK sends the API key in the gRPC "x-token" metadata header.
 */
import { grpcTxToInput, type GrpcTxInfo } from "./grpc-convert.ts";
import { redact, type SampledBlock } from "./rpc.ts";

export const REGIONS: Record<string, string> = {
  ewr: "https://laserstream-mainnet-ewr.helius-rpc.com",
  pitt: "https://laserstream-mainnet-pitt.helius-rpc.com",
  slc: "https://laserstream-mainnet-slc.helius-rpc.com",
  lax: "https://laserstream-mainnet-lax.helius-rpc.com",
  lon: "https://laserstream-mainnet-lon.helius-rpc.com",
  ams: "https://laserstream-mainnet-ams.helius-rpc.com",
  fra: "https://laserstream-mainnet-fra.helius-rpc.com",
  tyo: "https://laserstream-mainnet-tyo.helius-rpc.com",
  sgp: "https://laserstream-mainnet-sgp.helius-rpc.com",
};

export function resolveEndpoint(regionOrEndpoint: string): string {
  if (/^https?:\/\//.test(regionOrEndpoint)) return regionOrEndpoint;
  const e = REGIONS[regionOrEndpoint];
  if (!e) throw new Error(`unknown region "${regionOrEndpoint}". Use one of: ${Object.keys(REGIONS).join(", ")} or a full https endpoint`);
  return e;
}

interface GrpcBlock extends Record<string, unknown> {
  slot?: unknown;
  blockTime?: { timestamp?: unknown } | null;
  transactions?: GrpcTxInfo[];
}

export function grpcBlockToSampled(b: GrpcBlock): SampledBlock {
  const txs = (b.transactions ?? []).map(grpcTxToInput);
  const ts = b.blockTime?.timestamp;
  return { slot: Number(b.slot), blockTime: ts == null ? null : Number(ts), source: "laserstream", txs };
}

export async function streamBlocks(opts: {
  blocks: number;
  endpoint: string;
  commitment: "confirmed" | "finalized";
  timeoutMs: number;
  onBlock?: (b: SampledBlock, i: number) => void;
}): Promise<SampledBlock[]> {
  const apiKey = process.env.HELIUS_API_KEY;
  if (!apiKey) throw new Error("HELIUS_API_KEY is not set");
  const ls = await import("helius-laserstream");
  const commitment = opts.commitment === "finalized" ? ls.CommitmentLevel.FINALIZED : ls.CommitmentLevel.CONFIRMED;
  const request = {
    blocks: { pq: { includeTransactions: true, includeAccounts: false, includeEntries: false } },
    commitment,
    accounts: {}, slots: {}, transactions: {}, transactionsStatus: {}, blocksMeta: {}, entry: {}, accountsDataSlice: [],
  } as unknown as Parameters<typeof ls.subscribe>[1];

  const out: SampledBlock[] = [];
  const seen = new Set<number>();
  let handle: { cancel(): void } | undefined;
  let done = false;

  await new Promise<void>((resolve, reject) => {
    const finish = (err?: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { handle?.cancel(); } catch { /* ignore */ }
      err ? reject(err) : resolve();
    };
    const timer = setTimeout(() => finish(new Error(`laserstream timeout after ${opts.timeoutMs} ms with ${out.length}/${opts.blocks} blocks`)), opts.timeoutMs);
    ls.subscribe(
      { apiKey, endpoint: opts.endpoint, maxReconnectAttempts: 5 },
      request,
      (update) => {
        const b = (update as unknown as { block?: GrpcBlock }).block;
        if (!b || done) return;
        const slot = Number(b.slot);
        if (seen.has(slot)) return;
        seen.add(slot);
        try {
          const s = grpcBlockToSampled(b);
          out.push(s);
          opts.onBlock?.(s, out.length);
        } catch (e) {
          finish(new Error("failed to convert gRPC block " + slot + ": " + redact((e as Error).message)));
          return;
        }
        if (out.length >= opts.blocks) finish();
      },
      (error) => finish(new Error("laserstream error: " + redact(String(error?.message ?? error)))),
    ).then((h) => { handle = h; if (done) h.cancel(); }, (e) => finish(new Error("laserstream subscribe failed: " + redact(String((e as Error)?.message ?? e)))));
  });
  try { ls.shutdownAllStreams(); } catch { /* ignore */ }
  return out;
}
