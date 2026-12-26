"use client";
import { useEffect, useState } from "react";
import { scannerCommit } from "../../lib/agents";
import { reportPath, source } from "../../lib/site";
import styles from "./guide.module.css";

import Command from "../CopyCommand";

export default function Commands({
  repos,
  clients,
}: {
  repos: string[];
  clients: string[];
}) {
  const [con, setCon] = useState(false);
  const [repo, setRepo] = useState("anza-xyz/agave");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const requested = params.get("repo") ?? "anza-xyz/agave";
    if (repos.includes(requested)) {
      setRepo(requested);
      setCon(
        params.get("index") === "constellation" && clients.includes(requested),
      );
    }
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

  const flag = con ? " --index constellation" : "";
  const folder = repo.split("/")[1];
  const command =
    "python3 solpq.py check ../" + folder + " --repo " + repo + flag;
  return (
    <>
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
        <a href={reportPath(repo) + (con ? "#constellation" : "")}>
          Open report ↗
        </a>
      </div>
      <div key={repo + flag}>
        <h3>Run from your project root with uvx</h3>
        <p>
          uvx downloads the pinned scanner on first use. This compares
          uncommitted changes with HEAD. For committed changes, replace HEAD
          with your branch’s merge base.
        </p>
        <Command
          text={`uvx --from git+${source}@${scannerCommit} solpq check . --repo ${repo}${flag} --base HEAD`}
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
