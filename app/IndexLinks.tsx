import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import type { IndexKind } from "../lib/audit";

export default function IndexLinks({ active }: { active: IndexKind }) {
  return (
    <div
      className="index-links"
      role="navigation"
      aria-label="Readiness indexes"
    >
      <a href="/" aria-current={active === "pq" ? "page" : undefined}>
        Post-quantum <b>{pq.avg_score}</b>
      </a>
      <a
        href="/constellation/"
        aria-current={active === "constellation" ? "page" : undefined}
      >
        Constellation <b>{constellation.avg_score}</b>
      </a>
    </div>
  );
}
