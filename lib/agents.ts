import { officialOrigin, reportPath, source } from "./site";

// Keep this equal to the scanner commit in public/solpq.yml. tests/agents.spec.ts compares them.
export const scannerCommit = "1d0e4e7534d8da551a8c0fcf7cd10c9dfa876119";

/** Short on purpose. Agents follow every line, so each one has to earn its place. */
export function agentBlock(repo: string, listed: boolean) {
  return `## Post-quantum readiness (SolPQ)

SolPQ scans source code for patterns that can break with Solana V2 transactions and ML-DSA-44 signatures.${
    listed ? `\nPublished report: ${officialOrigin}${reportPath(repo)}` : ""
  }

Run it before you commit changes to transaction size limits, signature checks, address validation, compute budgets or Solana SDK versions. It needs Git and Python 3.11+, reads local files and uploads nothing.

\`\`\`sh
# Once, outside this repository
git clone ${source}.git ../solpq
git -C ../solpq checkout ${scannerCommit}

# From the root of this repository
python3 ../solpq/solpq.py check . --repo ${repo} --base HEAD --json
\`\`\`

- After committing, use the pull request's base commit for \`--base\`.
- Each finding is a lead. Read the cited file and line, and confirm the problem before you change code.
- Fix the behavior and add a test. Never rename, move or hide code to raise the score.
- Keep the 1,232-byte limit where it applies to legacy and v0 transactions.
- Report each check before and after, the tests you ran, and findings you left alone and why.
- A higher score does not prove that V2 transactions work. Do not claim that it does.
`;
}

export const firstPrompt =
  "Run the SolPQ check described in AGENTS.md. List the findings you can confirm in the code, fix the most important one with a test, then run the check and our test suite again. Show me the diff and both results before you commit.";
