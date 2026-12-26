import boundaries from "../compat/boundaries.json";
import scoreboard from "../data/scoreboard.json";
import { checks, kib12CapFor, type Repository } from "./audit";
import { reportPath, source, officialOrigin } from "./site";

export type Step = { key: string; gain: number; title: string; detail: string };

export type BoundaryCliff = {
  sdk: string;
  version: string;
  maxExactBytes: number;
  firstFailBytes: number;
  firstFailBoundary: string;
  failsAt12288: boolean;
};

const snapshotRepos = scoreboard.repos as unknown as Repository[];

function compareVersions(a: string, b: string): number {
  const [aCore, ...aRest] = a.split("-");
  const [bCore, ...bRest] = b.split("-");
  const aParts = aCore.split(".").map((n) => Number.parseInt(n, 10));
  const bParts = bCore.split(".").map((n) => Number.parseInt(n, 10));
  const len = Math.max(aParts.length, bParts.length);
  for (let i = 0; i < len; i++) {
    const av = Number.isNaN(aParts[i]) ? 0 : (aParts[i] ?? 0);
    const bv = Number.isNaN(bParts[i]) ? 0 : (bParts[i] ?? 0);
    if (av !== bv) return av - bv;
  }
  const aPre = aRest.join("-");
  const bPre = bRest.join("-");
  if (!aPre && bPre) return 1;
  if (aPre && !bPre) return -1;
  return aPre.localeCompare(bPre);
}

/** Preview builds that read every V2 fixture, picking the latest passing version per package. */
export const previews: Record<string, string> = (() => {
  const passingByPkg = new Map<string, string[]>();
  for (const { runtime_evidence: t } of snapshotRepos) {
    if (!t || t.fixtures <= 0) continue;
    for (const b of t.experimental ?? []) {
      if (b.passed !== t.fixtures) continue;
      const list = passingByPkg.get(t.package) ?? [];
      list.push(b.version);
      passingByPkg.set(t.package, list);
    }
  }
  const out: Record<string, string> = {};
  for (const [pkg, versions] of passingByPkg.entries()) {
    const latest = [...versions].sort(compareVersions).at(-1);
    if (latest) out[pkg] = latest;
  }
  return out;
})();

/** Latest experimental preview per SDK that passes up to 8,192 B and fails above it in compat/boundaries.json. */
export const previewCliffs: Record<string, BoundaryCliff> = (() => {
  const experimentalBySdk = Map.groupBy(
    boundaries.tests.filter((t) => !/^\d+\.\d+\.\d+$/.test(t.version)),
    (t) => t.sdk,
  );
  const out: Record<string, BoundaryCliff> = {};
  for (const [sdk, sdkRows] of experimentalBySdk.entries()) {
    const versions = [...new Set(sdkRows.map((r) => r.version))].sort(
      compareVersions,
    );
    const latestVersion = versions.at(-1);
    if (!latestVersion) continue;
    const rows = sdkRows.filter((r) => r.version === latestVersion);
    const atOrBelow8k = rows.filter((r) => r.bytes <= 8192);
    const above8k = rows
      .filter((r) => r.bytes > 8192)
      .sort((a, b) => a.bytes - b.bytes);
    if (
      !atOrBelow8k.length ||
      !atOrBelow8k.every((r) => r.boundary === "exact")
    )
      continue;
    const firstFail = above8k.find((r) => r.boundary !== "exact");
    if (!firstFail) continue;
    const maxExactBytes = Math.max(...atOrBelow8k.map((r) => r.bytes));
    const failsAt12288 = rows.some(
      (r) => r.bytes === 12288 && r.boundary !== "exact",
    );
    out[sdk] = {
      sdk,
      version: latestVersion,
      maxExactBytes,
      firstFailBytes: firstFail.bytes,
      firstFailBoundary: firstFail.boundary,
      failsAt12288,
    };
  }
  return out;
})();

