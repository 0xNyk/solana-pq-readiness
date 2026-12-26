import { downstream } from "../../lib/downstream";
import Command from "../CopyCommand";
import { source, guideLink, reportPath } from "../../lib/site";
import s from "./interop.module.css";
import d from "./downstream.module.css";
export default function Downstream() {
  return (
    <section className={s.block} id="downstream">
      <div className={s.head}>
        <h2>Downstream compatibility</h2>
        <a href={source + "/actions/workflows/downstream.yml"}>
          Replay history ↗
        </a>
      </div>
      <p>
        Follow the same seven transactions through each layer. The first three
        are legacy, V0 and V1 controls. The last four are V2. Expand a layer to
        inspect each outcome from the published snapshot.
      </p>
      <div className={d.legend}>
        <span>✓ Passed</span>
        <span>× Did not pass</span>
        <span>Each row shows one operation</span>
      </div>
      {downstream.map(({ name, description, readers }, index) => {
        const hits = readers.filter((r) =>
          r.fixtures.filter((f) => f.format === "v2").every((f) => f.passed),
        ).length;
        return (
          <details className={d.layer} key={name} open={index === 0}>
            <summary>
              <strong>{name}</strong>
              <span>
                {hits} of {readers.length} operations passed all V2 fixtures
              </span>
            </summary>
            <div className={d.body}>
              <p>{description}</p>
              {readers.map((r) => (
                <details key={r.name + r.version} className={d.reader}>
                  <summary>
                    <span>
                      {r.name}
                      <code>{r.version}</code>
                    </span>
                    <span className={d.cells}>
                      {r.fixtures.map((f) => (
                        <span
                          key={f.transaction}
                          data-pass={f.passed}
                          title={
                            f.format + " · " + f.bytes + " B · " + f.outcome
                          }
                        >
                          <span className={d.sr}>
                            {f.format} {f.bytes} bytes {f.outcome}
                          </span>
                          <span aria-hidden="true">{f.passed ? "✓" : "×"}</span>
                        </span>
                      ))}
                    </span>
                  </summary>
                  <div className={d.results} id={r.id}>
                    {r.fixtures.map((f) => (
                      <div key={f.transaction}>
                        <b>
                          {f.format} · {f.bytes.toLocaleString("en-US")} B
                        </b>
                        <span>{f.outcome}</span>
                        <time dateTime={f.testedAt}>
                          {f.testedAt.slice(0, 10)}
                        </time>
                      </div>
                    ))}
                    <aside className={d.run}>
                      <strong>Replay this probe</strong>
                      <p>
                        Run from a clean SolPQ checkout. A match includes known
                        failures. This replays all cases in the {r.probe} probe.
                      </p>
                      <Command
                        label={"Replay " + r.name + " " + r.version}
                        text={r.command}
                      />
                      <div className={d.links}>
                        <a href={"#" + r.id}>Link to result</a>
                        {r.repo && (
                          <>
                            <a href={reportPath(r.repo)}>Related report →</a>
                            <a href={guideLink(r.repo, "agent-setup")}>
                              Set up agent →
                            </a>
                            <a href={guideLink(r.repo, "ci-check")}>
                              Generate CI →
                            </a>
                          </>
                        )}
                        <a href={source + "/tree/main/compat/" + r.probe}>
                          View current probe on main ↗
                        </a>
                      </div>
                    </aside>
                  </div>
                </details>
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
