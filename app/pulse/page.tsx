import { pulse, retestGroups, watchSubjects } from "../../lib/pulse";
import { reportPages } from "../../lib/sections";
import { pageMetadata, origin, source } from "../../lib/site";
import ReportPage from "../ReportPage";
import Timeline from "./Timeline";
import Status from "./Status";
import s from "./pulse.module.css";
const path = "/pulse/";
const { title, description } = reportPages[path];
const meta = pageMetadata(path, title, description);
export const metadata = {
  ...meta,
  alternates: {
    ...meta.alternates,
    types: {
      "application/atom+xml": origin + "/pulse.xml",
      "application/json": origin + "/pulse.json",
    },
  },
};
const stamp = (time: string) => time.slice(0, 16).replace("T", " ") + " UTC";
export default function Page() {
  return (
    <ReportPage
      path={path}
      summary={{
        title: "Latest updates",
        section: "pulse-updates",
        groups: [
          ["Readiness", "readiness"],
          ["Interop", "interop"],
          ["Validators", "validators"],
          ["Protocol", "protocol"],
          ["SolPQ", "project"],
        ].map(([label, category]) => [
          label,
          pulse.events.filter((event) => event.category === category).length,
        ]),
      }}
    >
      <div className={s.page}>
        <section id="pulse-updates" className={s.grid}>
          <Timeline events={pulse.events} subjects={watchSubjects} />
          <aside>
            <Status />
            <div className={s.digest}>
              <h2>Readiness snapshot</h2>
              <small>{stamp(pulse.snapshots.readiness)}</small>
              <p>
                <b>
                  {
                    pulse.events.filter((e) => e.category === "readiness")
                      .length
                  }
                </b>{" "}
                changes since {stamp(pulse.baseAt)}
              </p>
              <p>
                <b>{pulse.unchanged}</b> retests with unchanged results
              </p>
              <a href="/sync/#sync-changes">Inspect all results →</a>
            </div>
            <div className={s.digest}>
              <h2>Follow updates</h2>
              <p>
                Subscribe in a feed reader or use the data in your own tools.
              </p>
              <div className={s.actions}>
                <a href="/pulse.xml">Atom feed ↗</a>
                <a href="/pulse.json">JSON feed ↗</a>
              </div>
            </div>
            <a className={s.jump} href="#pulse-retests">
              Find downstream retests ↓
            </a>
          </aside>
        </section>
        <section id="pulse-retests" className={s.section}>
          <h2>Retest queue</h2>
          <p>
            These projects use releases that read none of the tested V2
            fixtures. Select an SDK to trace its dependencies and test each
            project’s own build.
          </p>
          <div className={s.groups}>
            {retestGroups.map((g) => (
              <a key={g.family} href={g.href}>
                <strong>{g.family}</strong>
                <span>
                  {g.count} {g.count === 1 ? "project" : "projects"} →
                </span>
                <i
                  style={{
                    width: (100 * g.count) / retestGroups[0].count + "%",
                  }}
                />
              </a>
            ))}
          </div>
          {!retestGroups.length && <p>No downstream retests pending.</p>}
          <div className={s.actions}>
            <a href="/developers/#runtime-tests">Run V2 fixtures →</a>
            <a href="/developers/#top-unblockers">Top unblockers →</a>
          </div>
        </section>
        <section id="pulse-sources" className={s.section}>
          <h2>Sources and feeds</h2>
          <p>
            The timeline combines the latest reviewed comparison, up to two
            releases per validator repository, selected protocol changes and
            reviewed Interop runs and SolPQ updates. Interop uses the recorded
            test time. SolPQ entries use the merge time of the linked PR. Other
            entries use publication or PR update times. A merge alone cannot
            confirm network activation.
          </p>
          <p>
            Watchlists stay in this browser. Upstream matches use direct
            manifest declarations. A match does not establish that the project
            uses the published version. The{" "}
            <a href="/pulse-history.json">archive</a> keeps observed revisions
            and their source commits from the first Pulse snapshot onward.
          </p>
          <dl>
            {Object.entries(pulse.snapshots).map(([name, time]) => (
              <div key={name}>
                <dt>
                  <a
                    href={
                      name === "interop"
                        ? "/interop.json"
                        : name === "readiness"
                          ? "/sync.json"
                          : name === "project"
                            ? source + "/blob/main/data/project-updates.json"
                            : "/infrastructure.json"
                    }
                  >
                    {name === "project" ? "SolPQ" : name}
                  </a>
                </dt>
                <dd>{stamp(time)}</dd>
              </div>
            ))}
          </dl>
          <p>
            Only the network panel checks{" "}
            <a href="https://status.solana.com/">Solana Status</a> directly,
            every two minutes while visible. The <a href="/pulse.xml">Atom</a>{" "}
            and <a href="/pulse.json">JSON</a> feeds update with published
            snapshots.
          </p>
        </section>
      </div>
    </ReportPage>
  );
}