function cliffForPackage(pkg?: string): BoundaryCliff | undefined {
  if (!pkg) return undefined;
  const canonical = pkg === "@solana/transactions" ? "@solana/kit" : pkg;
  return previewCliffs[canonical];
}

const preview = (name: string) =>
  previews[name]
    ? ` The preview ${previews[name]} reads all of them, but only a stable release counts.`
    : "";

/** These tested harness entrypoints only decode (cannot write bytes back), so no result can earn the V2 points yet. */
export const readOnly = [
  "@solana/pay",
  "@helium/spl-utils",
  "@hyperlane-xyz/sealevel-sdk",
  "@drift-labs/sdk",
  "solana_parser",
  "gem_solana",
];

/** Pure read-only transaction parsers/explorers (not wallets or transaction-building SDKs). */
export const readOnlyParsers = [
  "solana_parser",
  "Solana Explorer parsers",
] as const;

const readOnlyParserRepos = new Set([
  "solana-foundation/explorer",
  "tkhq/solana-parser",
  "debridge-finance/solana-tx-parser-public",
]);

export function isReadOnlyParser(repo: Repository): boolean {
  const pkg = repo.runtime_evidence?.package;
  if (pkg && (readOnlyParsers as readonly string[]).includes(pkg)) return true;
  if (readOnlyParserRepos.has(repo.repo.toLowerCase())) return true;
  return repo.tx_lifecycle?.role === "indexer";
}

function v2Steps(repo: Repository): Step[] {
  const source = repo.source_points ?? 0;
  // A row that reads no V2 stays at 30 or below. Reading one lifts that limit, a full pass adds 20.
  const lift = source - repo.score;
  const pass = { key: "v2", gain: 20 };
  const test = repo.runtime_evidence;
  if (test) {
    const read =
      `${test.package} ${test.version} read ${test.passed} of ${test.fixtures} test transactions.` +
      preview(test.package);
    if (!readOnly.includes(test.package))
      return [
        {
          key: "v2",
          gain: lift + 20,
          title: "Read V2 transactions in a stable release",
          detail: read,
        },
      ];
    const parserOnly = isReadOnlyParser(repo);
    return [
      {
        key: "v2-read",
        gain: lift,
        title: "Read V2 transactions in a stable release",
        detail: read,
      },
      {
        ...pass,
        title: parserOnly
          ? "Pass the full V2 round-trip test"
          : "Pass the full V2 read/write round-trip test",
        detail: parserOnly
          ? `${test.package} is a read-only transaction parser. Decoding V2 lifts the 30-point cap; earning the full 20 V2 points requires a public serialize function that writes the exact same bytes back.`
          : `The function we tested in ${test.package} only reads. As a wallet or write-capable SDK, passing the full V2 test requires a public function that writes the exact same bytes back byte-for-byte.`,
      },
    ];
  }
  const own: Step = {
    ...pass,
    title: "Pass the V2 test with your own code",
    detail: repo.untested_reason?.startsWith("We tested the library")
      ? `${repo.untested_reason} Send us the function that turns raw bytes into a transaction and we will test it.`
      : `Nothing in this project can run our V2 test yet. ${repo.untested_reason ?? ""}`.trim() +
        " If that changes, send us the code that turns raw bytes into a transaction.",
  };
  const library = repo.library_test;
  if (!library) return [own];
  const rewrite =
    library.package === "@solana/web3.js" && library.version.startsWith("1.")
      ? " Leaving 1.x also means changing the code that calls it."
      : "";
  return [
    {
      key: "v2-read",
      gain: lift,
      title: "Move to a library that reads V2",
      detail:
        `${library.package} ${library.version} reads none of the ${library.fixtures} test transactions.` +
        preview(library.package) +
        rewrite,
    },
    own,
  ];
}

