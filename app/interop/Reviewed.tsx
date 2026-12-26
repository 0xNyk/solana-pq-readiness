import { readerProbe as reader, reviewedRetests } from "../../lib/reviewed";
import { resolutionHref } from "../../lib/retest";
import Command from "../CopyCommand";
import s from "./interop.module.css";
export default function Reviewed() {
  return (
    <section className={s.block} id="reviewed-retests">
      <div className={s.head}>
        <h2>Reviewed retests</h2>
        <a href="/pulse/?category=interop">Follow on Pulse →</a>
      </div>
      <p>
        Each SDK ran against the same seven saved transactions. A green workflow
        means no reference pass was lost. Open a release for individual outcomes
        and current lockfile matches.
      </p>
      <div className={s.panel}>
        {reviewedRetests.map((r) => (
          <details key={r.id} className={s.queue}>
            <summary>
              <strong>
                {r.sdk}
                <code>{r.version}</code>
              </strong>
              <span>V2 · {r.v2}</span>
              <span>Controls · {r.controls}</span>
              <small>{r.testedAt.slice(0, 10)}</small>
            </summary>
            <div className={s.queueBody} id={r.id}>
              <h3>
                {r.sdk}@{r.version}
              </h3>
              <a href={r.run}>GitHub Actions run {r.runId} ↗</a>
              <div className={s.outcomes}>
                {r.outcomes.map((f) => (
                  <div key={f.transaction}>
                    <small>
                      {f.format} · {f.bytes.toLocaleString("en-US")} B
                    </small>
                    <b data-pass={f.result === "passed"}>{f.result}</b>
                  </div>
                ))}
              </div>
              {r.projects.length > 0 ? (
                <p>Projects with this version in a lockfile</p>
              ) : (
                <p>No current lockfile matches in the retest queue.</p>
              )}
              {r.projects.map((p) => (
                <a key={p} href={resolutionHref(p)}>
                  {p} →
                </a>
              ))}
            </div>
          </details>
        ))}
      </div>
      <article className={s.probe} id="allbridge-reader">
        <small>Reader replay · {reader.testedAt.slice(0, 10)} UTC</small>
        <h3>Allbridge · Jupiter swap response</h3>
        <p>
          We mocked the quote and returned each saved transaction as a swap
          response to <code>{reader.method}</code> at commit{" "}
          {reader.commit.slice(0, 10)} with {reader.sdk} {reader.version}. This
          isolates the decoder. No wallet, live swap or validator was involved.
          The full application remains untested.
        </p>
        <div className={s.outcomes}>
          {reader.outcomes.map((f) => (
            <div key={f.transaction}>
              <small>
                {f.format} · {f.bytes.toLocaleString("en-US")} B
              </small>
              <b data-pass={f.result === "roundtrip"}>
                {f.result === "roundtrip" ? "Exact bytes" : "Decode failed"}
              </b>
            </div>
          ))}
        </div>
        <Command
          block
          label="Replay Allbridge reader"
          text={
            "npm ci --ignore-scripts --prefix compat/apps &&\nnode compat/apps/allbridge.mjs"
          }
        />
        <details>
          <summary>Replay offline and export JSON</summary>
          <p>
            Install the dependencies above while online. Save the{" "}
            <a
              href={`https://raw.githubusercontent.com/${reader.repo}/${reader.commit}/${reader.path}`}
            >
              pinned TypeScript file
            </a>{" "}
            as <code>jupiter-service.ts</code> in the SolPQ root. The replay
            checks its SHA-256 before running and stops if the file differs.
          </p>
          <Command
            block
            label="Offline replay · JSON"
            text="node compat/apps/allbridge.mjs --source ./jupiter-service.ts --json"
          />
          <p>
            A successful run matches the saved results, including decode
            failures. Check each transaction’s <code>result</code> for
            compatibility.
          </p>
        </details>
        <div className={s.links}>
          <a href={reader.source}>Pinned source ↗</a>
          <a href={resolutionHref(reader.repo)}>Application retest plan →</a>
        </div>
      </article>
    </section>
  );
}
