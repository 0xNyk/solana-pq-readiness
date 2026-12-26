"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useId,
  useRef,
  type ReactNode,
} from "react";
import { agentBlock, firstPrompt, scannerCommit } from "../../lib/agents";
import { repositorySlug } from "../../lib/repository";
import { reportPath, source } from "../../lib/site";
import styles from "./guide.module.css";

import Command from "../CopyCommand";
import type { IndexKind } from "../../lib/audit";
import { workflowFiles } from "../../lib/workflow";

type Projects = {
  branches: Record<string, string>;
  revisions: Record<IndexKind, Record<string, string>>;
  repos: string[];
  clients: string[];
};
const Selection = createContext<
  | (Projects & {
      repo: string;
      ready: boolean;
      explicit: boolean;
      listed: boolean;
      baseRef: string;
      defaultRef: string;
      setBaseRef: (value: string) => void;
      custom: boolean;
      input: string;
      con: boolean;
      both: boolean;
      selectProject: (
        repo: string,
        con: boolean,
        custom: boolean,
        dual?: boolean,
      ) => void;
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
  revisions,
  repos,
  clients,
}: Projects & { children: ReactNode }) {
  const [explicit, setExplicit] = useState(false);
  const [ready, setReady] = useState(false);
  const [both, setBoth] = useState(false);
  const [con, setCon] = useState(false);
  const [input, setInput] = useState("anza-xyz/agave");
  const [custom, setCustom] = useState(false);
  const lastCustom = useRef("");
  const slug = repositorySlug(input);
  const known = repos.find((r) => r.toLowerCase() === slug.toLowerCase());
  const repo = known ?? slug;
  const defaultRef = "origin/" + (branches[repo] ?? "HEAD");
  // A local branch name belongs to one checkout and never goes into a URL.
  const [override, setOverride] = useState<{ project: string; ref: string }>();
  useEffect(() => {
    setOverride(undefined);
  }, [repo]);

  useEffect(() => {
    function restoreSelection() {
      const url = new URL(location.href);
      const params = url.searchParams;
      const handoff = /^#(ci-check|agent-setup|local-check)\?repo=/.exec(
        url.hash,
      )?.[1];
      const requested = handoff
        ? new URLSearchParams(url.hash.split("?")[1]).get("repo")
        : params.get("repo");
      const match = repos.find(
        (r) => r.toLowerCase() === requested?.toLowerCase(),
      );
      const manual = params.has("custom") || (requested !== null && !match);
      const next = manual
        ? repositorySlug(
            requested ?? history.state?.customRepo ?? lastCustom.current,
          )
        : (match ?? "anza-xyz/agave");
      setBoth(
        params.get("ci") === "both" && (manual || clients.includes(next)),
      );
      setExplicit(!!match && !manual);
      setInput(next);
      setCustom(manual);
      setCon(
        params.get("index") === "constellation" &&
          (manual || clients.includes(next)),
      );
      if (manual) {
        // The name may be private. Keep it in this history entry, off the request URL.
        lastCustom.current = next;
        params.delete("repo");
        params.set("custom", "1");
        if (handoff) url.hash = handoff;
        history.replaceState({ ...history.state, customRepo: next }, "", url);
        if (handoff)
          requestAnimationFrame(() =>
            document.getElementById(handoff)?.scrollIntoView(),
          );
      }
    }
    restoreSelection();
    setReady(true);
    window.addEventListener("popstate", restoreSelection);
    return () => window.removeEventListener("popstate", restoreSelection);
  }, [repos, clients]);

  function selectProject(
    value: string,
    constellation: boolean,
    manual: boolean,
    dual = both,
  ) {
    const nextBoth = dual && (manual || clients.includes(value));
    setBoth(nextBoth);
    const nextCon = constellation && (manual || clients.includes(value));
    setExplicit(!manual);
    setInput(value);
    setCustom(manual);
    setCon(nextCon);
    const url = new URL(location.href);
    const state = { ...history.state };
    if (manual) {
      lastCustom.current = repositorySlug(value);
      state.customRepo = lastCustom.current;
      url.searchParams.delete("repo");
      url.searchParams.set("custom", "1");
    } else {
      delete state.customRepo;
      url.searchParams.delete("custom");
      url.searchParams.set("repo", value);
    }
    if (nextBoth) url.searchParams.set("ci", "both");
    else if (url.searchParams.get("ci") === "both")
      url.searchParams.delete("ci");
    if (nextCon) url.searchParams.set("index", "constellation");
    else url.searchParams.delete("index");
    history.replaceState(state, "", url);
  }

  return (
    <Selection.Provider
      value={{
        branches,
        revisions,
        explicit,
        repos,
        clients,
        repo,
        input,
        ready,
        listed: !!known,
        defaultRef,
        baseRef: override?.project === repo ? override.ref : defaultRef,
        setBaseRef: (ref) => setOverride({ project: repo, ref }),
        custom,
        con,
        both,
        selectProject,
      }}
    >
      {children}
    </Selection.Provider>
  );
}

