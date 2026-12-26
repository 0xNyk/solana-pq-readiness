import deployments from "../../data/validator-deployments.json";
import styles from "./Validators.module.css";

const data = deployments.deployment;
const date = (value?: string) => value?.slice(0, 10) ?? "Unknown date";

export default function Validators() {
  return (
    <section
      id="validators"
      className={styles.root}
      aria-labelledby="validators-heading"
    >
      <div className={styles.heading}>
        <div>
          <p>Operator evidence</p>
          <h2 id="validators-heading">Deployments and activation</h2>
        </div>
        <a href="/sync/#validator-upgrades">Full release tracker →</a>
      </div>
      <p className={styles.intro}>
        Compare the builds Edgenet reported with the source revisions SolPQ
        tested. Node counts describe this cluster only.
      </p>
      <div className={styles.grid}>
        <article>
          <small>Observed cluster</small>
          <strong>{data.cluster}</strong>
          <span>{data.node_count} nodes in the public record</span>
          <a href={data.source}>Published cluster record ↗</a>
        </article>
        <article>
          <small>Genesis</small>
          <code>{data.genesis_hash.slice(0, 12)}…</code>
          <span>Observed {date(data.observed_at)}</span>
          <a href="/sync/#payment-replay">Replay a recorded payment →</a>
        </article>
      </div>
      <div className={styles.builds}>
        <h3>Public build records</h3>
        {data.builds.map((build) => (
          <article key={build.commit}>
            <div>
              <span>{build.client}</span>
              <a href={build.source}>{build.repo}</a>
            </div>
            <code>{build.commit_short}</code>
            <span>{build.nodes} nodes</span>
            <small>
              {build.snapshot_relation}. Indexed source{" "}
              {build.indexed_commit_short ?? "not available"}.{" "}
              {build.indexed_parser
                ? `${build.indexed_parser.package} ${build.indexed_parser.version} read ${build.indexed_parser.passed}/${build.indexed_parser.fixtures} fixtures in the indexed snapshot.`
                : build.deployment_parser_relation}
            </small>
          </article>
        ))}
      </div>
      <div className={styles.activations}>
        <h3>Post-quantum upgrade state</h3>
        {data.activations.map((item) => (
          <article key={item.id}>
            <a
              href={
                item.feature_gate.observations?.[0]?.evidenceUrl ?? "/roadmap/"
              }
            >
              {item.id}
            </a>
            <div>
              <strong>{item.title}</strong>
              <span>
                {item.proposal_state} proposal ·{" "}
                {item.feature_gate.observations
                  ?.map((o) => o.cluster + " " + o.value + " · " + o.observedAt)
                  .join(", ") || "Activation unmeasured"}
              </span>
            </div>
            <small>
              {item.implementations
                .map(
                  (implementation) =>
                    `${implementation.client}: ${implementation.status}`,
                )
                .join(" · ") || "No implementation evidence recorded"}
            </small>
          </article>
        ))}
      </div>
      <p className={styles.note}>{data.limits[2]}</p>
    </section>
  );
}