function kib12Step(repo: Repository): Step {
  const cap = kib12CapFor(repo.repo);
  if (cap?.commit === repo.head_sha) {
    return {
      key: "kib12",
      gain: 10,
      title: "Raise the 8 KiB transaction cap to 12 KiB",
      detail: `${cap.why} Raise the limit to 12,288 bytes (SIMD-0791) and pass the 12 KiB wire probes.`,
    };
  }
  if (repo.no_reader) {
    return {
      key: "kib12",
      gain: 10,
      title: "Verify 12 KiB transaction support",
      detail:
        "No shipped transaction reader was found in this repository. Passing the 12,288-byte SIMD-0791 wire probes without an 8 KiB cap earns 10 points once runtime decoding is tested.",
    };
  }
  return {
    key: "kib12",
    gain: 10,
    title: "Pass 12 KiB wire size probes",
    detail:
      "Pass the signed 12,288-byte V2 wire probes (SIMD-0791) in a stable release without an 8 KiB cap.",
  };
}

function pqRuntimeStep(repo: Repository): Step {
  if (isReadOnlyParser(repo)) {
    return {
      key: "pq-runtime",
      gain: 20,
      title: "Pass verified post-quantum signature verification tests",
      detail:
        "As a read-only parser, explorer, or indexer, the final 20 points to reach 100/100 require verifying ML-DSA-44 signatures against compat/pq-vectors.json in a stable release (no wallet signing required).",
    };
  }
  return {
    key: "pq-runtime",
    gain: 20,
    title: "Pass verified post-quantum signing and verification tests",
    detail:
      "The final 20 points to reach 100/100 full quantum readiness require verified end-to-end ML-DSA-44 signing and verification runtime tests with byte-for-byte transaction round-trip in a stable release.",
  };
}

/** The scanner cannot tell which version a named limit belongs to. A person can record that. */
function reviewNote(key: string, status: string, fix: string) {
  if (key !== "wire_limit" || /^(Check the v2|Raise)/.test(fix)) return "";
  return status === "PARTIAL"
    ? " The scanner cannot confirm this alone. Send us the lines that show it and a person records the result."
    : " If the scanner still flags a limit that covers only legacy or v0, send us the lines for review.";
}

const BREAKAGE_KEYS = new Set([
  "off_curve",
  "wire_limit",
  "crypto_assumptions",
]);

/** What is left to earn, in the order that moves the score. The gains add up to the maximum. */
export function pathToMax(repo: Repository) {
  const max = repo.max_score ?? 100;
  if (repo.source_only) {
    const lift = Math.max(0, (repo.source_score ?? 0) - repo.score);
    const steps: Step[] = checks
      .map(({ key, label }) => ({ key, label, check: repo.checks[key] }))
      .filter(({ check }) => check.status !== "PASS")
      .map(({ key, label, check }) => {
        const isBreakageFail =
          BREAKAGE_KEYS.has(key) && check.status === "FAIL";
        const capLift = isBreakageFail ? lift : 0;
        const baseDetail = check.fix + reviewNote(key, check.status, check.fix);
        return {
          key,
          gain: 20 - check.points + capLift,
          title: label,
          detail:
            capLift > 0
              ? `${baseDetail} Clearing this breakage failure also lifts the 60/100 source-only cap.`
              : baseDetail,
          isBreakageFail,
        };
      })
      .sort(
        (a, b) =>
          Number(b.isBreakageFail) - Number(a.isBreakageFail) ||
          b.gain - a.gain,
      )
      .map(({ isBreakageFail: _, ...step }) => step);
    return {
      max,
      steps,
      capped: false,
      breakageCapped: lift > 0,
    };
  }
  const open = checks
    .map(({ key, label }) => ({ key, label, check: repo.checks[key] }))
    .filter(({ check }) => check.status !== "PASS")
    .map(({ key, label, check }) => ({
      key,
      gain: 10 - check.points / 2,
      title: label,
      detail: check.fix + reviewNote(key, check.status, check.fix),
    }))
    .sort((a, b) => b.gain - a.gain);
  const steps: Step[] = [];
  if (repo.no_reader) {
    steps.push(...open);
    steps.push({
      key: "v2",
      gain: 20,
      title: "Verify V2 8 KiB transaction handling",
      detail:
        "No shipped transaction reader was found in this repository. Earning the 20 V2 runtime points requires decoding or executing real Edgenet V2 fixtures in a stable release.",
    });
    steps.push(kib12Step(repo));
    steps.push(pqRuntimeStep(repo));
  } else {
    if (repo.runtime_status !== "PASSED") steps.push(...v2Steps(repo));
    steps.push(...open);
    if ((repo.kib12_points ?? 0) < 10) steps.push(kib12Step(repo));
    if ((repo.pq_runtime_points ?? 0) < 20) steps.push(pqRuntimeStep(repo));
  }
  return {
    max,
    steps,
    // While the limit applies, source fixes can stay hidden.
    capped: repo.runtime_status === "FAILED" || repo.library_test?.passed === 0,
    breakageCapped: false,
  };
}

