import {
  measureTx,
  SCENARIOS,
  SCENARIO_TEXT,
  ML_DSA_44_SLOT,
  ED25519_SLOT,
  type Scenario,
  type TxRow,
} from "./model.ts";
import {
  ScenarioAccumulator,
  ProgramAccumulator,
  summarizeRows,
  type BlockReport,
  type ProgramStats,
  type ScenarioStats,
} from "./aggregate.ts";
import type { SampledBlock } from "./rpc.ts";

export interface OverflowExample {
  slot: number;
  signature: string;
  version: string;
  signers: number;
  messageBytes: number | null;
  sizes: Record<Scenario, number | null>;
  programs: string[];
}

export type OutputRow = TxRow & {
  seq: number;
  slot: number;
  inspectorUrl: string;
};

export interface Benchmark {
  schema: "helius-laserstream-pq/benchmark@1";
  generatedAt: string;
  mode: "rpc-sample" | "laserstream" | "offline";
  dataSource: string;
  attribution: string;
  model: Record<string, unknown>;
  caveats: string[];
  totals: {
    blocks: number;
    slots: number[];
    transactionsTotal: number;
    voteTransactions: number;
    nonVoteTransactions: number;
    decodeErrors: number;
    unencodableAsV2: number;
    originalWireBytes: number;
    scenarios: Record<Scenario, ScenarioStats>;
    expansionRatio: Record<Scenario, number>;
  };
  blocks: BlockReport[];
  programs: Record<string, ProgramStats>;
  largestOverflows: OverflowExample[];
  skippedSlots?: number[];
}

function ratio(a: number, b: number): number {
  return b === 0 ? 0 : Math.round((1000 * a) / b) / 1000;
}

