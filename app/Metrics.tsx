import snapshot from "../data/scoreboard.json";
import { tierOf } from "../lib/audit";
import Icon from "./Icon";
const {
  grade_counts: g,
  check_stats: s,
  avg_score: average,
  star_weighted_avg_score: starAverage,
  source_only_summary: sourceOnly,
  total_repos: total,
} = snapshot;
const library = snapshot.repos.filter(
  (r) => "library_test" in r && r.library_test?.passed === 0,
).length;
const sourcePq = snapshot.repos.filter((r) => tierOf(r) === "SOURCE_PQ").length;
const strong = snapshot.repos.filter(
  (r) => tierOf(r) === "SOURCE_STRONG",
).length;
const sourcePartial = g.SOURCE - sourcePq - strong;
const noReader = snapshot.repos.filter((r) => "no_reader" in r).length;
const untested = snapshot.runtime_counts.UNTESTED - noReader - library;
const txPerfect = snapshot.repos.filter(
  (r) => !("source_only" in r) && r.score === 100,
).length;
function counts(stat: typeof s.off_curve) {
  return stat.fail_count + " failed · " + stat.partial_count + " partial";
}
const metrics = [
  {
    title: "Repositories audited",
    value: total,
    sub:
      total -
      sourceOnly.total +
      " transaction-handling · " +
      sourceOnly.total +
      " programs & tools (" +
      sourceOnly.clean_count +
      "/" +
      sourceOnly.total +
      " source clean · " +
      sourceOnly.pq_native_count +
      " PQ-native at 100/100)",
    links: [
      {
        label: "Track 1 (" + (total - sourceOnly.total) + ")",
        href: "/?track=runtime#repositories",
      },
      {
        label: "Track 2 (" + sourceOnly.total + ")",
        href: "/?track=source#repositories",
      },
    ],
    bars: {
      mint: ((g.BROAD + sourcePq) / total) * 100,
      gold: (g.MODERATE / total) * 100,
      blue: (strong / total) * 100,
      indigo: (sourcePartial / total) * 100,
      orange: (g.LIMITED / total) * 100,
      red: (g.MINIMAL / total) * 100,
    },
    path: "M5 3h14v18H5a3 3 0 0 1 0-6h14M5 3v12M9 7h6",
  },
  {
    title: "Transaction-handling avg",
    value: (
      <>
        {average}
        <span> / 100</span>
      </>
    ),
    sub:
      "Star-weighted " +
      starAverage +
      "/100 across " +
      (total - g.SOURCE) +
      " tested readers · " +
      snapshot.runtime_counts.PASSED +
      " V2 passed · " +
      snapshot.runtime_counts.FAILED +
      " failed · " +
      library +
      " library failed" +
      (untested ? " · " + untested + " not tested" : "") +
      (snapshot.runtime_counts.PARTIAL
        ? " · " + snapshot.runtime_counts.PARTIAL + " partial"
        : "") +
      " · " +
      txPerfect +
      " at 100/100",
    links: [
      {
        label: "Library blocked (" + library + ") →",
        href: "/?track=runtime&runtime=LIBRARY#repositories",
      },
    ],
    bars: {
      [average >= 80
        ? "mint"
        : average >= 50
          ? "gold"
          : average >= 25
            ? "orange"
            : "red"]: average,
    },
    path: "M3 18a10 10 0 1 1 18 0M12 14l5-6",
  },
  {
    title: "Off-curve ATA",
    value: s.off_curve.non_pass_pct + "%",
    sub: counts(s.off_curve),
    links: [
      {
        label: "Filter " + s.off_curve.fail_count + " failed →",
        href: "/?signal=off_curve&coverage=FAIL#repositories",
      },
    ],
    bars: { red: s.off_curve.non_pass_pct },
    path: "M8 5a5 5 0 1 0 0 10M16 9a5 5 0 1 1 0 10M8 12h8",
  },
  {
    title: "1,232 B size cap",
    value: s.wire_limit.fail_pct + "%",
    sub: s.wire_limit.fail_count + " hardcoded limits",
    links: [
      {
        label: "Filter " + s.wire_limit.fail_count + " failed →",
        href: "/?signal=wire_limit&coverage=FAIL#repositories",
      },
    ],
    bars: { orange: s.wire_limit.fail_pct },
    path: "M3 6h18v12H3zM7 6v5m5-5v3m5-3v5",
  },
  {
    title: "Legacy CU budget",
    value: s.txv2_config.non_pass_pct + "%",
    sub: counts(s.txv2_config),
    links: [
      {
        label: "Filter " + s.txv2_config.fail_count + " failed →",
        href: "/?signal=txv2_config&coverage=FAIL#repositories",
      },
    ],
    bars: { gold: s.txv2_config.non_pass_pct },
    path: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  },
];
export default function Metrics() {
  return (
    <section id="kpi-strip" aria-label="Audit summary metrics">
      {metrics.map((m) => (
        <article key={m.title}>
          <div className="flex">
            <Icon path={m.path} />
            {m.title}
          </div>
          <b>{m.value}</b>
          <div className="bar ticks">
            {Object.entries(m.bars).map(([color, width]) => (
              <i
                key={color}
                style={
                  {
                    width: width + "%",
                    "--c": "var(--" + color + ")",
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
          <small>{m.sub}</small>
          <div className="kpi-links">
            {m.links.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}
