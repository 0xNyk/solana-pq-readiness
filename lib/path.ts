import { checks, type Repository } from "./audit";
import { reportPath, source, officialOrigin } from "./site";

export type Step = { key: string; gain: number; title: string; detail: string };

/** Preview builds that read every V2 fixture. tests/path.spec.ts compares them with the snapshot. */
export const previews: Record<string, string> = {
  "@solana/kit": "8.7.0-experimental-20261222145545",
  "@solana/web3.js": "4.0.0-experimental-20261218223435",
};
const preview = (name: string) =>
  previews[name]
    ? ` The preview ${previews[name]} reads all of them, but only a stable release counts.`
    : "";

function v2Step(repo: Repository): Pick<Step, "title" | "detail"> {
  const test = repo.runtime_evidence;
  const library = repo.library_test;
  if (test)
    return {
      title: "Read V2 transactions in a stable release",
      detail:
        `${test.package} ${test.version} read ${test.passed} of ${test.fixtures} test transactions.` +
        preview(test.package),
    };
  if (library)
    return {
      title: "Handle V2 transactions, starting with your library",
      detail:
        `${library.package} ${library.version} reads none of the ${library.fixtures} test transactions.` +
        preview(library.package) +
        " Move to a version that reads them, then show us the code in your project that handles one.",
    };
  return {
    title: "Pass the V2 test",
    detail:
      "Show us the code in your project that turns raw bytes into a transaction, so we can test it.",
  };
}

/** What is left to earn, in the order that moves the score. The gains add up to the maximum. */
export function pathToMax(repo: Repository) {
  const max = repo.max_score ?? 100;
  const source = repo.source_points ?? 0;
  const steps: Step[] = [];
  if (repo.runtime_status !== "PASSED" && !repo.no_reader)
    // Passing also lifts the limit of 40, so it releases source points that do not count yet.
    steps.push({
      key: "v2",
      gain: source + 30 - repo.score,
      ...v2Step(repo),
    });
  const open = checks
    .map(({ key, label }) => ({ key, label, check: repo.checks[key] }))
    .filter(({ check }) => check.status !== "PASS")
    .map(({ key, label, check }) => ({
      key,
      gain: 14 - (check.points * 7) / 10,
      title: label,
      detail: check.fix,
    }))
    .sort((a, b) => b.gain - a.gain);
  steps.push(...open);
  return {
    max,
    steps,
    // While the limit applies, source fixes do not show in the score.
    capped: repo.runtime_status === "FAILED" || repo.library_test?.passed === 0,
  };
}

/** A prompt for the project's own coding agent. It repeats the limits from the AGENTS.md block. */
export function agentPrompt(repo: Repository) {
  const { max, steps } = pathToMax(repo);
  const lines = steps.map((step, i) => {
    const found = repo.checks[step.key]?.evidence ?? [];
    const where = found.slice(0, 3).map((e) => `${e.file}:${e.line}`);
    return (
      `${i + 1}. ${step.title} (+${step.gain}). ${step.detail}` +
      (where.length ? ` Start at ${where.join(", ")}.` : "")
    );
  });
  const v2 = steps[0]?.key === "v2";
  return `Help me get this repository ready for Solana V2 transactions and ML-DSA-44 signatures. SolPQ scores it ${repo.score}/${max} at commit ${repo.short_sha}: ${officialOrigin}${reportPath(repo.repo)}

Open points:
${lines.join("\n")}

How to work:
- Each point is a lead from a scanner or a test. Read the code first and tell me which ones are real. Leave the others alone and say why.
- Fix one confirmed point at a time and add a test for it.
${
  v2
    ? `- For V2, use the entries with "format": "v2" in ${source}/blob/main/compat/wires.json. "wire" is the transaction in base64. Decode each one with our own code and check that writing it back gives the same bytes. The legacy and v0 entries must keep working.
- If the library we need has no stable release that reads V2, tell me and stop there. Do not ship a preview build.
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
