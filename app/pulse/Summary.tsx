import Badge from "./Badge";
import { pulse } from "../../lib/pulse";
import s from "./pulse.module.css";
export default function Summary() {
  const latest = pulse.events[0];
  return (
    <>
      <aside className={s.strip} aria-label="Latest published update">
        <a href="/pulse/">
          <svg width="32" height="22" aria-hidden="true" viewBox="0 0 36 22">
            <path
              d="M1 11h8l4-8 6 16 5-12 3 4h8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>{" "}
          Pulse
        </a>
        {latest && (
          <a className={s.headline} href={"/pulse/#" + latest.id.split("#")[1]}>
            <time dateTime={latest.at}>{latest.at.slice(0, 10)} UTC</time>
            {latest.title}
          </a>
        )}
        <a className={s.all} href="/pulse/">
          All updates →
        </a>
      </aside>
      <Badge />
    </>
  );
}
