#!/usr/bin/env -S npx tsx
import fs from "node:fs";
import path from "node:path";
import { buildBenchmark, toMarkdown } from "./report.ts";
import { redact, sampleLatestBlocks, type SampledBlock } from "./rpc.ts";

const USAGE = `helius-laserstream-pq: mainnet TxV2 + ML-DSA-44 congestion benchmark

Usage:
  npm run bench -- --mode rpc-sample --blocks 3 [--start-slot N]
  npm run bench -- --mode laserstream --blocks 100 [--region fra] [--commitment confirmed|finalized] [--timeout-s 600]

Options:
  --mode rpc-sample|laserstream   rpc-sample works today with a standard Helius key; laserstream needs Business/Professional mainnet LaserStream
  --blocks N                      number of blocks to measure (default 3 for rpc-sample, 100 for laserstream)
  --start-slot N                  rpc-sample: start walking back from this slot instead of the finalized tip
  --region R|URL                  laserstream region: ewr pitt slc lax lon ams fra tyo sgp (default fra) or a full endpoint URL
  --endpoint URL                  laserstream endpoint override (same as --region URL)
  --commitment C                  laserstream commitment: confirmed (default) or finalized
  --timeout-s S                   laserstream stop timeout (default 60 + 2 s per block)
  --out DIR                       output directory (default ./out)
  --rows                          also write per-transaction rows to out/rows-<timestamp>.json
`;

function parseArgs(argv: string[]) {
  const a: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith("--")) throw new Error(`unexpected argument ${k}`);
    const name = k.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) { a[name] = next; i++; } else a[name] = true;
  }
  return a;
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  if (a.help || a.h) { console.log(USAGE); return; }
  const mode = (a.mode as string) ?? "rpc-sample";
  if (mode !== "rpc-sample" && mode !== "laserstream") throw new Error(`--mode must be rpc-sample or laserstream`);
  const blocks = Number(a.blocks ?? (mode === "rpc-sample" ? 3 : 100));
  if (!Number.isInteger(blocks) || blocks <= 0) throw new Error("--blocks must be a positive integer");
  if (!process.env.HELIUS_API_KEY) throw new Error("HELIUS_API_KEY is not set");
  const outDir = path.resolve((a.out as string) ?? "out");

  let sampled: SampledBlock[];
  let skipped: number[] | undefined;
  let label: string;
  if (mode === "rpc-sample") {
    const start = a["start-slot"] ? Number(a["start-slot"]) : undefined;
    const r = await sampleLatestBlocks(blocks, start);
    sampled = r.blocks;
    skipped = r.skipped;
    label = "Helius mainnet JSON-RPC getBlock (finalized)";
  } else {
    const { streamBlocks, resolveEndpoint } = await import("./laserstream.ts");
    const endpoint = resolveEndpoint((a.endpoint as string) ?? (a.region as string) ?? process.env.LASERSTREAM_ENDPOINT ?? "fra");
    const commitment = ((a.commitment as string) ?? "confirmed") as "confirmed" | "finalized";
    if (commitment !== "confirmed" && commitment !== "finalized") throw new Error("--commitment must be confirmed or finalized");
    const timeoutMs = Number(a["timeout-s"] ?? 60 + 2 * blocks) * 1000;
    console.log(`subscribing to LaserStream blocks at ${endpoint} (${commitment}), target ${blocks} blocks`);
    sampled = await streamBlocks({ blocks, endpoint, commitment, timeoutMs, onBlock: (b, i) => console.log(`block ${i}/${blocks}: slot ${b.slot}, ${b.txs.length} txs`) });
    label = `Helius LaserStream gRPC blocks (${endpoint}, ${commitment})`;
  }

  const { bench, rows } = buildBenchmark(mode, sampled, label, skipped);
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = bench.generatedAt.replace(/[:.]/g, "-");
  const jsonPath = path.join(outDir, `benchmark-${stamp}.json`);
  const mdPath = path.join(outDir, `benchmark-${stamp}.md`);
  const json = JSON.stringify(bench, null, 2) + "\n";
  const md = toMarkdown(bench);
  const key = process.env.HELIUS_API_KEY!;
  if (json.includes(key) || md.includes(key)) throw new Error("refusing to write output containing the API key");
  fs.writeFileSync(jsonPath, json);
  fs.writeFileSync(mdPath, md);
  if (a.rows) fs.writeFileSync(path.join(outDir, `rows-${stamp}.json`), JSON.stringify(rows.map((r, i) => ({ ...r, seq: i })), null, 1) + "\n");

  const t = bench.totals;
  console.log(`mode=${mode} blocks=${t.blocks} slots=${t.slots.join(",")} non-vote=${t.nonVoteTransactions} vote=${t.voteTransactions} decodeErrors=${t.decodeErrors}`);
  for (const s of ["payer", "wallets", "all"] as const) {
    const x = t.scenarios[s];
    console.log(`  ${s.padEnd(7)} >8192: ${x.over8192} (${x.pctOver8192}%)  >12288: ${x.over12288} (${x.pctOver12288}%)  expansion ${t.expansionRatio[s]}x`);
  }
  console.log(`wrote ${jsonPath}`);
  console.log(`wrote ${mdPath}`);
}

main().catch((e) => {
  console.error("error:", redact(String((e as Error)?.message ?? e)));
  process.exit(1);
});
