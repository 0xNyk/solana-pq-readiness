import { reviewedRetests } from "../../lib/reviewed";
import { retestQueue } from "../../lib/retest-queue";
import Command from "../CopyCommand";
import s from "./interop.module.css";

export default function RetestQueue() {
  const projects = new Set(
    retestQueue.flatMap((r) => r.projects.map((p) => p.repo)),
  );
  return (
    <section className={s.block} id="retest-queue">
      <div className={s.head}>
        <h2>Which release to retest first</h2>
        <a href="/interop.json">Download evidence ↓</a>
      </div>
      <p>
        {projects.size} projects list {retestQueue.length} distinct Kit or
        web3.js releases in their lockfiles. Start with the versions shared by
        the most projects. A project can appear under several versions. Confirm
        which one its reader imports before attributing a result.
      </p>
      <div className={s.panel}>
        {retestQueue.map((r) => (
          <details key={r.id} className={s.queue}>
            <summary>
              <strong>
                {r.sdk} <code>{r.version}</code>
              </strong>
              <span>
                {r.projects.length}{" "}
                {r.projects.length === 1 ? "project" : "projects"}
              </span>
              <span>
                {r.single} single · {r.multiple} multi-version
              </span>
              <small>
                {r.inMatrix ? "In release matrix" : "Outside matrix"}
              </small>
            </summary>
            <div id={r.id} className={s.queueBody}>
              <h3>
                {r.sdk}@{r.version}
              </h3>
              {reviewedRetests
                .filter((t) => t.sdk === r.sdk && t.version === r.version)
                .map((t) => (
                  <a href={t.href} key={t.href}>
                    Reviewed SDK retest · {t.v2} V2 passes ↑
                  </a>
                ))}
              <p>
                Run in a clean SolPQ checkout without credentials. This tests
                the SDK alongside npm latest and the pinned references. Open a
                project to test the application separately.
              </p>
              <Command
                block
                label={"Retest " + r.sdk + "@" + r.version}
                text={r.command}
              />
              {r.projects.map((p) => (
                <a key={p.repo} href={p.href}>
                  {p.repo}{" "}
                  <small>
                    {p.status === "single"
                      ? "Single version"
                      : "Multiple versions"}{" "}
                    →
                  </small>
                </a>
              ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
