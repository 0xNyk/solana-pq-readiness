export const checks = [
  { key: "off_curve", label: "Off-curve ML-DSA-44 PDA / ATA support" },
  {
    key: "wire_limit",
    label: "TxV2 8 KB wire cap (no hardcoded 1,232 B limit)",
  },
  { key: "crypto_assumptions", label: "Post-quantum signature abstraction" },
  { key: "txv2_config", label: "TxV2 header priority fee and CU config" },
  { key: "sdk_readiness", label: "Web3.js v4 / @solana/kit compatibility" },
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
  score: number;
  grade: string;
  checks: Record<string, Check>;
};

export type ReviewActivity = {
  reviewed: boolean;
  last_response_at: string | null;
  days_since_response: number | null;
  first_response_at?: string | null;
};

export type PullRequestImpact = {
  base_sha: string;
  result_sha: string;
  before: number;
  after: number;
};

export type PullRequest = {
  repo: string;
  number: number;
  title: string;
  author: string;
  status: string;
  scope: string;
  updated_at: string;
  created_at: string;
  closed_at?: string | null;
  merged_at?: string | null;
  base_branch?: string | null;
  base_sha?: string | null;
  head_sha?: string | null;
  merge_sha?: string | null;
  impact?: PullRequestImpact | null;
  impact_reason?: string | null;
  maintainers: ReviewActivity;
  all_respondents: ReviewActivity;
  days_open: number;
  url: string;
};

// The public JSON retains full comparison provenance. The interactive feed
// only needs a commit ID to count duplicate merges once.
export function summarizePr({
  updated_at,
  base_branch,
  base_sha,
  head_sha,
  merge_sha,
  impact,
  ...pr
}: PullRequest) {
  return {
    ...pr,
    impact: impact && {
      before: impact.before,
      after: impact.after,
      result_sha: pr.status === "MERGED" ? impact.result_sha : undefined,
    },
  };
}

export type PrSummary = ReturnType<typeof summarizePr>;

export type Summary = Pick<
  Repository,
  | "repo"
  | "name"
  | "category"
  | "language"
  | "head_sha"
  | "source_note"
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
