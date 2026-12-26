import {
  nykTelegram,
  vardekReadiness,
  vardekSampleReport,
  vardekX,
} from "../lib/site";
import styles from "./SprintInvite.module.css";

export default function SprintInvite() {
  return (
    <section
      id="private-repo-sprint"
      className={styles.invite}
      aria-labelledby="private-repo-sprint-heading"
    >
      <div>
        <p className={styles.kicker}>Private repositories</p>
        <h2 id="private-repo-sprint-heading">
          Need a private-repo TxV2 and PQ readiness audit?
        </h2>
        <p>
          Replay your protocol's real mainnet transactions under 8 KiB and 12
          KiB with ML-DSA-44. Pinpoint wire, ALT and signer breakages, ship
          patches and CI regression tests, and get verified on solpq.xyz.
        </p>
        <p className={styles.sample}>
          Public sample from this index:{" "}
          <a href={vardekSampleReport}>Squads v4 diagnostic</a>
        </p>
      </div>
      <div className={styles.actions}>
        <a className={styles.primary} href={vardekReadiness}>
          Readiness sprint
        </a>
        <a href={nykTelegram}>Telegram</a>
        <a href={vardekX}>@vardek_xyz</a>
      </div>
    </section>
  );
}
