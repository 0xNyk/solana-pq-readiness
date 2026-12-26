"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { agentBlock, firstPrompt, scannerCommit } from "../../lib/agents";
import { reportPath, source } from "../../lib/site";
import styles from "./guide.module.css";

import Command from "../CopyCommand";

type Projects = {
  branches: Record<string, string>;
  repos: string[];
  clients: string[];
};
const Selection = createContext<
  | (Projects & {
      repo: string;
      con: boolean;
      selectProject: (repo: string, con: boolean) => void;
    })
  | null
>(null);

function useSelection() {
  const value = useContext(Selection);
  if (!value) throw new Error("Missing project selection");
  return value;
}

export function ProjectSelection({
  children,
  branches,
  repos,
  clients,
}: Projects & { children: ReactNode }) {
  const [con, setCon] = useState(false);
  const [repo, setRepo] = useState("anza-xyz/agave");
  useEffect(() => {
    function restoreSelection() {
      const params = new URLSearchParams(location.search);
      const requested = params.get("repo")?.toLowerCase();
      const selected =
        repos.find((r) => r.toLowerCase() === requested) ?? "anza-xyz/agave";
      setRepo(selected);
      setCon(
        params.get("index") === "constellation" && clients.includes(selected),
      );
    }
    restoreSelection();
    window.addEventListener("popstate", restoreSelection);
    return () => window.removeEventListener("popstate", restoreSelection);
  }, [repos, clients]);
  function selectProject(nextRepo: string, constellation: boolean) {
    const nextCon = constellation && clients.includes(nextRepo);
    setRepo(nextRepo);
    setCon(nextCon);
    const url = new URL(location.href);
    url.searchParams.set("repo", nextRepo);
    if (nextCon) url.searchParams.set("index", "constellation");
    else url.searchParams.delete("index");
    history.replaceState(history.state, "", url);
  }

  return (
    <Selection.Provider
      value={{ branches, repos, clients, repo, con, selectProject }}
    >
      {children}
    </Selection.Provider>
  );
}

