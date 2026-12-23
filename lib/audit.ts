export const checks = [
  { key: "off_curve", label: "Off-curve ML-DSA-44 PDA / ATA support" },
  {
    key: "wire_limit",
    label: "TxV2 8 KB wire cap (no hardcoded 1,232 B limit)",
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
export type IndexKind = "pq" | "constellation";
export function checksFor(kind: IndexKind) {
  return kind === "pq" ? checks : constellationChecks;
}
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
  source_note?: string;
  source_score?: number;
  v2_failure?: {
    package: string;
    versions: string[];
    fixtures: number;
    decoder?: string;
    tested_at: string;
  };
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
  | "v2_failure"
  | "grade"
  | "score"
> & { statuses: string[]; kind: IndexKind };
export function summarize(
  {
    repo,
    name,
    category,
    language,
    head_sha,
    source_note,
    source_score,
    v2_failure,
    grade,
    score,
    checks: results,
  }: Repository,
  kind: IndexKind = "pq",
): Summary {
  return {
    repo,
    name,
    category,
    language,
    head_sha,
    source_note,
    source_score,
    v2_failure,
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
      ? ["Source score", "Failed V2 reads (tested builds)"]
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
            r.source_score ?? r.score,
            r.v2_failure
              ? r.v2_failure.package + " " + r.v2_failure.versions.join(", ")
              : "",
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
