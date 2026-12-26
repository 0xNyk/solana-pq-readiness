import { officialOrigin, reportPath, source } from "./site";

// Keep this equal to the scanner commit in public/solpq.yml. tests/agents.spec.ts compares them.
export const scannerCommit = "04b2cd4ab2b44f6df05d7183b97879f240765f50";

/** Short on purpose. Agents follow every line, so each one has to earn its place. */
export function agentBlock(
  repo: string,
  listed: boolean,
  constellation = false,
) {
  const title = constellation
    ? "Constellation readiness"
    : "Post-quantum readiness";
  const focus = constellation
    ? "Run this check before committing changes to transaction submission, compute estimates, priority fees or bundle confirmation."
    : "Run this check before committing changes to transaction size limits, signature checks, address validation, compute budgets or Solana SDK versions.";
  const report =
    officialOrigin + reportPath(repo) + (constellation ? "#constellation" : "");
  return `## ${title} (SolPQ)
${listed ? "\nPublished report: " + report + "\n" : ""}
${focus} It needs Git and Python 3.11+, reads local files and uploads nothing.

\`\`\`sh
# From the root of this repository. Set up once, and again when the commit changes.
[ -d ../solpq ] || git clone ${source}.git ../solpq
git -C ../solpq fetch -q origin && git -C ../solpq checkout -q --detach ${scannerCommit}

# Stops if the scanner is modified or on another commit.
test "$(git -C ../solpq describe --always --dirty --abbrev=40 --exclude '*')" = ${scannerCommit} &&
  python3 ../solpq/solpq.py check . --repo ${repo}${constellation ? " --index constellation" : ""} --base HEAD --json
\`\`\`

- After committing, use the output of \`git merge-base <base-branch> HEAD\` for \`--base\`.
- Read \`regressions\` in the JSON. The command exits 0 even when a check lost points.
- Each finding is a lead. Read the cited file and line, and confirm the problem before you change code.
- Fix the behavior and add a test. Never rename, move or hide code to raise the score.
- ${constellation ? "Inspect the order of compute adjustments and bundle confirmations in the actual transaction path." : "Keep the 1,232-byte limit where it applies to legacy and v0 transactions."}
- Report each check before and after, the tests you ran, and findings you left alone and why.
- ${constellation ? "Source checks cannot prove delivery or ordering under multiple proposers." : "A higher score does not prove that V2 transactions work. Do not claim that it does."}
`;
}

export const firstPrompt =
  "Run the SolPQ check described in AGENTS.md. List the findings you can confirm in the code, fix the most important one with a test, then run the check and our test suite again. Show me the diff and both results before you commit.";
