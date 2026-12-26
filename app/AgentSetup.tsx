"use client";
import { useMemo, useState } from "react";
import { agentBlock, firstPrompt } from "../lib/agents";
import { repositorySlug } from "../lib/repository";
import { guideLink } from "../lib/site";
import type { Summary } from "../lib/audit";
import Command from "./CopyCommand";
import styles from "./developers/guide.module.css";

export default function AgentSetup({ rows }: { rows: Summary[] }) {
  const repos = useMemo(() => rows.map((r) => r.repo).sort(), [rows]);
  const [value, setValue] = useState("");
  const typed = value.trim();
  const slug = repositorySlug(typed);
  const valid = !!slug;
  const known = repos.find((r) => r.toLowerCase() === slug.toLowerCase());
  const repo = known ?? (slug || "<owner/repo>");
  return (
    <section
      id="add-to-your-repo"
      className={`sim-section ${styles.agents}`}
      aria-labelledby="add-to-your-repo-heading"
    >
      <h2 id="add-to-your-repo-heading">Add SolPQ to your repo</h2>
      <p>
        Paste this into the <code>AGENTS.md</code> at the root of your project.
        Your coding agent can then check its own changes, fix what it can
        confirm and show you the difference.
      </p>
      <label htmlFor="agent-repo">Your repository</label>
      <input
        id="agent-repo"
        list="agent-repos"
        placeholder="owner/repo"
        spellCheck={false}
        autoComplete="off"
        aria-describedby="agent-repo-note"
        aria-invalid={typed !== "" && !valid}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <datalist id="agent-repos">
        {repos.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
      <p id="agent-repo-note" aria-live="polite">
        {typed && !valid
          ? "Use the form owner/repo."
          : known
            ? "This repository is in the index, so the block links its report."
            : "Use the upstream name if you work in a fork. Projects outside the index work too."}
      </p>
      <Command
        text={agentBlock(repo, !!known).trimEnd()}
        block
        label="AGENTS.md block"
      />
      <h3>Then ask your agent</h3>
      <Command text={firstPrompt} />
      <h3>Good to know</h3>
      <ul>
        <li>
          Claude Code reads <code>AGENTS.md</code> when a project has no{" "}
          <code>CLAUDE.md</code>. If yours has one, add the line{" "}
          <code>@AGENTS.md</code> to it.
        </li>
        <li>
          The scanner is pinned to a commit, so its rules only change when you
          update it. Review the block like any other code.
        </li>
        <li>
          {typed && valid && !known ? (
            <>
              <a
                href={`/developers/?custom=1#ci-check?repo=${encodeURIComponent(repo)}`}
              >
                Generate GitHub Actions workflow
              </a>{" "}
              for {repo} or use the{" "}
              <a href="/solpq.yml">generic GitHub Actions workflow</a>.
            </>
          ) : (
            <>
              To stop regressions in pull requests, add the{" "}
              <a
                href={
                  known ? guideLink(known, "ci-check") : "/developers/#ci-check"
                }
              >
                GitHub Actions workflow
              </a>
              .
            </>
          )}
        </li>
        <li>
          To see what is left and what each fix is worth, open your report or{" "}
          <a href="/developers/#raise-your-score">
            read how to raise your score
          </a>
          . We rescan every day.
        </li>
      </ul>
    </section>
  );
}
