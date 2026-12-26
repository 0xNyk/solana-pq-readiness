import { CAP_12K, CAP_8K, SCENARIOS, type Scenario, type TxRow } from "./model.ts";

export interface BlockInput {
  slot: number;
  blockTime: number | null;
  source: "rpc" | "laserstream" | "offline";
  transactions: { input: import("./model.ts").TxInput }[];
}

export interface ScenarioStats {
  measured: number;
  over8192: number;
  over12288: number;
  pctOver8192: number;
  pctOver12288: number;
  rescuedBy12k: number;
  pctRescuedBy12k: number;
  modeledBytes: number;
  maxBytes: number;
  medianBytes: number;
}

export interface BlockReport {
  slot: number;
  blockTime: number | null;
  blockTimeIso: string | null;
  source: "rpc" | "laserstream" | "offline";
  transactionsTotal: number;
  voteTransactions: number;
  nonVoteTransactions: number;
  decodeErrors: number;
  unencodableAsV2: number;
  failedTransactions: number;
  versions: Record<string, number>;
  transactionsUsingAlts: number;
  altAddressesInlined: number;
  multiSigner: number;
  originalWireBytes: number;
  scenarios: Record<Scenario, ScenarioStats>;
  /** modeled PQ bytes / original wire bytes, per scenario (block-space byte expansion). */
  expansionRatio: Record<Scenario, number>;
}

function pct(a: number, b: number): number {
  return b === 0 ? 0 : Math.round((10000 * a) / b) / 100;
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function scenarioStats(rows: TxRow[], s: Scenario): ScenarioStats {
  const sizes = rows.map((r) => r.sizes[s]).filter((x): x is number => x !== null);
  const o8 = sizes.filter((x) => x > CAP_8K).length;
  const o12 = sizes.filter((x) => x > CAP_12K).length;
  return {
    measured: sizes.length,
    over8192: o8,
    over12288: o12,
    pctOver8192: pct(o8, sizes.length),
    pctOver12288: pct(o12, sizes.length),
    rescuedBy12k: o8 - o12,
    pctRescuedBy12k: pct(o8 - o12, o8),
    modeledBytes: sizes.reduce((a, b) => a + b, 0),
    maxBytes: sizes.reduce((max, size) => Math.max(max, size), 0),
    medianBytes: median(sizes),
  };
}

export interface ProgramStats {
  transactions: number;
  scenarios: Record<"payer" | "wallets" | "all", { over8192: number; over12288: number }>;
}

export function programStats(rows: TxRow[]): Record<string, ProgramStats> {
  const out: Record<string, ProgramStats> = {};
  for (const r of rows) {
    for (const p of r.programs) {
      const e = (out[p] ??= { transactions: 0, scenarios: { payer: { over8192: 0, over12288: 0 }, wallets: { over8192: 0, over12288: 0 }, all: { over8192: 0, over12288: 0 } } });
      e.transactions++;
      for (const s of ["payer", "wallets", "all"] as const) {
        const v = r.sizes[s];
        if (v === null) continue;
        if (v > CAP_8K) e.scenarios[s].over8192++;
        if (v > CAP_12K) e.scenarios[s].over12288++;
      }
    }
  }
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1].transactions - a[1].transactions));
}

export function summarizeRows(rows: TxRow[]): Record<Scenario, ScenarioStats> {
  return Object.fromEntries(SCENARIOS.map((s) => [s, scenarioStats(rows, s)])) as Record<Scenario, ScenarioStats>;
}
