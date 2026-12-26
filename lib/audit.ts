import kib12Caps from "../compat/kib12-caps.json";
import untested from "../compat/untested.json";

export const checks = [
  { key: "off_curve", label: "Off-curve ML-DSA-44 PDA / ATA support" },
  {
    key: "wire_limit",
    label: "Transaction size limits (1,232 B and 4,096 B)",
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
/** Source matches we read in the code. Each covers one commit. Without a reason, the match is harmless. */
const reviewed: Record<
  string,
  { commit: string; check: string; pq?: string; size?: string }
> = {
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
  "solana-program/address-lookup-table": {
    commit: "5ce921dc33031948b8faa6df19440c9022e8b662",
    check: "wire_limit",
    size: "The program refuses instruction data above 1,232 bytes, so one call can add at most 38 addresses to a table. Other instructions are smaller.",
  },
  "jito-foundation/restaking": {
    commit: "3ca67182bc6294edf996dc13508555a80bc1fbe1",
    check: "wire_limit",
    pq: "Its cranker splits work into transactions of at most 1,232 bytes, and one ML-DSA-44 signature is larger than that.",
    size: "Its cranker splits work into transactions of at most 1,232 bytes.",
  },
  "jito-foundation/stakenet": {
    commit: "cad5228658cd5530a6039c5b3534175613ecb7a8",
    check: "wire_limit",
    pq: "Its SDK fills transactions up to 1,232 bytes, and one ML-DSA-44 signature is larger than that.",
    size: "Its SDK fills transactions up to 1,232 bytes.",
  },
  "orca-so/whirlpools": {
    commit: "044d08286c12eff1948b78f8cb692bb9e05ebdcd",
    check: "wire_limit",
    pq: "The transaction builder in its legacy SDK stops above 1,232 bytes, and one ML-DSA-44 signature is larger than that.",
    size: "The transaction builder in its legacy SDK stops above 1,232 bytes.",
  },
  "Squads-Protocol/v4": {
    commit: "8c41b259aea113d2160f2581498262e32c440dba",
    check: "wire_limit",
    pq: "Its SDK works out the space left for a memo from a 1,232-byte limit, and one ML-DSA-44 signature is larger than that.",
    size: "Its SDK works out the space left for a memo from a 1,232-byte limit.",
  },
  "mayan-finance/swap-sdk": {
    commit: "175c518afd3d03a5e0d34ca50acdcdebd2d3471d",
    check: "wire_limit",
    pq: "Its SDK rejects a swap above 1,232 bytes, and one ML-DSA-44 signature is larger than that.",
    size: "Its SDK rejects a swap above 1,232 bytes.",
  },
  "solana-program/stake-pool": {
    commit: "98889d02bcc3c59e5184fe6ec2586261f6ac109a",
    check: "off_curve",
    pq: "Its legacy JavaScript client refuses to derive a token account for an owner that is off the Ed25519 curve, as an ML-DSA-44 address can be.",
  },
};
/** Limits outside the parser we tested, read in the code at one commit. */
export const caps: Record<string, { commit: string; why: string }> = kib12Caps;
export function kib12CapFor(repo: string) {
  const lower = repo.toLowerCase();
  return Object.entries(caps).find(([key]) => key.toLowerCase() === lower)?.[1];
}
/** Only a test earns a yes. A size limit in the code can earn a no. Other source matches are possible blockers. */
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
    const cap = kib12CapFor(repo.repo);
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
      kib12:
        cap?.commit === repo.head_sha
          ? { answer: "NO", why: cap.why }
          : {
              answer: large ? (large.all ? "YES" : "NO") : "UNKNOWN",
              why: large
                ? `${build} read ${large.passed} of ${large.tested} test transactions of exactly 12,288 bytes. Edgenet itself refuses more than 8,192 bytes.`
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
  const note = reviewed[repo.repo];
  const read = note?.commit === repo.head_sha ? note : undefined;
  const rest: Support["pq"] = repo.no_reader
    ? {
        answer: "NOT_APPLICABLE",
        why: "We found no shipped code here that reads a raw transaction, and the source scan found no likely blocker for this.",
      }
    : {
        answer: "UNKNOWN",
        why: `We have no V2 test for this project. ${repo.untested_reason ?? ""}`.trim(),
      };
  const verdict = (keys: string[], reason?: string): Support["pq"] => {
    const found = keys.find(
      (k) =>
        repo.checks[k].status === "FAIL" && (read?.check !== k || !!reason),
    );
    if (!found) return rest;
    return {
      answer: "BLOCKED",
      why:
        read?.check === found && reason
          ? `We read the code. ${reason}`
          : `Source scan: ${repo.checks[found].summary}`,
    };
  };
  const size = verdict(["wire_limit"], read?.size);
  return {
    pq: verdict(["wire_limit", "crypto_assumptions", "off_curve"], read?.pq),
    kib8: size,
    kib12: size,
  };
}
/** How the site shows each grade, best first. The feed has one SOURCE grade. */
export const tiers = {
  BROAD: { label: "Broad", color: "mint" },
  MODERATE: { label: "Moderate", color: "gold" },
  SOURCE_PQ: { label: "PQ-native source", color: "mint" },
  SOURCE_STRONG: { label: "Source strong", color: "blue" },
  SOURCE_PARTIAL: { label: "Source partial", color: "indigo" },
  LIMITED: { label: "Limited", color: "orange" },
  MINIMAL: { label: "Minimal", color: "red" },
  UNOBSERVED: { label: "Unobserved", color: "idle" },
} as const;
export type Tier = keyof typeof tiers;
export function tierOf(row: {
  grade: string;
  score: number;
  source_only?: boolean;
  statuses?: string[];
  checks?: Record<string, { status: string }>;
}): Tier {
  if (row.grade !== "SOURCE") return row.grade as Tier;
  const statuses =
    row.statuses ?? Object.values(row.checks ?? {}).map((c) => c.status);
  const hasFail = statuses.includes("FAIL");
  if (row.source_only) {
    if (row.score === 100 && !hasFail) return "SOURCE_PQ";
    return row.score >= 80 && !hasFail ? "SOURCE_STRONG" : "SOURCE_PARTIAL";
  }
  return row.score >= 40 && !hasFail ? "SOURCE_STRONG" : "SOURCE_PARTIAL";
}
export function tierLabel(row: {
  grade: string;
  score: number;
  source_only?: boolean;
  statuses?: string[];
  checks?: Record<string, { status: string }>;
}): string {
  const tier = tierOf(row);
  if (row.source_only && tier === "SOURCE_STRONG") return "Source clean";
  if (row.source_only && tier === "SOURCE_PARTIAL") return "Source issues";
  return tiers[tier].label;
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
  kib12_points?: number;
  pq_runtime_points?: number;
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
    pq_runtime?: { tested: number; passed: number };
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
  source_only?: boolean;
  tx_lifecycle?: { commit: string; role: string; reason: string };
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
  no_client?: boolean;
  max_score?: number;
  grade: string;
  checks: Record<string, Check>;
};

export type RuntimeEvidence = NonNullable<Repository["runtime_evidence"]>;
export type RuntimeSummary = Pick<
  RuntimeEvidence,
  "package" | "version" | "passed" | "unreadable" | "fixtures" | "tested_at"
> & {
  digest: string;
};

/** Compact 64-bit integrity digest over the serialized runtime evidence payload. */
export function runtimeEvidenceDigest(evidence: RuntimeEvidence): string {
  const input = JSON.stringify(evidence);
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (
    (h2 >>> 0).toString(16).padStart(8, "0") +
    (h1 >>> 0).toString(16).padStart(8, "0")
  );
}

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
  | "kib12_points"
  | "pq_runtime_points"
  | "runtime_status"
  | "source_only"
  | "grade"
  | "score"
  | "max_score"
  | "no_client"
> & {
  statuses: string[];
  kind?: IndexKind;
  untested_label?: string;
  library_package?: string;
  support?: Record<keyof Support, Answer>;
  runtime_evidence?: RuntimeSummary;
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
    kib12_points,
    pq_runtime_points,
    runtime_evidence,
    source_only,
    grade,
    score,
    max_score = 100,
    no_client,
    checks: results,
  } = row;
  const summary: Summary = {
    repo,
    name,
    category,
    language,
    head_sha,
    grade,
    score,
    statuses: checksFor(kind).map(({ key }) => results[key].status),
  };
  if (kind !== "pq") summary.kind = kind;
  if (max_score !== 100) summary.max_score = max_score;
  if (source_note !== undefined) summary.source_note = source_note;
  if (source_score !== undefined) summary.source_score = source_score;
  if (source_points !== undefined) summary.source_points = source_points;
  if (runtime_points) summary.runtime_points = runtime_points;
  if (kib12_points) summary.kib12_points = kib12_points;
  if (pq_runtime_points) summary.pq_runtime_points = pq_runtime_points;
  if (source_only) summary.source_only = true;
  if (no_client !== undefined) summary.no_client = no_client;
  if (kind === "pq") {
    const state = runtimeState(row);
    summary.runtime_status = state;
    if (state === "UNTESTED" && row.untested_reason) {
      const label = (untested as Record<string, { label: string }>)[row.repo]
        ?.label;
      if (label !== undefined) summary.untested_label = label;
    }
    if (row.library_test?.package) {
      summary.library_package = row.library_test.package;
    }
    const found = support(row);
    summary.support = {
      pq: found.pq.answer,
      kib8: found.kib8.answer,
      kib12: found.kib12.answer,
    };
  }
  if (runtime_evidence) {
    summary.runtime_evidence = {
      package: runtime_evidence.package,
      version: runtime_evidence.version,
      passed: runtime_evidence.passed,
      unreadable: runtime_evidence.unreadable,
      fixtures: runtime_evidence.fixtures,
      tested_at: runtime_evidence.tested_at,
      digest: runtimeEvidenceDigest(runtime_evidence),
    };
  }
  return summary;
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
    "Maximum score",
    "Grade",
    ...(kind === "pq"
      ? [
          "Track",
          "Source subtotal /100",
          "Source points",
          "V2 8 KiB points /20",
          "12 KiB points /10",
          "PQ runtime points /20",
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
      r.max_score ?? 100,
      r.grade,
      ...(kind === "pq"
        ? [
            r.source_only
              ? "Programs & tools (source-only)"
              : "Transaction-handling",
            r.source_score,
            r.source_points,
            r.runtime_points ?? 0,
            r.kib12_points ?? 0,
            r.pq_runtime_points ?? 0,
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