export function createBenchmark(
  mode: Benchmark["mode"],
  options: { rows?: boolean; onRow?: (row: OutputRow) => void } = {},
) {
  const blockReports: BlockReport[] = [];
  const outputRows: OutputRow[] = [];
  let outputRowCount = 0;
  const examples: OverflowExample[] = [];
  const scenarios = Object.fromEntries(
    SCENARIOS.map((s) => [s, new ScenarioAccumulator()]),
  ) as Record<Scenario, ScenarioAccumulator>;
  const programs = new ProgramAccumulator();
  let txTotal = 0,
    votes = 0,
    decodeErrors = 0,
    originalWireBytes = 0;

  function addBlock(b: SampledBlock) {
    const rows: TxRow[] = [];
    let errs = 0;
    b.txs.forEach((input, i) => {
      try {
        const row = measureTx(i, input);
        if (row) rows.push(row);
      } catch {
        errs++;
      }
    });
    const v = b.txs.length - rows.length - errs;
    txTotal += b.txs.length;
    votes += v;
    decodeErrors += errs;
    const scen = summarizeRows(rows);
    // A row with no encodable V2 message has no size in any scenario.
    const modeledOriginal = rows.reduce(
      (sum, r) => sum + (r.messageBytes === null ? 0 : r.originalBytes),
      0,
    );
    const original = rows.reduce((total, row) => total + row.originalBytes, 0);
    const versions: Record<string, number> = {};
    for (const r of rows)
      versions[String(r.version)] = (versions[String(r.version)] ?? 0) + 1;
    blockReports.push({
      slot: b.slot,
      blockTime: b.blockTime,
      blockTimeIso: b.blockTime
        ? new Date(b.blockTime * 1000).toISOString()
        : null,
      source: b.source,
      transactionsTotal: b.txs.length,
      voteTransactions: v,
      nonVoteTransactions: rows.length,
      decodeErrors: errs,
      unencodableAsV2: rows.filter((r) => r.messageBytes === null).length,
      failedTransactions: rows.filter((r) => !r.succeeded).length,
      versions,
      transactionsUsingAlts: rows.filter((r) => r.altAddressesInlined > 0)
        .length,
      altAddressesInlined: rows.reduce((a, r) => a + r.altAddressesInlined, 0),
      multiSigner: rows.filter((r) => r.signers > 1).length,
      originalWireBytes: original,
      scenarios: scen,
      expansionRatio: Object.fromEntries(
        SCENARIOS.map((s) => [s, ratio(scen[s].modeledBytes, modeledOriginal)]),
      ) as Record<Scenario, number>,
    });
    for (const r of rows) {
      originalWireBytes += r.originalBytes;
      for (const s of SCENARIOS) scenarios[s].add(r.sizes[s], r.originalBytes);
      programs.add(r);
      if (options.rows || options.onRow) {
        const outputRow: OutputRow = {
          ...r,
          seq: outputRowCount++,
          slot: b.slot,
          inspectorUrl:
            "https://solpq.xyz/transactions/?sig=" + r.signature + "#inspector",
        };
        if (options.rows) outputRows.push(outputRow);
        options.onRow?.(outputRow);
      }
      if ((r.sizes.all ?? 0) > (examples[9]?.sizes.all ?? 8192)) {
        const example = {
          slot: b.slot,
          signature: r.signature,
          version: String(r.version),
          signers: r.signers,
          messageBytes: r.messageBytes,
          sizes: r.sizes,
          programs: r.programs,
        };
        examples.push(example);
        examples.sort((a, b) => (b.sizes.all ?? 0) - (a.sizes.all ?? 0));
        examples.splice(10);
      }
    }
  }
  function finish(endpointLabel: string, skipped?: number[]) {
    const scen = Object.fromEntries(
      SCENARIOS.map((s) => [s, scenarios[s].stats()]),
    ) as Record<Scenario, ScenarioStats>;
    const bench: Benchmark = {
      schema: "helius-laserstream-pq/benchmark@1",
      generatedAt: new Date().toISOString(),
      mode,
      dataSource: endpointLabel,
      attribution:
        mode === "offline"
          ? "SolPQ saved replay examples. Grouped by source slot."
          : "Mainnet block data streamed via Helius (LaserStream gRPC / Helius RPC). Benchmark by solpq.xyz.",
      model: {
        basis:
          "0xNyk/solana-pq-readiness replay/blocks.py rebuild_message (same math as the Dec 25, 2026 8 KiB vs 12 KiB check)",
        txV2Message:
          "legacy/v0/v1 rebuilt as a TxV2 message; lookup-table addresses inlined (TxV2 has no ALTs); ComputeBudget instructions 1-4 moved into the config header",
        mlDsa44SignerSlotBytes: ML_DSA_44_SLOT,
        mlDsa44Breakdown:
          "1 B scheme tag + 1 B bump + 1,312 B pubkey + 2,420 B signature",
        ed25519SignerSlotBytes: ED25519_SLOT,
        caps: { cap8192: 8192, cap12288: 12288 },
        scenarios: SCENARIO_TEXT,
        voteTransactions: "excluded, as in the study",
      },
      caveats:
        mode === "offline"
          ? [
              "These selected examples cover part of each slot. Their overflow rates cannot estimate mainnet traffic.",
              "Modeled wire sizes use the TxV2 format. No ML-DSA-44 transaction was submitted or simulated.",
            ]
          : [
              "Modeled wire sizes, not live PQ execution. No ML-DSA-44 transaction ran on mainnet for this sample; each mainnet transaction is rebuilt as it would be encoded under TxV2 with ML-DSA-44 signers.",
              "Live part: the sampled blocks, their transactions, signatures, ALT resolutions and balances are real mainnet data from Helius.",
              "Small samples (a few blocks) are a pipeline check, not a statistically representative mainnet rate. Compare against the 240-block study before quoting percentages.",
            ],
      totals: {
        blocks: blockReports.length,
        slots: blockReports.map((b) => b.slot),
        transactionsTotal: txTotal,
        voteTransactions: votes,
        nonVoteTransactions: txTotal - votes - decodeErrors,
        decodeErrors,
        unencodableAsV2: txTotal - votes - decodeErrors - scen.payer.measured,
        originalWireBytes,
        scenarios: scen,
        expansionRatio: Object.fromEntries(
          SCENARIOS.map((s) => [
            s,
            ratio(scen[s].modeledBytes, scenarios[s].originalWireBytes()),
          ]),
        ) as Record<Scenario, number>,
      },
      blocks: blockReports,
      programs: programs.stats(),
      largestOverflows: examples,
      ...(skipped && skipped.length ? { skippedSlots: skipped } : {}),
    };
    return { bench, rows: outputRows };
  }
  return { addBlock, finish };
}

const f = (n: number) => n.toLocaleString("en-US");

