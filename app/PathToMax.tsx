import type { Repository } from "../lib/audit";
import { agentPrompt, pathToMax, rescoreUrl, worth } from "../lib/path";
import CopyCommand from "./CopyCommand";
import styles from "./PathToMax.module.css";

export default function PathToMax({ repo }: { repo: Repository }) {
  const { max, steps, capped } = pathToMax(repo);
  if (!steps.length)
    return (
      <div className={styles.path}>
        <h3>
          {repo.score}/{max} reached
        </h3>
        <p>
          Nothing is left to fix in today’s checks.{" "}
          {repo.no_reader &&
            "This project reads no raw transactions, so 70 is its full score. "}
          <a href="/developers/#ci-check">Add the CI check</a> to keep it that
          way.
        </p>
      </div>
    );
  return (
    <div className={styles.path}>
      <h3>
        How to get from {repo.score} to {max}
      </h3>
      {capped && (
        <p>
          Start with V2. The score cannot go above 40 until your project reads
          V2 transactions, so other fixes may not show yet.
        </p>
      )}
      <ol>
        {steps.map((step) => (
          <li key={step.key}>
            <b>
              {step.title} <span>{worth(step)}</span>
            </b>
            <p>{step.detail}</p>
          </li>
        ))}
      </ol>
      <details>
        <summary>Copy these steps for your coding agent</summary>
        <CopyCommand
          text={agentPrompt(repo).trimEnd()}
          block
          label="Prompt for your coding agent"
        />
      </details>
      <p>
        We rescan every day.{" "}
        <a href={rescoreUrl(repo)} target="_blank" rel="noreferrer">
          Ask for a new score on GitHub
        </a>{" "}
        when a release reads V2 or a result looks out of date.{" "}
        <a href="/developers/#raise-your-score">How scoring works</a>
      </p>
    </div>
  );
}
