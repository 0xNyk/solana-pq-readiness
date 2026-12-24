import { Fragment } from "react";
import manifest from "../../data/benchmarks.json";
import { source } from "../../lib/site";
import TableScroll from "../TableScroll";

const kinds: Record<string, { label: string; tag: string }> = {
  measured: { label: "Measured", tag: "tag-mint" },
  modeled: { label: "Modeled", tag: "tag-gold" },
  exact: { label: "Calculated", tag: "tag-neutral" },
};
const figures = manifest.benchmarks.reduce((n, b) => n + b.figures.length, 0);

export default function BenchmarkIndex() {
  return (
    <section
      id="benchmark-index"
      className="replay-section bench-section"
      aria-labelledby="benchmark-index-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            {manifest.benchmarks.length} benchmarks with raw files
          </div>
          <h2 id="benchmark-index-heading">
            Benchmarks with published raw data
          </h2>
          <p className="sim-sub">
            The author of this index ran these benchmarks. A script compares all{" "}
            {figures} figures below with the raw results at a fixed commit.
            Measured figures come from a run, modeled ones from a simulation and
            calculated ones from measured sizes. None of them affects a score.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/blob/main/data/benchmarks.json"}
          target="_blank"
          rel="noreferrer"
        >
          Benchmark data
        </a>
      </div>
      <TableScroll>
        <table
          className="replay-table bench-table"
          aria-label="Benchmarks and raw results"
          style={{ minWidth: 0 }}
        >
          <thead>
            <tr>
              <th>Figure</th>
              <th className="num">Result</th>
              <th>Kind</th>
            </tr>
          </thead>
          {manifest.benchmarks.map((b) => (
            <tbody key={b.id}>
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={3}
                  style={{ whiteSpace: "normal" }}
                >
                  {b.section ? (
                    <a href={"#" + b.section}>{b.title}</a>
                  ) : (
                    b.title
                  )}
                  <small style={{ display: "block" }}>
                    {b.date} · {b.environment} ·{" "}
                    {b.raw.map((r, i) => (
                      <Fragment key={r.file}>
                        {i > 0 && " · "}
                        <a
                          href={`https://github.com/${r.repo}/blob/${r.commit}/${r.file}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {b.raw.length > 1
                            ? r.file.split("/").pop()
                            : "Raw results"}{" "}
                          at {r.commit.slice(0, 8)}
                        </a>
                      </Fragment>
                    ))}
                  </small>
                </th>
              </tr>
              {b.figures.map((f) => (
                <tr key={f.label}>
                  <td style={{ whiteSpace: "normal", minWidth: 110 }}>
                    {f.label}
                  </td>
                  <td className="num">
                    <strong>{f.value}</strong>
                  </td>
                  <td>
                    <span className={kinds[f.kind].tag}>
                      {kinds[f.kind].label}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </TableScroll>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>Tests you can rerun from this repository</h3>
        </div>
        <ul className="replay-footnote">
          {manifest.local.map((t) => (
            <li key={t.id}>
              <a href={t.href}>{t.title}</a>: <code>{t.command}</code>
            </li>
          ))}
        </ul>
      </div>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>What has not been measured</h3>
        </div>
        <ul className="replay-footnote">
          {manifest.gaps.map((g) => (
            <li key={g.area}>
              <strong>{g.area}.</strong> {g.missing}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
