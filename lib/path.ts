import { checks, kib12CapFor, type Repository } from "./audit";
import { reportPath, source, officialOrigin } from "./site";

export type Step = { key: string; gain: number; title: string; detail: string };

/** Preview builds that read every V2 fixture. tests/path.spec.ts compares them with the snapshot. */
export const previews: Record<string, string> = {
  "@solana/kit": "8.7.0-experimental-20261222145545",
  "@solana/web3.js": "4.0.0-experimental-20261223183733",
};
const preview = (name: string) =>
  previews[name]
    ? ` The preview ${previews[name]} reads all of them, but only a stable release counts.`
    : "";

/** These functions decode but cannot write the bytes back, so no result can earn the V2 points. */
export const readOnly = [
  "@solana/pay",
  "@helium/spl-utils",
  "@hyperlane-xyz/sealevel-sdk",
  "@drift-labs/sdk",
  "solana_parser",
  "gem_solana",
];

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
    return [
      {
        key: "v2-read",
        gain: lift,
        title: "Read V2 transactions in a stable release",
        detail: read,
      },
      {
        ...pass,
        title: "Pass the full V2 test",
        detail:
          "The function we tested only reads. A pass needs a public function that also writes the same bytes back.",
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

function pqRuntimeStep(): Step {
  return {
    key: "pq-runtime",
    gain: 20,
    title: "Pass verified post-quantum signing and verification tests",
    detail:
      "The final 20 points to reach 100/100 full quantum readiness require verified end-to-end ML-DSA-44 signing and verification runtime tests in a stable release.",
  };
}

/** The scanner cannot tell which version a named limit belongs to. A person can record that. */
function reviewNote(key: string, status: string, fix: string) {
  if (key !== "wire_limit" || /^(Check the v2|Raise)/.test(fix)) return "";
  return status === "PARTIAL"
    ? " The scanner cannot confirm this alone. Send us the lines that show it and a person records the result."
    : " If the scanner still flags a limit that covers only legacy or v0, send us the lines for review.";
}

/** What is left to earn, in the order that moves the score. The gains add up to the maximum. */
export function pathToMax(repo: Repository) {
  const max = repo.max_score ?? 100;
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
    steps.push(pqRuntimeStep());
  } else {
    if (repo.runtime_status !== "PASSED") steps.push(...v2Steps(repo));
    steps.push(...open);
    if ((repo.kib12_points ?? 0) < 10) steps.push(kib12Step(repo));
    if ((repo.pq_runtime_points ?? 0) < 20) steps.push(pqRuntimeStep());
  }
  return {
    max,
    steps,
    // While the limit applies, source fixes can stay hidden.
    capped: repo.runtime_status === "FAILED" || repo.library_test?.passed === 0,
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
  return `Help me get this repository ready for Solana V2 transactions and ML-DSA-44 signatures. SolPQ scores it ${repo.score}/${max} at commit ${repo.short_sha}: ${officialOrigin}${reportPath(repo.repo)}

Open points:
${lines.join("\n")}

How to work:
- Each point is a lead from a scanner or a test. Read the code first and tell me which ones are real. Leave the others alone and say why.
- Fix one confirmed point at a time and add a test for it.
${
  v2
    ? `- For V2, use the entries with "format": "v2" in ${source}/blob/main/compat/wires.json. "wire" is the transaction in base64. Decode each one with our own code. If that code also writes transactions, check that it gives the same bytes back. Older formats that work today must keep working.
- If the library we need has no stable release that reads V2, tell me, skip the V2 points and continue with the others. Do not ship a preview build.
`
    : ""
}- Keep the 1,232-byte limit for legacy and v0 transactions.
- Never rename, move or hide code to raise the score.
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
