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
  score: number;
  grade: string;
  checks: Record<(typeof checks)[number]["key"], Check>;
};

export type PullRequest = {
  repo: string;
  number: number;
  title: string;
  author: string;
  status: string;
  scope: string;
  updated_at: string;
  url: string;
};

export type Summary = Pick<
  Repository,
  "repo" | "name" | "category" | "language" | "head_sha" | "grade" | "score"
> & { statuses: string[] };
export function summarize({
  repo,
  name,
  category,
  language,
  head_sha,
  grade,
  score,
  checks: results,
}: Repository): Summary {
  return {
    repo,
    name,
    category,
    language,
    head_sha,
    grade,
    score,
    statuses: checks.map(({ key }) => results[key].status),
  };
}

export function csv(rows: Summary[]) {
  const header = [
    "Protocol",
    "Repository",
    "Category",
    "Commit SHA",
    ...checks.map((c) => c.label),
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
