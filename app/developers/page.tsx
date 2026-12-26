import { readFileSync } from "node:fs";
import ReportPage from "../ReportPage";
import { pageMetadata, source } from "../../lib/site";
import { reportPages } from "../../lib/sections";
import clients from "../../data/constellation.json";
import snapshot from "../../data/scoreboard.json";
import Command from "../CopyCommand";
import { scannerCommit } from "../../lib/agents";
import { rescoreUrl } from "../../lib/path";
import Commands from "./Commands";
import styles from "./guide.module.css";

const path = "/developers/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };
const workflow = readFileSync("public/solpq.yml", "utf8").trimEnd();
const actionSnippet = `- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    fetch-depth: 2
- uses: 0xNyk/solana-pq-readiness@${scannerCommit}
  with:
    base: HEAD^1
    fail-on-regression: "true"
    sarif-file: solpq.sarif`;
export default function Page() {
  return (
    <ReportPage path={path}>
      <div className={styles.guide}>
        <section id="raise-your-score">
          <h2>Raise your score</h2>
          <p>
            A score of 100 means full quantum readiness: every source check
            passes (including PQ primitives with no 64-byte assumptions), V2 8
            KiB fixtures pass, 12 KiB wire probes pass without an 8 KiB cap, and
            end-to-end post-quantum signing and verification runtime tests pass
            in a stable release. Each{" "}
            <a href="/#repositories">repository report</a> lists the steps that
            are left and what each one is worth.
          </p>
          <h3>1. Read V2 first</h3>
          <p>
            Passing the V2 8 KiB test is worth 20 points, and passing 12 KiB
            wire probes without an 8 KiB cap adds 10 more. If your reader or its
            library reads no V2, the score also cannot go above 30, so other
            fixes may not show yet. Run the four V2 transactions in{" "}
            <a href={source + "/blob/main/compat/wires.json"}>wires.json</a>{" "}
            through your own code. If your code also writes transactions, each
            one must come back byte for byte.
          </p>
          <h3>2. Fix the source checks</h3>
          <p>
            There are five, worth 10 points each (50 max). Open your report,
            copy the steps for your coding agent and let it confirm each finding
            before it changes anything. A partial result already counts for 5.
            Full credit on signatures requires post-quantum primitives without
            hardcoded 64-byte signature sizes. If a size limit is correct but
            still flagged, send us the lines and a person reviews them.
          </p>
          <h3>3. Check before you merge</h3>
          <p>
            <a href="#local-check">Run the scanner on your branch</a>, then{" "}
            <a href="#ci-check">add the CI check</a> so a later change cannot
            undo your work.
          </p>
          <h3>4. Get the new score</h3>
          <p>
            We rescan the published branch every day, and a person reviews each
            changed result before it goes live. A V2 test needs a stable
            release. <a href={rescoreUrl()}>Ask for a new score</a> when yours
            is out.
          </p>
          <p>
            SolPQ uses a Lean-verified two-track 100-point model. On Track 1
            (transaction-handling validators, wallets, SDKs, explorers,
            indexers, and tx-lifecycle repos), source checks contribute up to 50
            points and runtime/PQ checks contribute up to 50; tx-lifecycle
            projects with no standalone wire reader stay capped at 50/100 and
            are left out of the tested reader average. On Track 2 (on-chain
            programs, IDLs, and frameworks with no wire reader), the five
            applicable source checks score out of 100 (20/10/0 each, capped at
            60/100 on any breakage failure in off-curve handling, wire limits,
            or Ed25519 assumptions) and are kept out of the tested reader
            average. No stable library release we tested reads V2 yet, including
            @solana/kit and @solana/web3.js, and no Track 1 repository has
            verified end-to-end PQ signing/verification runtime tests yet (the
            final 20 points). Fix the source checks now so you are ready when
            stable V2 and PQ signing releases ship.
          </p>
        </section>
        <section id="local-check">
          <h2>Check a branch locally</h2>
          <p>
            Start beside your project with Git and Python 3.11 or newer. The CLI
            uses the Python standard library. It reads local files without
            uploading source, building your project or asking for a wallet.
          </p>
          <pre>
            <code>{`git clone ${source}.git
cd solana-pq-readiness`}</code>
          </pre>
          <Commands
            clients={clients.repos.map((r) => r.repo)}
            repos={snapshot.repos.map((r) => r.repo).sort()}
          />
        </section>
        <section id="agent-setup">
          <h2>Set up your coding agent</h2>
          <p>
            <a href="/#add-to-your-repo">Copy the AGENTS.md block</a> for your
            repository. It pins the scanner, gives the exact command and tells
            the agent to confirm each finding before changing code.
          </p>
        </section>
        <section id="ci-check">
          <h2>Catch regressions in CI</h2>
          <h3>Composite GitHub Action (recommended)</h3>
          <p>
            Add the pinned SolPQ action to any pull-request workflow without
            cloning the scanner manually. Set <code>sarif-file</code> to emit
            SARIF 2.1.0 for GitHub Code Scanning inline PR annotations, and pass{" "}
            <code>repo</code> to keep upstream rules in a fork.
          </p>
          <Command
            text={actionSnippet}
            block
            label="Composite GitHub Action snippet"
          />
          <h3>Standalone workflow file</h3>
          <p>
            Or save this as <code>.github/workflows/solpq.yml</code>. It fails a
            pull request when any check loses points. Every action and the
            scanner are pinned to a commit. You can also{" "}
            <a href="/solpq.yml">download the file</a>.
          </p>
          <Command text={workflow} block label="Workflow file" />
          <p>
            In a fork, set <code>REPO</code> to the upstream name so the scanner
            applies the same rules. To run the gate elsewhere, set{" "}
            <code>BASE_SHA</code> to the PR base commit and make sure the
            checkout contains it. The exit code tells you the result.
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
              The command failed. Check the revision, checkout path and scanner
              diagnostics on stderr. This also happens when either commit has no
              source files the scanner reads.
            </dd>
          </dl>
          <p>
            Local comparisons use the raw source subtotal out of 100. In the
            published PQ index (always out of 100), Track 1 transaction-handling
            repositories earn up to 50 points from source checks (10/5/0 per
            check), 20 for a complete V2 8 KiB pass, 10 for 12 KiB wire support
            without an 8 KiB cap (requires V2 pass), and 20 for verified
            end-to-end PQ signing/verification. A build or library that reads no
            V2 fixtures caps the total at 30, and tx-lifecycle repositories with
            no standalone wire reader cap at 50 and stay out of the tested
            reader average. Track 2 repositories (on-chain programs, IDLs, and
            frameworks with no wire reader) are scored out of 100 across their
            five applicable source checks (20/10/0 each), capped at 60/100 on
            any breakage failure, and excluded from the tested reader average. A
            passing source check can also mean the scanner found nothing to
            flag, except for signatures (where passing requires PQ primitives
            without fixed 64-byte sizes) and JavaScript SDKs. The{" "}
            <a href="/constellation/#scoring">Constellation index</a> uses only
            source checks. Its five signals each contribute up to 20 points.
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
