import Badge from "./Badge";
import { pulse } from "../../lib/pulse";
import s from "./pulse.module.css";
export default function Summary() {
  const changes = pulse.events.filter((e) => e.category === "readiness").length;
  return (
    <>
      <a className={s.strip} href="/pulse/">
        <svg width="36" height="22" aria-hidden="true" viewBox="0 0 36 22">
          <path
            d="M1 11h8l4-8 6 16 5-12 3 4h8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        <strong>Pulse</strong>
        <span>
          {changes} readiness {changes === 1 ? "change" : "changes"} ·{" "}
          {pulse.unchanged} unchanged retests
        </span>
        <small>{pulse.snapshots.readiness.slice(0, 10)} UTC</small>
        <b>All updates →</b>
      </a>
      <Badge />
    </>
  );
}
