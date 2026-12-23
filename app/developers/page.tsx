import { readFileSync } from "node:fs";
import ReportPage from "../ReportPage";
import { pageMetadata, source } from "../../lib/site";
import { reportPages } from "../../lib/sections";
import clients from "../../data/constellation.json";
import snapshot from "../../data/scoreboard.json";
import Command from "../CopyCommand";
import { rescoreUrl } from "../../lib/path";
import Commands from "./Commands";
import styles from "./guide.module.css";

const path = "/developers/";
const { title, description } = reportPages[path];
export const metadata = pageMetadata(path, title, description);
export const viewport = { themeColor: "#09090b" };
const workflow = readFileSync("public/solpq.yml", "utf8").trimEnd();
export default function Page() {
  return (
    <ReportPage path={path}>
      <div className={styles.guide}>
        <section id="raise-your-score">
          <h2>Raise your score</h2>
          <p>
            A score of 100 means that your code passes every source check and
            reads real V2 transactions. It does not certify that a project is
            safe from quantum attacks. Each{" "}
            <a href="/#repositories">repository report</a> lists the steps that
            are left and what each one is worth.
          </p>
          <h3>1. Read V2 first</h3>
          <p>
            Passing the V2 test is worth 30 points. If your reader or its
            library reads no V2, the score also cannot go above 40, so other
            fixes may not show yet. Run the four V2 transactions in{" "}
            <a href={source + "/blob/main/compat/wires.json"}>wires.json</a>{" "}
            through your own code. If your code also writes transactions, each
            one must come back byte for byte.
          </p>
          <h3>2. Fix the source checks</h3>
          <p>
            There are five, worth 14 points each. Open your report, copy the
            steps for your coding agent and let it confirm each finding before
            it changes anything. A partial result already counts for 7. If a
            size limit is correct but still flagged, send us the lines and a
            person reviews them.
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
            Projects that read no raw transactions have nothing to test, so
            their full score is 70. No stable library release we tested reads V2
            yet, including @solana/kit and @solana/web3.js. Projects that rely
            on a library to read transactions cannot reach 100 today. Fix the
            source checks now and you are ready when one ships.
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
          <p>
            Save this as <code>.github/workflows/solpq.yml</code>. It fails a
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
            published PQ score, source contributes up to 70 points and a
            complete V2 test pass earns 30. A build or library that reads no
            fixtures caps the total at 40. A project with no transaction reader
            is scored out of 70 and left out of the average. A passing source
            check can also mean the scanner found nothing to flag. The{" "}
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
