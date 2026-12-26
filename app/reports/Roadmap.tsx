import snapshot from "../../data/scoreboard.json";
import {
  checked,
  gates,
  links,
  past,
  planned,
  protections,
  roles,
  upgrades,
  type Milestone,
} from "../../lib/roadmap";
import TableScroll from "../TableScroll";
import styles from "./Roadmap.module.css";

const { PASSED, PARTIAL, FAILED } = snapshot.runtime_counts;
const tested = PASSED + PARTIAL + FAILED;
const tag = { done: "tag-mint", partial: "tag-gold", none: "tag-muted" };

function Timeline({ items, live }: { items: Milestone[]; live?: boolean }) {
  return (
    <ol className={styles.timeline} data-live={live}>
      {items.map((m) => (
        <li key={m.date + m.title}>
          <span className={styles.date}>{m.date}</span>
          <div>
            <a href={m.href}>{m.title}</a>
            {m.note && <p>{m.note}</p>}
          </div>
          <span className={live ? "tag-mint" : "tag-muted"}>{m.status}</span>
        </li>
      ))}
    </ol>
  );
}

export default function Roadmap() {
  return (
    <>
      <section
        id="pq-roadmap"
        className="replay-section"
        aria-labelledby="pq-roadmap-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">Checked {checked}</div>
            <h2 id="pq-roadmap-heading">Is Solana post-quantum yet?</h2>
            <p className="sim-sub">
              Not yet. The Solana Foundation plans post-quantum signatures and
              finality on mainnet for February 2027. These are targets, not
              fixed dates. Four separate changes protect different things.
            </p>
          </div>
          <a className="replay-repo-btn" href={links.announcement}>
            Read the announcement
          </a>
        </div>
        <div className={styles.cards}>
          {protections.map((p) => (
            <div key={p.name} className={styles.card}>
              <h3>{p.name}</h3>
              <p className={styles.target}>
                Target: <strong>{p.target}</strong>
              </p>
              <dl>
                <dt>Today</dt>
                <dd>{p.today}</dd>
                <dt>Planned</dt>
                <dd>{p.next}</dd>
              </dl>
            </div>
          ))}
        </div>
        <p className="qd-note">
          Some vaults already check post-quantum signatures inside a program.
          Each transaction to them still needs an Ed25519 signature to pay its
          fee. We also tested {tested} projects that read transactions, and{" "}
          <a href="/#repositories">
            {PASSED} of them can read V2, the post-quantum format
          </a>
          .
        </p>
      </section>

      <section
        id="upgrade-progress"
        className="replay-section"
        aria-labelledby="upgrade-progress-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">Proposal to mainnet</div>
            <h2 id="upgrade-progress-heading">Progress of each upgrade</h2>
            <p className="sim-sub">
              Each upgrade needs an accepted proposal, code in both validator
              clients and an active feature gate. None of the four is active on
              mainnet.
            </p>
          </div>
        </div>
        <TableScroll>
          <table className="qd-table">
            <thead>
              <tr>
                <th>Upgrade</th>
                <th>Proposal</th>
                <th>Agave</th>
                <th>Firedancer</th>
                <th>Edgenet</th>
                <th>Mainnet</th>
              </tr>
            </thead>
            <tbody>
              {upgrades.map((u) => (
                <tr key={u.name}>
                  <td>
                    <strong>{u.name}</strong>
                    <br />
                    <small>Target: {u.target}</small>
                  </td>
                  {u.steps.map((step, i) => (
                    <td key={i}>
                      {step.href ? (
                        <a
                          className={`${tag[step.tone]} ${styles.step}`}
                          href={step.href}
                        >
                          {step.text}
                        </a>
                      ) : (
                        <span className={tag[step.tone]}>{step.text}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
        <p className="qd-note">
          No Agave or Firedancer release includes any of these yet. The first
          Agave 5.0 beta still{" "}
          <a href={links.betaLimits}>refuses V2 and stops V1 at 4,096 bytes</a>.
          Edgenet runs a separate development build. The Firedancer draft for V2
          does not verify ML-DSA-44 signatures yet. “None found” means that we
          found no public pull request. “Not listed” means that Edgenet’s
          published build list does not mention it.
        </p>
        <details className={styles.gates}>
          <summary>Feature gates on each cluster</summary>
          <TableScroll>
            <table className="qd-table">
              <thead>
                <tr>
                  <th>Feature</th>
                  <th>Mainnet</th>
                  <th>Testnet</th>
                  <th>Devnet</th>
                  <th>Edgenet</th>
                </tr>
              </thead>
              <tbody>
                {gates.map(([name, ...states]) => (
                  <tr key={name}>
                    <td>
                      <strong>{name}</strong>
                    </td>
                    {states.map((state, i) => (
                      <td key={i}>
                        {state === "Active" ? (
                          <span className="tag-mint">Active</span>
                        ) : (
                          state
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          <p className="qd-note">
            We read the feature accounts through each cluster’s public RPC on{" "}
            {checked}. V1 has been active on mainnet since slot 447,120,000.
          </p>
        </details>
      </section>

      <section
        id="roadmap-timeline"
        className="replay-section"
        aria-labelledby="roadmap-timeline-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">January 2025 to the end of 2027</div>
            <h2 id="roadmap-timeline-heading">Past and planned steps</h2>
            <p className="sim-sub">
              Planned dates come from the Solana Foundation’s December 17
              announcement. Each entry links to more detail.
            </p>
          </div>
        </div>
        <Timeline items={past} live />
        <p className={styles.now}>
          <span>{checked}</span>
        </p>
        <Timeline items={planned} />
      </section>

      <section
        id="what-to-do"
        className="replay-section"
        aria-labelledby="what-to-do-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">By role</div>
            <h2 id="what-to-do-heading">What should you do now?</h2>
            <p className="sim-sub">
              Existing Ed25519 accounts keep working when ML-DSA-44 arrives.
              Software that reads or builds transactions has to change first.
            </p>
          </div>
        </div>
        <div className={styles.roles}>
          {roles.map((role) => (
            <div id={role.id} key={role.name} className={styles.card}>
              <h3>{role.name}</h3>
              <p>{role.text}</p>
              <p className={styles.links}>
                {role.links.map(([label, href]) => (
                  <a key={href} href={href}>
                    {label}
                  </a>
                ))}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="roadmap-risks"
        className="replay-section"
        aria-labelledby="roadmap-risks-heading"
      >
        <div className="replay-head">
          <div>
            <div className="sim-eyebrow">Open questions</div>
            <h2 id="roadmap-risks-heading">What could move the dates</h2>
          </div>
        </div>
        <ul className={`qd-list ${styles.risks}`}>
          <li>
            <strong>The target has moved before.</strong> On December 3 it was{" "}
            <a href={links.firstPlan}>March 31, 2027</a>. Two weeks later the
            Foundation{" "}
            <a href={links.announcement}>moved it forward to February</a>.
          </li>
          <li>
            <strong>8 KB may come after January.</strong> On December 22 the
            Agave team replaced its feature key with a placeholder and wrote
            that SIMD-0742{" "}
            <a href={links.placeholder}>“should wait two more releases”</a>. The
            January target has not changed, but the Foundation’s{" "}
            <a href="https://solana.com/upgrades/doubling-transaction-sizes">
              page on this upgrade
            </a>{" "}
            still lists activation as not scheduled.
          </li>
          <li>
            <strong>Space is tight without larger transactions.</strong> One
            ML-DSA-44 signer takes 3,734 bytes. At today’s limit of 4,096 bytes,
            that leaves 362 bytes for the rest of the transaction.
          </li>
          <li>
            <strong>The backup key registry is unfinished.</strong> Its{" "}
            <a href={links.registry}>repository</a> calls it a demo, and nothing
            in it has been audited.
          </li>
        </ul>
      </section>
    </>
  );
}