export function toMarkdown(b: Benchmark): string {
  const L: string[] = [];
  const offline = b.mode === "offline";
  L.push(
    offline
      ? "# Offline TxV2 replay with ML-DSA-44"
      : "# Solana mainnet PQ congestion benchmark (TxV2 + ML-DSA-44)",
    "",
  );
  L.push(
    `Generated ${b.generatedAt} · mode \`${b.mode}\` · source: ${b.dataSource}`,
    "",
  );
  L.push(`> ${b.attribution}`, "");
  L.push(offline ? "## Scope" : "## What is live and what is modeled", "");
  for (const c of b.caveats) L.push(`- ${c}`);
  L.push("");
  L.push("## Sample", "");
  L.push(
    `| ${offline ? "slot groups" : "blocks"} | slots | txs total | vote (excluded) | non-vote measured | decode errors |`,
    "|---|---|---|---|---|---|",
  );
  const t = b.totals;
  L.push(
    `| ${t.blocks} | ${t.slots.join(", ")} | ${f(t.transactionsTotal)} | ${f(t.voteTransactions)} | ${f(t.nonVoteTransactions)} | ${t.decodeErrors} |`,
    "",
  );
  L.push("## Modeled overflow by signer scenario", "");
  L.push(
    "| scenario | meaning | > 8,192 B | > 12,288 B | rescued by 12 KiB | median B | max B | byte expansion vs today |",
  );
  L.push("|---|---|---|---|---|---|---|---|");
  for (const s of SCENARIOS) {
    const x = t.scenarios[s];
    L.push(
      `| ${s} | ${SCENARIO_TEXT[s]} | ${f(x.over8192)} (${x.pctOver8192}%) | ${f(x.over12288)} (${x.pctOver12288}%) | ${f(x.rescuedBy12k)} (${x.pctRescuedBy12k}%) | ${f(x.medianBytes)} | ${f(x.maxBytes)} | ${t.expansionRatio[s]}x |`,
    );
  }
  L.push("");
  L.push(offline ? "## Saved examples by slot" : "## Per block", "");
  L.push(
    "| slot | non-vote txs | ALT txs | original bytes | payer >8K / >12K | wallets >8K / >12K | all >8K / >12K | expansion (wallets) | expansion (all) |",
  );
  L.push("|---|---|---|---|---|---|---|---|---|");
  for (const r of b.blocks) {
    const s = r.scenarios;
    L.push(
      `| ${r.slot} | ${f(r.nonVoteTransactions)} | ${f(r.transactionsUsingAlts)} | ${f(r.originalWireBytes)} | ${s.payer.over8192} / ${s.payer.over12288} | ${s.wallets.over8192} / ${s.wallets.over12288} | ${s.all.over8192} / ${s.all.over12288} | ${r.expansionRatio.wallets}x | ${r.expansionRatio.all}x |`,
    );
  }
  L.push("");
  L.push("## Per program (account-key match, same groups as the study)", "");
  L.push(
    "| program | txs | payer >8K / >12K | wallets >8K / >12K | all >8K / >12K |",
    "|---|---|---|---|---|",
  );
  for (const [p, x] of Object.entries(b.programs)) {
    const s = x.scenarios;
    L.push(
      `| ${p} | ${f(x.transactions)} | ${s.payer.over8192} / ${s.payer.over12288} | ${s.wallets.over8192} / ${s.wallets.over12288} | ${s.all.over8192} / ${s.all.over12288} |`,
    );
  }
  L.push("");
  if (b.largestOverflows.length) {
    L.push("## Largest modeled overflows (> 8,192 B in wallets or all)", "");
    L.push(
      "| slot | signature | version | signers | msg B | payer B | wallets B | all B | programs |",
      "|---|---|---|---|---|---|---|---|---|",
    );
    for (const e of b.largestOverflows) {
      L.push(
        `| ${e.slot} | [${e.signature.slice(0, 12)}…](https://solscan.io/tx/${e.signature}) · [inspect](https://solpq.xyz/transactions/?sig=${e.signature}#inspector) | ${e.version} | ${e.signers} | ${e.messageBytes} | ${e.sizes.payer} | ${e.sizes.wallets} | ${e.sizes.all} | ${e.programs.join(", ")} |`,
      );
    }
    L.push("");
  }
  L.push("## Byte model", "");
  L.push(
    `- ML-DSA-44 signer slot: ${ML_DSA_44_SLOT.toLocaleString("en-US")} B (1 B tag + 1 B bump + 1,312 B pubkey + 2,420 B signature)`,
  );
  L.push(`- Ed25519 signer slot: ${ED25519_SLOT} B`);
  L.push(
    "- modeled size = TxV2 message bytes (ALT addresses inlined) + pq × 3,734 + (signers − pq) × 65",
  );
  L.push("- caps: 8,192 B and 12,288 B", "");
  L.push(
    "---",
    "",
    offline
      ? "Source: SolPQ replay fixtures."
      : "Data: Helius. Analysis: solpq.xyz.",
  );
  return L.join("\n") + "\n";
}
