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
            onChange={(event) => {
              setRepo(event.target.value);
              if (!clients.includes(event.target.value)) setCon(false);
            }}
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
              onChange={(e) => setCon(e.target.value === "constellation")}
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
      </div>
    </>
  );
}
