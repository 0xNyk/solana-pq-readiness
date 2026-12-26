#!/usr/bin/env -S npx tsx
import fs from "node:fs";
import path from "node:path";
import { createBenchmark, toMarkdown } from "./report.ts";
import { redact, sampleLatestBlocks } from "./rpc.ts";
import { RowOutput } from "./row-output.ts";

const USAGE = `helius-laserstream-pq: mainnet TxV2 + ML-DSA-44 congestion benchmark

Usage:
  npm run bench:offline [-- --rows]
  npm run bench -- --mode rpc-sample --blocks 3 [--start-slot N]
  npm run bench -- --mode laserstream --blocks 100 [--region fra] [--commitment confirmed|finalized] [--timeout-s 600]

Options:
  --mode offline|rpc-sample|laserstream   offline uses saved examples. Live modes require Helius access.
  --blocks N                      number of blocks to measure (default 3 for rpc-sample, 100 for laserstream)
  --start-slot N                  rpc-sample: start walking back from this slot instead of the finalized tip
  --region R|URL                  laserstream region: ewr pitt slc lax lon ams fra tyo sgp (default fra) or its HTTPS endpoint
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
    if (["rows", "help", "h"].includes(name)) {
      a[name] = true;
      continue;
    }
    if (
      ![
        "blocks",
        "start-slot",
        "mode",
        "region",
        "endpoint",
        "commitment",
        "timeout-s",
        "out",
      ].includes(name)
    )
      throw new Error("Unknown option " + k);
    const next = argv[++i];
    if (!next || next.startsWith("--"))
      throw new Error("Expected a value for " + k);
    a[name] = next;
  }
  return a;
}

async function main() {
  let rowOutput: RowOutput | undefined;
  try {
    const a = parseArgs(process.argv.slice(2));
    if (a.help || a.h) {
      console.log(USAGE);
      return;
    }
    const mode = (a.mode as string) ?? "rpc-sample";
    if (mode !== "offline" && mode !== "rpc-sample" && mode !== "laserstream")
      throw new Error(`--mode must be offline, rpc-sample or laserstream`);
    const allowed = [
      "mode",
      "out",
      "rows",
      ...(mode === "offline"
        ? []
        : mode === "rpc-sample"
          ? ["blocks", "start-slot"]
          : ["blocks", "region", "endpoint", "timeout-s", "commitment"]),
    ];
    for (const name of Object.keys(a))
      if (!allowed.includes(name))
        throw new Error(`--${name} is unavailable in ${mode} mode`);
    const blocks = Number(a.blocks ?? (mode === "rpc-sample" ? 3 : 100));
    if (!Number.isSafeInteger(blocks) || blocks <= 0)
      throw new Error("--blocks must be a positive integer");
    if (mode !== "offline" && !process.env.HELIUS_API_KEY)
      throw new Error("HELIUS_API_KEY is not set");
    const outDir = path.resolve((a.out as string) ?? "out");
    if (a.rows) rowOutput = new RowOutput(outDir);

    const sample = createBenchmark(mode, {
      onRow: rowOutput?.append.bind(rowOutput),
    });
    let skipped: number[] | undefined;
    let label: string;
    if (mode === "offline") {
      const { offlineSamples } = await import("./offline.ts");
      offlineSamples().forEach(sample.addBlock);
      label = "SolPQ saved replay examples";
    } else if (mode === "rpc-sample") {
      const start = a["start-slot"] ? Number(a["start-slot"]) : undefined;
      if (start !== undefined && (!Number.isSafeInteger(start) || start < 0))
        throw new Error("Invalid start slot");
      const r = await sampleLatestBlocks(blocks, start);
      r.blocks.forEach(sample.addBlock);
      skipped = r.skipped;
      label = "Helius mainnet JSON-RPC getBlock (finalized)";
    } else {
      const { streamBlocks, resolveEndpoint } =
        await import("./laserstream.ts");
      const endpoint = resolveEndpoint(
        (a.endpoint as string) ??
          (a.region as string) ??
          process.env.LASERSTREAM_ENDPOINT ??
          "fra",
      );
      const commitment = ((a.commitment as string) ?? "confirmed") as
        "confirmed" | "finalized";
      if (commitment !== "confirmed" && commitment !== "finalized")
        throw new Error("--commitment must be confirmed or finalized");
      const timeoutMs = Number(a["timeout-s"] ?? 60 + 2 * blocks) * 1000;
      console.log(
        `subscribing to LaserStream blocks at ${endpoint} (${commitment}), target ${blocks} blocks`,
      );
      if (
        !Number.isSafeInteger(timeoutMs) ||
        timeoutMs <= 0 ||
        timeoutMs > 2147483647
      )
        throw new Error("Invalid timeout");
      await streamBlocks({
        blocks,
        endpoint,
        commitment,
        timeoutMs,
        onBlock: (b, i) => {
          sample.addBlock(b);
          console.log(
            `block ${i}/${blocks}: slot ${b.slot}, ${b.txs.length} txs`,
          );
        },
      });
      label = `Helius LaserStream gRPC blocks (${endpoint}, ${commitment})`;
    }

    const { bench } = sample.finish(label, skipped);
    if (
      mode === "offline" &&
      (bench.totals.decodeErrors ||
        bench.totals.voteTransactions ||
        bench.totals.unencodableAsV2)
    )
      throw new Error("Could not model every saved transaction");
    fs.mkdirSync(outDir, { recursive: true });
    const stamp = bench.generatedAt.replace(/[:.]/g, "-");
    const jsonPath = path.join(outDir, `benchmark-${stamp}.json`);
    const mdPath = path.join(outDir, `benchmark-${stamp}.md`);
    const json = JSON.stringify(bench, null, 2) + "\n";
    const md = toMarkdown(bench);
    const key = mode === "offline" ? undefined : process.env.HELIUS_API_KEY;
    if (key && (json.includes(key) || md.includes(key)))
      throw new Error("refusing to write output containing the API key");
    const created: string[] = [];
    let rowsPath: string | undefined;
    try {
      for (const [file, text] of [
        [jsonPath, json],
        [mdPath, md],
      ]) {
        const fd = fs.openSync(file, "wx");
        created.push(file);
        try {
          fs.writeFileSync(fd, text);
        } finally {
          fs.closeSync(fd);
        }
      }
      rowsPath = rowOutput?.publish(`rows-${stamp}.json`);
    } catch (error) {
      // Only remove files this run created. An existing export can share the timestamp.
      for (const file of created) fs.rmSync(file, { force: true });
      throw error;
    }

    const t = bench.totals;
    console.log(
      `mode=${mode} ${mode === "offline" ? "slotGroups" : "blocks"}=${t.blocks} slots=${t.slots.join(",")} non-vote=${t.nonVoteTransactions} vote=${t.voteTransactions} decodeErrors=${t.decodeErrors}`,
    );
    for (const s of ["payer", "wallets", "all"] as const) {
      const x = t.scenarios[s];
      console.log(
        `  ${s.padEnd(7)} >8192: ${x.over8192} (${x.pctOver8192}%)  >12288: ${x.over12288} (${x.pctOver12288}%)  expansion ${t.expansionRatio[s]}x`,
      );
    }
    console.log(`wrote ${jsonPath}`);
    console.log(`wrote ${mdPath}`);
    if (rowsPath) console.log(`wrote ${rowsPath}`);
  } catch (error) {
    rowOutput?.abort();
    throw error;
  }
}

main().catch((e) => {
  console.error("error:", redact(String((e as Error)?.message ?? e)));
  process.exit(1);
});