function Picker({ children }: { children: ReactNode }) {
  const { repos, clients, repo, con, selectProject } = useSelection();
  return (
    <div className={styles.picker}>
      <label>
        Repository
        <select
          value={repo}
          onChange={(event) => selectProject(event.target.value, con)}
        >
          {repos.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      {clients.includes(repo) && (
        <label>
          Index
          <select
            value={con ? "constellation" : "pq"}
            onChange={(e) =>
              selectProject(repo, e.target.value === "constellation")
            }
          >
            <option value="pq">Post-quantum</option>
            <option value="constellation">Constellation</option>
          </select>
        </label>
      )}
      {children}
    </div>
  );
}

export default function Commands() {
  const { repo, con, branches } = useSelection();
  const flag = con ? " --index constellation" : "";
  const uvx = `uvx --from git+${source}@${scannerCommit} solpq check . --repo ${repo}${flag}`;
  const baseRef = "origin/" + branches[repo];
  const quotedRef = "'" + baseRef.replaceAll("'", "'\\''") + "'";
  const folder = repo.split("/")[1];
  const command =
    "python3 solpq.py check ../" + folder + " --repo " + repo + flag;
  return (
    <>
      <Picker>
        <a href={reportPath(repo) + (con ? "#constellation" : "")}>
          Open report ↗
        </a>
        <a href="#agent-setup">Agent setup ↓</a>
        <a href="#ci-check">Generate workflow ↓</a>
      </Picker>
      <div key={repo + flag}>
        <h3>Run from your project root with uvx</h3>
        <p>
          uvx downloads the pinned scanner on first use. Compare uncommitted
          changes with HEAD.
        </p>
        <Command text={uvx + " --base HEAD"} />
        <h3>Include commits on your branch</h3>
        <p>
          Use a current local copy of <code>{baseRef}</code>, or substitute your
          actual PR base ref. Run <code>git fetch origin</code> to refresh your
          remote branches. A shallow checkout may need more history to find the
          merge base. The check exits with 1 if any check loses points.
        </p>
        <Command
          label="Branch regression check"
          text={`BASE_SHA=$(git merge-base ${quotedRef} HEAD) && ${uvx} --base "$BASE_SHA" --fail-on-regression`}
        />
        <h3>Or use Python from a scanner checkout</h3>
        <p>Start in the directory containing your project.</p>
        <Command
          label="Set up the pinned scanner"
          text={`git clone ${source}.git && cd solana-pq-readiness && git checkout --detach ${scannerCommit}`}
        />
        <h3>Read the bundled snapshot</h3>
        <Command text={"python3 solpq.py report " + repo + flag} />
        <h3>Compare your working tree with HEAD</h3>
        <Command text={command + " --base HEAD"} />
        <p>
          Replace <code>../{folder}</code> with the root of your checkout. Keep
          the upstream name when working on a fork.{" "}
          {con
            ? "The Constellation scanner looks for client behavior in eligible source files."
            : "The PQ scanner uses it to select paths and validator rules."}
        </p>
        <h3>Check a pull request in CI</h3>
        <Command
          text={command + ' --base "$BASE_SHA" --fail-on-regression --json'}
        />
        <h3>Emit SARIF 2.1.0 for GitHub Code Scanning</h3>
        <Command
          text={
            command +
            ' --base "$BASE_SHA" --fail-on-regression --sarif > solpq.sarif'
          }
        />
      </div>
    </>
  );
}

export function AgentInstructions() {
  const { repo, con } = useSelection();
  return (
    <div key={repo + con}>
      <p>
        Append this block to the root <code>AGENTS.md</code> in{" "}
        <strong>{repo}</strong>. It uses the{" "}
        {con ? "Constellation" : "post-quantum"} index.{" "}
        <a href="#local-check">Change repository or index</a>.
      </p>
      <Command
        text={agentBlock(repo, true, con).trimEnd()}
        block
        label="AGENTS.md block"
      />
      <h3>Then ask your agent</h3>
      <Command text={firstPrompt} />
      <p>
        Working on an unlisted project?{" "}
        <a href="/#add-to-your-repo">Enter a custom repository</a>.
      </p>
    </div>
  );
}

export function Workflow({ template }: { template: string }) {
  const { repo, con } = useSelection();
  const index = con ? "constellation" : "pq";
  const yaml = template
    .replace(/^          REPO: .*$/m, `          REPO: '${repo}'`)
    .replace('--repo "$REPO"', `--repo "$REPO" --index ${index}`);
  const snippet = `- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    fetch-depth: 2
    persist-credentials: false
- uses: 0xNyk/solana-pq-readiness@${scannerCommit}
  with:
    repo: '${repo}'
    index: ${index}
    base: HEAD^1
    fail-on-regression: "true"
    sarif-file: solpq.sarif`;
  return (
    <>
      <h3>Generate a GitHub Actions workflow</h3>
      <p>
        Choose the upstream repository, even for a fork. The workflow compares
        each pull request with its base and fails if any source check loses
        points.
      </p>
      <Picker>
        <a
          className={styles.download}
          href={"data:text/yaml;charset=utf-8," + encodeURIComponent(yaml)}
          download="solpq.yml"
        >
          Download solpq.yml ↓
        </a>
      </Picker>
      <div key={repo + index}>
        <p>
          For <strong>{repo}</strong>, commit the file as{" "}
          <code>.github/workflows/solpq.yml</code>.
        </p>
        <Command text={yaml} block label="Workflow file" />
        <h3>Already have a pull request workflow?</h3>
        <p>
          Use these steps instead in a job with read access to repository
          contents. The action writes <code>solpq.sarif</code> locally. Upload
          it separately for GitHub Code Scanning annotations.
        </p>
        <Command text={snippet} block label="Composite GitHub Action snippet" />
      </div>
      <p>
        <a href="/solpq.yml">Generic PQ workflow</a> uses the current GitHub
        repository name.
      </p>
    </>
  );
}
