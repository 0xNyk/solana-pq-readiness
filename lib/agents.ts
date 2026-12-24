import { officialOrigin, reportPath, source } from "./site";

// Keep this equal to the scanner commit in public/solpq.yml. tests/agents.spec.ts compares them.
export const scannerCommit = "2c85ab8455f004dce6f5ec76245387a24e142eb5";

/** Short on purpose. Agents follow every line, so each one has to earn its place. */
export function agentBlock(repo: string, listed: boolean) {
  return `## Post-quantum readiness (SolPQ)

SolPQ scans source code for patterns that can break with Solana V2 transactions and ML-DSA-44 signatures.${
    listed ? `\nPublished report: ${officialOrigin}${reportPath(repo)}` : ""
  }

Run it before you commit changes to transaction size limits, signature checks, address validation, compute budgets or Solana SDK versions. It needs Git and Python 3.11+, reads local files and uploads nothing.

\`\`\`sh
# From the root of this repository. Set up once, and again when the commit changes.
[ -d ../solpq ] || git clone ${source}.git ../solpq
git -C ../solpq fetch -q origin && git -C ../solpq checkout -q --detach ${scannerCommit}

# Stops if the scanner is modified or on another commit.
test "$(git -C ../solpq describe --always --dirty --abbrev=40 --exclude '*')" = ${scannerCommit} &&
  python3 ../solpq/solpq.py check . --repo ${repo} --base HEAD --json
\`\`\`

- After committing, use the output of \`git merge-base <base-branch> HEAD\` for \`--base\`.
- Read \`regressions\` in the JSON. The command exits 0 even when a check lost points.
- Each finding is a lead. Read the cited file and line, and confirm the problem before you change code.
- Fix the behavior and add a test. Never rename, move or hide code to raise the score.
- Keep the 1,232-byte limit where it applies to legacy and v0 transactions.
- Report each check before and after, the tests you ran, and findings you left alone and why.
- A higher score does not prove that V2 transactions work. Do not claim that it does.
`;
}

export const firstPrompt =
  "Run the SolPQ check described in AGENTS.md. List the findings you can confirm in the code, fix the most important one with a test, then run the check and our test suite again. Show me the diff and both results before you commit.";
