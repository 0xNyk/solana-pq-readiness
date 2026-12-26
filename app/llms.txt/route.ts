import { scannerCommit } from "../../lib/agents";
import { officialOrigin, source } from "../../lib/site";

export const dynamic = "force-static";

const text = `# SolPQ

SolPQ publishes evidence about post-quantum transaction compatibility across the Solana ecosystem. Scores are leads for review. They do not establish validator acceptance, application behavior, or production readiness by themselves.

## Start here

- Index and repository reports: ${officialOrigin}/
- Developer guide and CI workflow generator: ${officialOrigin}/developers/
- Agent instructions for a reviewed checkout: ${officialOrigin}/AGENTS.md
- Machine-readable index: ${officialOrigin}/data.json
- Interoperability evidence: ${officialOrigin}/interop.json
- Infrastructure, protocol and dependency evidence: ${officialOrigin}/sync.json
- Recorded payment receipt: ${officialOrigin}/payment.json
- Source repository: ${source}

## Reviewed outcomes

Use /pulse/?category=interop and /pulse.json for published runs. In /interop.json, reviewedRetests contains per-wire SDK outcomes and current lockfile matches. readerProbe covers a pinned Allbridge method with simulated HTTP replies. Neither establishes full application behavior or network acceptance.

## Prioritize an SDK retest

Read retestQueue in /interop.json. Each entry groups an exact Kit or web3.js lockfile version by project count. Open projects[].href for the application plan. Confirm the active import for multi-version locks. The command installs and runs SDKs, including npm latest and pinned references. Use an isolated checkout without credentials. A project can appear under multiple versions.

## Follow a blocker

In /interop.json, dependencies[].retest includes the next check, an application review prompt and links to the exact graph selection, local commands and CI. A library result leaves the application untested. downstream[].readers[] includes the operation, release, fixture outcomes, result link and probe command. Run the command from a reviewed SolPQ checkout without credentials. Exit 0 means the saved outcomes matched, including known failures. Exit 1 means a change and exit 2 means incomplete evidence or invalid arguments.

## Local review

Use the upstream owner/repository name, even in a fork. The command scans local files and uploads nothing.

\`\`\`sh
uvx --from git+${source}@${scannerCommit} solpq check . --repo owner/repo --base HEAD --json
\`\`\`

For pull requests, use the actual base commit and add \`--fail-on-regression\`. In GitHub Actions, add \`--github-summary\` to append per-check score changes to the job summary. Read the cited file and line before changing code. A missing match or a higher score does not prove runtime support. The developer guide contains CI, runtime and interoperability workflows: ${officialOrigin}/developers/

## Evidence boundaries

Interop replays saved public fixtures. Downstream and release probes identify exact reader and dependency behavior. Validator deployment records describe observed builds and feature observations. Keep those claims separate from a fresh validator execution or application test.
`;

export function GET() {
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
