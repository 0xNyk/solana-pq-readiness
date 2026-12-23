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
  LIBRARY: "Library cannot read V2",
  NO_READER: "No transaction reader",
};
/** The feed keeps UNTESTED. The site separates projects that have nothing to test. */
export function runtimeState(repo: Repository) {
  if (repo.no_reader) return "NO_READER";
  if (repo.library_test?.passed === 0) return "LIBRARY";
  return repo.runtime_status ?? "UNTESTED";
}
export const answers = {
  YES: "Yes",
  NO: "No",
  PARTIAL: "In part",
  BLOCKED: "Possible blocker",
  UNKNOWN: "Unknown",
  NOT_APPLICABLE: "Doesn’t apply",
} as const;
export type Answer = keyof typeof answers;
export const supportColumns = [
  { key: "pq", column: "Post-quantum" },
  { key: "kib8", column: "8 KiB" },
  { key: "kib12", column: "12 KiB" },
] as const;
export type Support = Record<
  (typeof supportColumns)[number]["key"],
  { answer: Answer; why: string }
>;
/** Matches that a person read and found harmless for transactions. They cover one commit each. */
const harmless: Record<string, { commit: string; check: string }> = {
  // Lists the built-in signature programs for a test harness.
  "anza-xyz/mollusk": {
    commit: "01995b1103c3d53b8a7e675afe44457ad6570baf",
    check: "crypto_assumptions",
  },
  // Verifies a server's login challenge, not a transaction.
  "magicblock-labs/ephemeral-rollups-sdk": {
    commit: "52a650b3e51ce90a501d54aeaf3b02c1b9dd30f5",
    check: "crypto_assumptions",
  },
};
/** Only a test earns a yes. Source checks can find a possible blocker but never prove support. */
export function support(repo: Repository): Support {
  const test = repo.runtime_evidence;
  if (test) {
    const build = `${test.package} ${test.version}`;
    const at = (bytes: "8192" | "12288") => {
      const probe = test.size_probes?.exact_at_limit[bytes];
      return probe && probe.tested > 0
        ? { ...probe, all: probe.passed === probe.tested }
        : undefined;
    };
    if (!test.passed) {
      const why = `${build} read none of ${test.fixtures} V2 test transactions.`;
      const large = at("12288");
      return {
        pq: { answer: "NO", why },
        kib8: { answer: "NO", why },
        kib12: {
          answer: "NO",
          why: large
            ? `${build} passed ${large.passed} of ${large.tested} tests at 12 KiB.`
            : `${build} cannot read V2 at the smaller sizes we tested.`,
        },
      };
    }
    const full = test.outcomes.filter((o) => o.bytes === 8192);
    const read = full.length > 0 && full.every((o) => o.result === "ok");
    const large = at("12288");
    return {
      pq: {
        answer: test.passed === test.fixtures ? "YES" : "PARTIAL",
        why: `${build} read ${test.passed} of ${test.fixtures} V2 test transactions. We did not test signing or sending.`,
      },
      kib8: {
        answer: read ? "YES" : full.length ? "NO" : "UNKNOWN",
        why: read
          ? `${build} read a V2 transaction of exactly 8,192 bytes.`
          : full.length
            ? `${build} could not read a V2 transaction of 8,192 bytes.`
            : "We have not tested this size.",
      },
      kib12: {
        answer: large ? (large.all ? "YES" : "NO") : "UNKNOWN",
        why: large
          ? `${build} passed ${large.passed} of ${large.tested} tests at 12 KiB.`
          : "We have not tested this size.",
      },
    };
  }
  const library = repo.library_test;
  if (library?.passed === 0) {
    const no = {
      answer: "NO",
      why: `${library.package} ${library.version} read none of ${library.fixtures} V2 test transactions. ${library.uses}`,
    } as const;
    return { pq: no, kib8: no, kib12: no };
  }
  const read = harmless[repo.repo];
  const blocker = (keys: string[]) =>
    keys
      .filter((k) => !(read?.commit === repo.head_sha && read.check === k))
      .map((k) => repo.checks[k])
      .find((c) => c.status === "FAIL");
  const rest: Support["pq"] = repo.no_reader
    ? {
        answer: "NOT_APPLICABLE",
        why: "We found no shipped code here that reads a raw transaction, and the source scan found no likely blocker.",
      }
    : {
        answer: "UNKNOWN",
        why: `We have no V2 test for this project. ${repo.untested_reason ?? ""}`.trim(),
      };
  const verdict = (keys: string[]): Support["pq"] => {
    const found = blocker(keys);
    return found
      ? { answer: "BLOCKED", why: `Source scan: ${found.summary}` }
      : rest;
  };
  return {
    pq: verdict(["wire_limit", "crypto_assumptions", "off_curve"]),
    kib8: verdict(["wire_limit"]),
    kib12: verdict(["wire_limit"]),
  };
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
  library_test?: {
    package: string;
    version: string;
    uses: string;
    fixtures: number;
    passed: number;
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
  | "source_points"
  | "runtime_points"
  | "runtime_status"
  | "runtime_evidence"
  | "grade"
  | "score"
> & {
  statuses: string[];
  kind: IndexKind;
  untested_label?: string;
  support?: Record<keyof Support, Answer>;
};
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
  const found = kind === "pq" ? support(row) : undefined;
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
      kind === "pq" && runtimeState(row) === "UNTESTED" && row.untested_reason
        ? (untested as Record<string, { label: string }>)[row.repo]?.label
        : undefined,
    support: found && {
      pq: found.pq.answer,
      kib8: found.kib8.answer,
      kib12: found.kib12.answer,
    },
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
    ...(kind === "pq" ? supportColumns.map((c) => c.column) : []),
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
      ...(r.support
        ? supportColumns.map((c) => answers[r.support![c.key]])
        : []),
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
