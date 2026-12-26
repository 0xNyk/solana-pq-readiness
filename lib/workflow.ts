import { scannerCommit } from "./agents";

const matrixIndex = "${{ matrix.index }}";
const strategy = `    name: SolPQ (${matrixIndex})
    strategy:
      fail-fast: false
      matrix:
        index: [pq, constellation]`;

// The downloadable workflow and composite job use the same checkout pin,
// merge parent and matrix. Single-index snippets remain pasteable as steps.
export function workflowFiles(
  template: string,
  repo: string,
  index: "pq" | "constellation" | "both",
) {
  const both = index === "both";
  const checkout = template.match(
    /- uses: (actions\/checkout@[a-f0-9]{40}.*)/,
  )?.[1];
  if (!checkout) throw new Error("Missing pinned target checkout");
  let yaml = template
    .replace(
      /^          REPO: .*$/m,
      `          REPO: '${repo}'${both ? "\n          INDEX: " + matrixIndex : ""}`,
    )
    .replace(
      '--repo "$REPO"',
      `--repo "$REPO" --index ${both ? '"$INDEX"' : index}`,
    );
  if (both)
    yaml = yaml.replace("  readiness:\n", "  readiness:\n" + strategy + "\n");
  const steps = `- uses: ${checkout}
  with:
    fetch-depth: 2
    persist-credentials: false
- uses: 0xNyk/solana-pq-readiness@${scannerCommit}
  with:
    repo: '${repo}'
    index: ${both ? matrixIndex : index}
    base: HEAD^1
    fail-on-regression: "true"
    sarif-file: solpq${both ? "-" + matrixIndex : ""}.sarif`;
  const snippet = both
    ? `  solpq:
${strategy}
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    permissions:
      contents: read
    steps:
${steps.replace(/^/gm, "      ")}`
    : steps;
  return { yaml, snippet };
}