/** A step without points of its own still lifts the limit of 30. */
export const worth = (step: Step) =>
  step.gain ? `+${step.gain}` : "needed to go above 30";

/** A prompt for the project's own coding agent. It repeats the limits from the AGENTS.md block. */
export function agentPrompt(repo: Repository) {
  const { max, steps } = pathToMax(repo);
  const lines = steps.map((step, i) => {
    const found = repo.checks[step.key]?.evidence ?? [];
    const where = found.slice(0, 3).map((e) => `${e.file}:${e.line}`);
    return (
      `${i + 1}. ${step.title} (${worth(step)}). ${step.detail}` +
      (where.length ? ` Start at ${where.join(", ")}.` : "")
    );
  });
  const v2 = steps.some((step) => step.key.startsWith("v2"));
  const needsKib12 = steps.some((step) => step.key === "kib12");
  const cliff =
    cliffForPackage(repo.runtime_evidence?.package) ??
    cliffForPackage(repo.library_test?.package);
  const cliffNote = cliff
    ? ` Note: ${cliff.sdk} ${cliff.version} passes up to ${cliff.maxExactBytes.toLocaleString("en-US")} B and fails at ${cliff.firstFailBytes.toLocaleString("en-US")} B (${cliff.firstFailBoundary}), so do not assume the experimental preview covers 12 KiB.`
    : "";
  const kib12Line = needsKib12
    ? `- For 12 KiB (SIMD-0791), distinguish the 8,192 B Edgenet limit from the 12,288 B target. Check size guards and buffers against both limits.${cliffNote}\n`
    : "";
  return `Help me get this repository ready for Solana V2 transactions and ML-DSA-44 signatures. SolPQ scores it ${repo.score}/${max} at commit ${repo.short_sha}: ${officialOrigin}${reportPath(repo.repo)}

Open points:
${lines.length ? lines.join("\n") : "None -- 100/100 reached."}

How to work:
- Each point is a lead from a scanner or a test. Read the code first and tell me which ones are real. Leave the others alone and say why.
- Fix one confirmed point at a time and add a test for it.
${
  v2
    ? `- For V2, use the entries with "format": "v2" in ${source}/blob/main/compat/wires.json. "wire" is the transaction in base64. Decode each one with our own code. If that code also writes transactions, check that it gives the same bytes back. Older formats that work today must keep working.
- If the library we need has no stable release that reads V2, tell me, skip the V2 points and continue with the others. Do not ship a preview build.
`
    : ""
}${kib12Line}- Keep the 1,232-byte limit for legacy and v0 transactions.
- Never rename, move or hide code to raise the score.
- Verify locally with a SolPQ checkout (${officialOrigin}/developers/#local-check): python3 ../solpq/solpq.py check . --repo ${repo.repo} --base HEAD
- Show me the diff and the test results before you commit.
`;
}

/** A new score needs a person only for the V2 test. The form collects what that test needs. */
export function rescoreUrl(repo?: Repository) {
  const query = new URLSearchParams({ template: "rescore.yml" });
  if (repo) {
    query.set("title", `Rescore ${repo.repo}`);
    query.set("repository", repo.repo);
  }
  return `${source}/issues/new?${query}`;
}
