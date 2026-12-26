import {
  CAP_12K,
  CAP_8K,
  SCENARIOS,
  type Scenario,
  type TxRow,
} from "./model.ts";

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

/** Exact scenario totals without retaining one entry per transaction. */
export class ScenarioAccumulator {
  private readonly sizes = new Map<number, number>();
  private count = 0;
  private over8 = 0;
  private over12 = 0;
  private bytes = 0;
  private original = 0;
  private max = 0;

  add(size: number | null, originalBytes: number) {
    if (size === null) return;
    this.count++;
    this.bytes += size;
    this.original += originalBytes;
    this.max = Math.max(this.max, size);
    this.sizes.set(size, (this.sizes.get(size) ?? 0) + 1);

    if (size > CAP_8K) this.over8++;
    if (size > CAP_12K) this.over12++;
  }

  stats(): ScenarioStats {
    const sizes = [...this.sizes].sort(([a], [b]) => a - b);
    const middle = Math.floor(this.count / 2);
    let seen = 0,
      lower = 0,
      medianBytes = 0;
    for (const [size, frequency] of sizes) {
      seen += frequency;
      if (seen > middle) {
        medianBytes =
          this.count % 2 === 0 && seen - frequency === middle
            ? (lower + size) / 2
            : size;
        break;
      }
      lower = size;
    }
    return {
      measured: this.count,
      over8192: this.over8,
      over12288: this.over12,
      pctOver8192: pct(this.over8, this.count),
      pctOver12288: pct(this.over12, this.count),
      rescuedBy12k: this.over8 - this.over12,
      pctRescuedBy12k: pct(this.over8 - this.over12, this.over8),
      modeledBytes: this.bytes,
      maxBytes: this.max,
      medianBytes,
    };
  }

  originalWireBytes() {
    return this.original;
  }
}

export function scenarioStats(rows: TxRow[], s: Scenario): ScenarioStats {
  const out = new ScenarioAccumulator();
  for (const row of rows) out.add(row.sizes[s], row.originalBytes);
  return out.stats();
}

export interface ProgramStats {
  transactions: number;
  scenarios: Record<
    "payer" | "wallets" | "all",
    { over8192: number; over12288: number }
  >;
}

export class ProgramAccumulator {
  private readonly programs = new Map<string, ProgramStats>();

  add(row: TxRow) {
    for (const program of row.programs) {
      const entry = this.programs.get(program) ?? {
        transactions: 0,
        scenarios: {
          payer: { over8192: 0, over12288: 0 },
          wallets: { over8192: 0, over12288: 0 },
          all: { over8192: 0, over12288: 0 },
        },
      };
      entry.transactions++;
      for (const scenario of ["payer", "wallets", "all"] as const) {
        const size = row.sizes[scenario];
        if (size !== null && size > CAP_8K)
          entry.scenarios[scenario].over8192++;
        if (size !== null && size > CAP_12K)
          entry.scenarios[scenario].over12288++;
      }
      this.programs.set(program, entry);
    }
  }

  stats(): Record<string, ProgramStats> {
    return Object.fromEntries(
      [...this.programs].sort(
        ([, a], [, b]) => b.transactions - a.transactions,
      ),
    );
  }
}

export function programStats(rows: TxRow[]): Record<string, ProgramStats> {
  const out = new ProgramAccumulator();
  for (const row of rows) out.add(row);
  return out.stats();
}

export function summarizeRows(rows: TxRow[]): Record<Scenario, ScenarioStats> {
  return Object.fromEntries(
    SCENARIOS.map((s) => [s, scenarioStats(rows, s)]),
  ) as Record<Scenario, ScenarioStats>;
}
