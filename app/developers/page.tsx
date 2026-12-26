import { readFileSync } from "node:fs";
import ReportPage from "../ReportPage";
import { pageMetadata, source } from "../../lib/site";
import { reportPages } from "../../lib/sections";
import clients from "../../data/constellation.json";
import snapshot from "../../data/scoreboard.json";
import Icon from "../Icon";
import CheckGuidance from "./CheckGuidance";
import TopUnblockers from "./TopUnblockers";

import { rescoreUrl } from "../../lib/path";
import Commands, {
  AgentInstructions,
  ProjectSelection,
  ProjectTools,
  Workflow,
} from "./Commands";
import styles from "./guide.module.css";

const sourceOnly = snapshot.repos.filter(
  (row) => "source_only" in row && row.source_only,
).length;
const path = "/developers/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
// Only ship revisions for public, available checkouts. The two snapshots
// may have scanned different commits of the same upstream.
function revisions(
  rows: { repo: string; head_sha: string; source_note?: string }[],
) {
  return Object.fromEntries(
    rows
      .filter((r) => !r.source_note && /^[a-f0-9]{40}$/.test(r.head_sha))
      .map((r) => [r.repo, r.head_sha]),
  );
}
const workflow = readFileSync("public/solpq.yml", "utf8");
export default function Page() {
  return (
    <ReportPage
      path={path}
      summary={{
        title: "Indexed repositories",
        section: "raise-your-score",
        groups: [
          ["Transaction projects", snapshot.repos.length - sourceOnly],
          ["Programs and tools", sourceOnly],
        ],
      }}
    >
      <div className={styles.guide}>
        <section id="raise-your-score" className={styles.start}>
          <div className={styles.steps}>
            <h2>Raise your score</h2>
            <p>
              Start with your <a href="/#repositories">repository report</a>.
              Track 1 covers transaction handling. Track 2 programs and tools
              earn all their points from source checks and can skip the V2
              reader tests.
            </p>
            <h3>1. Test V2 if your project reads transactions</h3>
            <p>
              Passing the V2 8 KiB test is worth 20 points, and passing 12 KiB
              wire probes without an 8 KiB cap adds 10 more. If your reader or
              its library reads no V2, the score also cannot go above 30, so
              other fixes may not show yet. Run the four V2 transactions in{" "}
              <a href={source + "/blob/main/compat/wires.json"}>wires.json</a>{" "}
              through your own code. If your code also writes transactions, each
              one must come back byte for byte.
            </p>
            <h3>2. Fix the source checks</h3>
            <p>
              Each of the five checks is worth 10 points on Track 1 or 20 on
              Track 2. Open your report, copy the steps for your coding agent
              and let it confirm each finding before it changes anything. A
              partial result earns half credit. Full credit on signatures
              requires post-quantum primitives without hardcoded 64-byte
              signature sizes. If a size limit is correct but still flagged,
              send us the lines and a person reviews them.
            </p>
            <h3>3. Check before you merge</h3>
            <p>
              <a href="#local-check">Run the scanner on your branch</a>, then{" "}
              <a href="#ci-check">add the CI check</a> so a later change cannot
              undo your work.
            </p>
            <h3>4. Get the new score</h3>
            <p>
              We rescan the published branch every day, and a person reviews
              each changed result before it goes live. A V2 test needs a stable
              release. <a href={rescoreUrl()}>Ask for a new score</a> when yours
              is out.
            </p>
          </div>
          <aside className={styles.launch} aria-label="Developer shortcuts">
            <h3>Developer tools</h3>
            {[
              [
                "#ci-check",
                "Generate a GitHub Actions workflow",
                "M5 5h14v14H5z M9 9l4 3-4 3",
              ],
              ["#local-check", "Check a local branch", "M5 6l6 6-6 6 M13 18h6"],
              [
                "#agent-setup",
                "Set up your coding agent",
                "M4 5h16v14H4z M8 10h1 M15 10h1 M9 15h6",
              ],
              [
                "#top-unblockers",
                "Find a high-impact fix",
                "M5 19L19 5M6 5h13v13",
              ],
              [
                "/sync/?view=3d#dependency-graph",
                "Explore the 3D blocker graph",
                "M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10",
              ],
            ].map(([href, text, icon]) => (
              <a key={href} href={href}>
                <Icon path={icon} size={19} />
                {text}
                <span aria-hidden="true">→</span>
              </a>
            ))}
          </aside>
        </section>
        <TopUnblockers />
        <ProjectSelection
          branches={Object.fromEntries(
            snapshot.repos.map((r) => [r.repo, r.default_branch]),
          )}
          clients={clients.repos.map((r) => r.repo)}
          revisions={{
            pq: revisions(snapshot.repos),
            constellation: revisions(clients.repos),
          }}
          repos={snapshot.repos.map((r) => r.repo).sort()}
        >
          <section id="local-check">
            <h2>Check a branch locally</h2>
            <p>
              Choose the upstream repository, even for a fork. Both options use
              Git and Python 3.11 or newer. The scanner reads local files
              without uploading source, building your project or asking for a
              wallet.
            </p>
            <ProjectTools>
              <Commands />
            </ProjectTools>
          </section>
          <section id="agent-setup">
            <h2>Set up your coding agent</h2>
            <ProjectTools>
              <AgentInstructions />
            </ProjectTools>
          </section>
          <section id="ci-check">
            <h2>Catch regressions in CI</h2>
            <ProjectTools>
              <Workflow template={workflow} />
            </ProjectTools>
            <h3>Read the result on GitHub</h3>
            <p>
              Open the workflow run’s <strong>Summary</strong> tab. Each index
              lists the checks that lost points first, even if the total rose.
              Open the check name for{" "}
              <a href="#check-guidance">review guidance</a>. Use the key to find
              any file and line evidence in the JSON log or SARIF file. The
              score covers source checks only.
            </p>
            <p>
              For SDK upgrades,{" "}
              <a href="/interop/#release-matrix">
                compare releases and trace downstream projects
              </a>{" "}
              before choosing a build to retest.
            </p>
            <p>
              To run the gate elsewhere, set <code>BASE_SHA</code> to the PR
              base commit and make sure the checkout contains it. The exit code
              tells you the result.
            </p>
            <dl>
              <dt>0</dt>
              <dd>
                The scan completed. With the regression flag, no check lost
                points.
              </dd>
              <dt>1</dt>
              <dd>
                At least one check lost points with{" "}
                <code>--fail-on-regression</code>. Inspect{" "}
                <code>regressions</code> and the file and line evidence, even if
                the total rose.
              </dd>
              <dt>2</dt>
              <dd>
                The command failed. Check the revision, checkout path and
                scanner diagnostics on stderr. This also happens when either
                commit has no source files the scanner reads.
              </dd>
            </dl>
            <p>
              Local comparisons use the raw source subtotal out of 100. In the
              published PQ index (always out of 100), Track 1
              transaction-handling repositories earn up to 50 points from source
              checks (10/5/0 per check), 20 for a complete V2 8 KiB pass, 10 for
              12 KiB wire support without an 8 KiB cap (requires V2 pass), and
              20 for verified end-to-end PQ signing/verification. A build or
              library that reads no V2 fixtures caps the total at 30, and
              tx-lifecycle repositories with no standalone wire reader cap at 50
              and stay out of the tested reader average. Track 2 repositories
              (on-chain programs, IDLs, and frameworks with no wire reader) are
              scored out of 100 across their five applicable source checks
              (20/10/0 each), capped at 60/100 on any breakage failure, and
              excluded from the tested reader average. A passing source check
              can also mean the scanner found nothing to flag, except for
              signatures (where passing requires PQ primitives without fixed
              64-byte sizes) and JavaScript SDKs. The{" "}
              <a href="/constellation/#scoring">Constellation index</a> uses
              only source checks. Its five signals each contribute up to 20
              points.
            </p>
            <p>
              Add <code>--lean</code> for the{" "}
              <a href={source + "#verify-the-published-scores"}>
                Lean cross-check
              </a>{" "}
              of file selection, supported extraction rules and scoring.{" "}
              <a href="/AGENTS.md">Read AGENTS.md</a> for the JSON fields and
              review checklist.
            </p>
          </section>
          <CheckGuidance />
        </ProjectSelection>
        <section id="runtime-tests">
          <h2>Test the behavior you changed</h2>
          <h3>12 KiB transaction sizes</h3>
          <p>
            Compare the <a href="/transactions/#simulator">size estimate</a>{" "}
            with the{" "}
            <a href="/transactions/#wire-boundaries">signed SDK probes</a>.
            After{" "}
            <a href={source + "#test-the-12-kib-target"}>
              installing the locked packages
            </a>
            , run <code>python3 compat/run.py --boundaries</code> locally. The
            probe checks the 8 KiB Edgenet boundary and the proposed 12 KiB size
            offline.
          </p>
          <h3>Validator and RPC</h3>
          <p>
            Compare the <a href="/transactions/#replay">mainnet replay</a> with
            the transaction shapes your client handles. Use the{" "}
            <a href={source + "#edgenet-validator-compatibility"}>
              read-only Edgenet probe
            </a>{" "}
            to check finalized RPC responses. A successful decode alone says
            nothing about program execution.
          </p>
          <h3>SDK and wallet</h3>
          <p>
            Run the{" "}
            <a href={source + "/blob/main/compat/wires.json"}>
              saved wire fixtures
            </a>{" "}
            through your own build. Check decoding and byte-for-byte
            serialization separately. Compare the{" "}
            <a href="/transactions/#sdk-tests">tested releases</a> and{" "}
            <a href="/transactions/#code-matrix">wallet adapters</a> before
            attributing a failure to a dependency.
          </p>
          <h3>Program and token account</h3>
          <p>
            Trace account derivation and owner checks. Test valid off-curve
            owners where supported and keep invalid account and authority checks
            in the suite. Review{" "}
            <a href="/transactions/#invalid-tests">boundary cases</a> alongside
            successful examples.
          </p>
          <h3>Post-quantum ML-DSA-44 signing and verification</h3>
          <p>
            Run the deterministic FIPS 204 vectors in{" "}
            <a href={source + "/blob/main/compat/pq-vectors.json"}>
              pq-vectors.json
            </a>{" "}
            through{" "}
            <code>node compat/pq/run.mjs --verifier &lt;module&gt;</code>{" "}
            (covering single-signer, 12 KiB two-signer, mixed Ed25519+ML-DSA-44,
            and three forged/tampered negative controls). Passing all positive
            and negative vectors on a stable build unlocks the final 20 points
            toward 100/100.
          </p>
          <p>
            In your PR, include the base and head commits, affected check, file
            and line, tested build, and the behavior you reproduced. Link to the{" "}
            <a href="/data.json">PQ snapshot</a> and distinguish measured
            results from source findings.
          </p>
        </section>
      </div>
    </ReportPage>
  );
}