// Keep the static guide readable without JavaScript. With scripting enabled,
// reserve its layout until the URL selection replaces the example project.
export function ProjectTools({ children }: { children: ReactNode }) {
  const { ready } = useSelection();
  return (
    <div className={styles.tools} data-pending={!ready || undefined}>
      {children}
    </div>
  );
}

function Picker({
  children,
  workflow = false,
}: {
  children: ReactNode;
  workflow?: boolean;
}) {
  const {
    repos,
    clients,
    repo,
    input,
    custom,
    listed,
    con,
    both,
    selectProject,
  } = useSelection();
  const hint = useId();
  const field = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  function toggleMode() {
    selectProject(
      custom ? (listed ? repo : "anza-xyz/agave") : "",
      con,
      !custom,
    );
    // The local commands above CI change height when switching modes.
    requestAnimationFrame(() => {
      const control = field.current ?? picker.current?.querySelector("select");
      control?.focus({ preventScroll: true });
      control?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }
  return (
    <>
      <button className={styles.mode} type="button" onClick={toggleMode}>
        {custom ? "Choose an indexed repository" : "Use an unlisted repository"}
      </button>
      <div ref={picker} className={styles.picker}>
        {custom ? (
          <label>
            Owner/repository
            <input
              ref={field}
              value={input}
              placeholder="owner/repo"
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="none"
              aria-invalid={!!input && !repo}
              aria-describedby={hint}
              onChange={(event) => selectProject(event.target.value, con, true)}
            />
          </label>
        ) : (
          <label>
            Repository
            <select
              value={repo}
              onChange={(event) =>
                selectProject(event.target.value, con, false)
              }
            >
              {repos.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        )}
        {(custom || clients.includes(repo)) && (
          <label>
            Index
            <select
              value={workflow && both ? "both" : con ? "constellation" : "pq"}
              onChange={(e) => {
                const choice = e.target.value;
                selectProject(
                  input,
                  choice === "both" ? con : choice === "constellation",
                  custom,
                  workflow ? choice === "both" : both,
                );
              }}
            >
              <option value="pq">Post-quantum</option>
              <option value="constellation">Constellation</option>
              {workflow && <option value="both">Both indexes</option>}
            </select>
          </label>
        )}
        {repo && children}
      </div>
      {custom && (
        <p id={hint} role="status">
          {!repo
            ? "Enter owner/repository or paste a GitHub URL such as https://github.com/owner/repo."
            : listed
              ? "This repository is already indexed."
              : "Unlisted repositories use generic scanner rules. Running a check does not submit your project to the index."}
        </p>
      )}
    </>
  );
}

function scannerCommand(repo: string, con: boolean) {
  return `uvx --from git+${source}@${scannerCommit} solpq check . --repo ${repo}${con ? " --index constellation" : ""}`;
}

export function CheckReview({
  check,
  index,
  inspect,
  verify,
}: {
  check: string;
  index: IndexKind;
  inspect: string;
  verify: string;
}) {
  const { repo, explicit, revisions } = useSelection();
  // CI links carry only the public check key. Never substitute the picker's
  // example repository, or use a commit supplied in the query string.
  const base = explicit ? revisions[index][repo] : undefined;
  const con = index === "constellation";
  const title = con ? "Constellation" : "Post-quantum";
  const command = base
    ? `${scannerCommand(repo, con)} --base ${base} --json`
    : "";
  const comparison = command
    ? `From the root of ${repo}, run \`${command}\`. If the published commit is unavailable, stop and report it. Read checks.${check} and point_changes.${check}.`
    : "Compare the current code with the base from the scan. If the base is unknown, ask for it.";
  return (
    <ProjectTools>
      {base && (
        <div className={styles.recheck}>
          <h4>Recheck {repo}</h4>
          <p>
            Run from the checkout root with the published {title} commit{" "}
            <code>{base.slice(0, 12)}</code> available locally. This compares
            all source checks. Look for <code>{check}</code> in the JSON.
          </p>
          <Command key={command} label={"Recheck " + check} text={command} />
          <a
            href={reportPath(repo) + (con ? "#constellation" : "#pq-evidence")}
          >
            View published evidence →
          </a>
        </div>
      )}
      <h4>Read-only agent prompt</h4>
      <Command
        key={"review-" + command}
        label={"Review " + check}
        text={`Review the SolPQ ${title} check ${check} in this checkout. ${comparison} ${inspect} Cite file and line evidence and propose a test plan. ${verify} Separate observed results from proposed tests. Do not edit files or publish anything.`}
      />
    </ProjectTools>
  );
}

function useChecks() {
  const { repo, con, baseRef } = useSelection();
  const flag = con ? " --index constellation" : "";
  const uvx = scannerCommand(repo, con);
  // Accept ordinary branch names and commit IDs, never options or revision expressions.
  const valid =
    /^[a-zA-Z0-9_][a-zA-Z0-9_./-]*$/.test(baseRef) &&
    !baseRef.includes("..") &&
    baseRef
      .split("/")
      .every(
        (part) => part && !part.startsWith(".") && !part.endsWith(".lock"),
      ) &&
    !baseRef.endsWith(".");
  const branch = valid
    ? `BASE_SHA=$(git merge-base '${baseRef}' HEAD) && ${uvx} --base "$BASE_SHA"`
    : "";
  return { flag, uvx, branch };
}

function BaseRef() {
  const { baseRef, defaultRef, setBaseRef } = useSelection();
  const { branch } = useChecks();
  const hint = useId();
  return (
    <div className={styles.base}>
      <label>
        Base ref
        <input
          value={baseRef}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          aria-invalid={!branch}
          aria-describedby={hint}
          onChange={(event) => setBaseRef(event.target.value)}
        />
      </label>
      {baseRef !== defaultRef && (
        <button
          className={styles.mode}
          type="button"
          onClick={() => setBaseRef(defaultRef)}
        >
          Reset to {defaultRef}
        </button>
      )}
      <p id={hint}>
        {branch ? (
          <>
            Use a current local ref for the target branch. The default is{" "}
            <code>{defaultRef}</code>.
          </>
        ) : (
          "Enter a ref like upstream/main or a commit SHA. Use letters, numbers, dots, slashes, underscores and hyphens."
        )}
      </p>
    </div>
  );
}

export default function Commands() {
  const { repo, con, listed } = useSelection();
  const { flag, uvx, branch } = useChecks();
  const folder = repo.split("/")[1];
  const command =
    "python3 solpq.py check ../" + folder + " --repo " + repo + flag;
  return (
    <>
      <Picker>
        {listed && (
          <a href={reportPath(repo) + (con ? "#constellation" : "")}>
            Open report ↗
          </a>
        )}
        <a href="#agent-setup">Agent setup ↓</a>
        <a href="#ci-check">Generate workflow ↓</a>
      </Picker>
      {repo && (
        <div key={repo + flag}>
          <h3>Run from your project root with uvx</h3>
          <p>
            uvx downloads the pinned scanner on first use. Compare uncommitted
            changes with HEAD.
          </p>
          <Command text={uvx + " --base HEAD"} />
          <h3>Include commits on your branch</h3>
          <p>
            Compare your checkout, including uncommitted changes, with the point
            where your branch split from its target. Run{" "}
            <code>git fetch origin</code> to refresh origin first. A shallow
            checkout may need more history. The check exits with 1 if any check
            loses points.
          </p>
          <BaseRef />
          {branch && (
            <Command
              key={branch}
              label="Branch regression check"
              text={branch + " --fail-on-regression"}
            />
          )}
          <h3>Or use Python from a scanner checkout</h3>
          <p>Start in the directory containing your project.</p>
          <Command
            label="Set up the pinned scanner"
            text={`git clone ${source}.git && cd solana-pq-readiness && git checkout --detach ${scannerCommit}`}
          />
          {listed && (
            <>
              <h3>Read the bundled snapshot</h3>
              <Command text={"python3 solpq.py report " + repo + flag} />
            </>
          )}
          <h3>Compare your working tree with HEAD</h3>
          <Command text={command + " --base HEAD"} />
          <p>
            Replace <code>../{folder}</code> with the root of your checkout.
            Keep the upstream name when working on a fork.{" "}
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
      )}
    </>
  );
}

function ReviewPrompt() {
  const [commits, setCommits] = useState(false);
  const { branch, uvx } = useChecks();
  const command = commits ? branch : uvx + " --base HEAD";
  return (
    <div className={styles.oneOff}>
      <h3>Run a one-time review</h3>
      <div role="radiogroup" aria-label="Review scope" className={styles.scope}>
        {[false, true].map((value) => (
          <label key={String(value)}>
            <input
              type="radio"
              name="review-scope"
              checked={commits === value}
              onChange={() => setCommits(value)}
            />
            {value ? "Branch changes" : "Uncommitted changes"}
          </label>
        ))}
      </div>
      <p>
        {commits
          ? "Review branch commits and uncommitted changes since the merge base."
          : "Review uncommitted changes against HEAD."}{" "}
        Copy the prompt into your coding agent for a read-only review.
      </p>
      {commits && <BaseRef />}
      {command && (
        <Command
          key={command}
          label="Review prompt"
          text={`From the repository root, run \`${command} --json\`.${commits ? " If the base ref is missing or the merge base cannot be resolved, stop and report the error. Include the resolved base SHA." : ""} Review the cited code, distinguish source findings from runtime evidence and summarize any regressions. Do not edit files or publish anything.`}
        />
      )}
    </div>
  );
}

export function AgentInstructions() {
  const { repo, con, listed } = useSelection();
  if (!repo)
    return (
      <p>
        <a href="#local-check">Enter a valid repository</a> to generate your
        agent instructions.
      </p>
    );
  return (
    <div key={repo + con}>
      <p>
        Review <strong>{repo}</strong> against the{" "}
        {con ? "Constellation" : "post-quantum"} index.{" "}
        <a href="#local-check">Change repository or index</a>.
      </p>
      <ReviewPrompt />
      <h3>Keep the instructions in AGENTS.md</h3>
      <Command
        text={agentBlock(repo, listed, con).trimEnd()}
        block
        label="AGENTS.md block"
      />
      <h3>Then ask your agent</h3>
      <Command text={firstPrompt} />
    </div>
  );
}

export function Workflow({ template }: { template: string }) {
  const { repo, con, both } = useSelection();
  const index = both ? "both" : con ? "constellation" : "pq";
  const { yaml, snippet } = workflowFiles(template, repo, index);
  return (
    <>
      <h3>Generate a GitHub Actions workflow</h3>
      <p>
        Choose the upstream repository, even for a fork. The workflow compares
        each pull request with its base and fails if any source check loses
        points.
      </p>
      <Picker workflow>
        <a
          className={styles.download}
          href={"data:text/yaml;charset=utf-8," + encodeURIComponent(yaml)}
          download="solpq.yml"
        >
          Download solpq.yml ↓
        </a>
      </Picker>
      {repo && (
        <div key={repo + index}>
          {both && (
            <p role="status">
              Post-quantum and Constellation run as separate jobs. Both finish
              even if one finds a regression. Local checks and agent prompts
              still use the selected single index.
            </p>
          )}
          <p>
            For <strong>{repo}</strong>, commit the file as{" "}
            <code>.github/workflows/solpq.yml</code>.
          </p>
          <Command text={yaml} block label="Workflow file" />
          <h3>Already have a pull request workflow?</h3>
          {both ? (
            <p>
              Paste this job under <code>jobs:</code> in a{" "}
              <code>pull_request</code> workflow that checks out the merge
              commit. Each job writes its own SARIF file locally. Upload it
              separately for GitHub Code Scanning annotations.
            </p>
          ) : (
            <p>
              Use these steps instead in a job with read access to repository
              contents. The action writes <code>solpq.sarif</code> locally.
              Upload it separately for GitHub Code Scanning annotations.
            </p>
          )}
          <Command
            text={snippet}
            block
            label={
              both
                ? "Composite GitHub Action job"
                : "Composite GitHub Action snippet"
            }
          />
        </div>
      )}
      {repo && (
        <p>
          <a href="/solpq.yml">Generic PQ workflow</a> uses the current GitHub
          repository name.
        </p>
      )}
    </>
  );
}
