"use client";
import { useEffect, useState } from "react";
import { reportPath } from "../../lib/site";
import styles from "./guide.module.css";

function Command({ text }: { text: string }) {
  const [state, setState] = useState("Copy");
  return (
    <div className={styles.command}>
      <code>{text}</code>
      <button
        type="button"
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setState("Copied");
          } catch {
            setState("Select text");
          }
        }}
      >
        {state}
      </button>
    </div>
  );
}

export default function Commands({ repos }: { repos: string[] }) {
  const [repo, setRepo] = useState("anza-xyz/agave");
  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("repo");
    if (requested && repos.includes(requested)) setRepo(requested);
  }, [repos]);
  const folder = repo.split("/")[1];
  const command = "python3 solpq.py check ../" + folder + " --repo " + repo;
  return (
    <>
      <div className={styles.picker}>
        <label>
          Repository
          <select
            value={repo}
            onChange={(event) => setRepo(event.target.value)}
          >
            {repos.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <a href={reportPath(repo)}>Open report ↗</a>
      </div>
      <div key={repo}>
        <h3>Read the bundled snapshot</h3>
        <Command text={"python3 solpq.py report " + repo} />
        <h3>Compare your working tree with HEAD</h3>
        <Command text={command + " --base HEAD"} />
        <p>
          Replace <code>../{folder}</code> with the root of your checkout. Keep
          the upstream name when working on a fork. The scanner uses it to
          select paths and validator rules.
        </p>
        <h3>Check a pull request in CI</h3>
        <Command
          text={command + ' --base "$BASE_SHA" --fail-on-regression --json'}
        />
      </div>
    </>
  );
}
