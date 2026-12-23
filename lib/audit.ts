import untested from "../compat/untested.json";

export const checks = [
  { key: "off_curve", label: "Off-curve ML-DSA-44 PDA / ATA support" },
  {
    key: "wire_limit",
    label: "Legacy wire cap review (1,232 B)",
  },
  { key: "crypto_assumptions", label: "Post-quantum signature abstraction" },
  { key: "txv2_config", label: "TxV2 header priority fee and CU config" },
  { key: "sdk_readiness", label: "Web3.js v2+ / @solana/kit usage" },
] as const;
export const constellationChecks = [
  { key: "fee_efficiency", label: "Fee efficiency", column: "Fees & limits" },
  {
    key: "dynamic_compute",
    label: "Dynamic compute budgets",
    column: "Dynamic CU",
  },
  {
    key: "expiry_retry",
    label: "Expiry and retry handling",
    column: "Expiry & retry",
  },
  { key: "routing", label: "Multi-proposer routing", column: "Routing" },
  {
    key: "bundle_ordering",
    label: "Bundle ordering and execution checks",
    column: "Bundles",
  },
] as const;
export const runtimeLabels: Record<string, string> = {
  PASSED: "V2 tests passed",
  FAILED: "V2 read failed",
  PARTIAL: "V2 tests partial",
  UNTESTED: "V2 not tested",
  NO_READER: "No transaction reader",
};
/** The feed keeps UNTESTED. The site separates projects that have nothing to test. */
export function runtimeState(repo: Repository) {
  return repo.no_reader ? "NO_READER" : (repo.runtime_status ?? "UNTESTED");
}
export type IndexKind = "pq" | "constellation";
export function checksFor(kind: IndexKind) {
  return kind === "pq" ? checks : constellationChecks;
}
export type SizeProbes = {
  tested_at: string;
  exact_at_limit: Record<string, { passed: number; tested: number }>;
};
type Check = {
  status: string;
  points: number;
  summary: string;
  fix: string;
  evidence: Array<{ file: string; line: number; url: string; snippet: string }>;
};

export type Repository = {
  name: string;
  repo: string;
  url: string;
  language: string;
  category: string;
  stars: number;
  files_scanned: number;
  head_sha: string;
  short_sha: string;
  default_branch?: string;
  source_note?: string;
  source_score?: number;
  source_points?: number;
  runtime_points?: number;
  runtime_status?: string;
  runtime_evidence?: {
    version: string;
    passed: number;
    unreadable: number;
    package: string;
    versions: string[];
    fixtures: number;
    outcomes: { transaction: string; bytes: number; result: string }[];
    size_probes?: SizeProbes;
    experimental?: {
      version: string;
      passed: number;
      size_probes?: SizeProbes;
    }[];
    decoder?: string;
    entry?: string;
    source_built?: boolean;
    tested_at: string;
  };
  no_reader?: { commit: string };
  untested_reason?: string;
  source_check?: { files: number; manifests: number; sha256: string };
  review_note?: string;
  scanned_paths?: string[];
  score: number;
  grade: string;
  checks: Record<string, Check>;
};

export type Summary = Pick<
  Repository,
  | "repo"
  | "name"
  | "category"
  | "language"
  | "head_sha"
  | "source_note"
  | "source_score"
  | "source_points"
  | "runtime_points"
  | "runtime_status"
  | "runtime_evidence"
  | "grade"
  | "score"
> & { statuses: string[]; kind: IndexKind; untested_label?: string };
export function summarize(row: Repository, kind: IndexKind = "pq"): Summary {
  const {
    repo,
    name,
    category,
    language,
    head_sha,
    source_note,
    source_score,
    source_points,
    runtime_points,
    runtime_evidence,
    grade,
    score,
    checks: results,
  } = row;
  return {
    repo,
    name,
    category,
    language,
    head_sha,
    source_note,
    source_score,
    source_points,
    runtime_points,
    runtime_status: kind === "pq" ? runtimeState(row) : undefined,
    untested_label:
      kind === "pq" && row.untested_reason
        ? (untested as Record<string, { label: string }>)[row.repo]?.label
        : undefined,
    runtime_evidence,
    grade,
    score,
    kind,
    statuses: checksFor(kind).map(({ key }) => results[key].status),
  };
}

export function csv(rows: Summary[], kind: IndexKind) {
  const header = [
    "Protocol",
    "Repository",
    "Category",
    "Commit SHA",
    ...checksFor(kind).map((c) => c.label),
    "Score",
    "Grade",
    ...(kind === "pq"
      ? [
          "Source subtotal /100",
          "Source points /70",
          "Runtime points /30",
          "V2 status",
          "Tested parser",
          "Version",
          "Fixtures passed",
          "Fixtures tested",
          "Tested at",
        ]
      : []),
  ];
  return [
    header,
    ...rows.map((r) => [
      r.name,
      r.repo,
      r.category,
      r.head_sha,
      ...r.statuses,
      r.score,
      r.grade,
      ...(kind === "pq"
        ? [
            r.source_score,
            r.source_points,
            r.runtime_points,
            r.runtime_status,
            r.runtime_evidence?.package ?? "",
            r.runtime_evidence?.version ?? "",
            r.runtime_evidence?.passed ?? "",
            r.runtime_evidence?.fixtures ?? "",
            r.runtime_evidence?.tested_at ?? "",
          ]
        : []),
    ]),
  ]
    .map((row) =>
      row
        .map(
          (field) =>
            '"' +
            String(field)
              .replace(/^[\s]*[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
