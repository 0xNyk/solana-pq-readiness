import TableScroll from "../TableScroll";
import { source } from "../../lib/site";
import invalid from "../../compat/invalid.json";
import results from "../../compat/results.json";

type Row = (typeof results.invalid)[number];
const kinds = new Map(
  invalid.vectors.map((v) => [v.format + v.name, v.kind] as const),
);
const kindOf = (r: Row) => kinds.get(r.format + r.vector)!;
const tests = [
  ...Map.groupBy(
    results.invalid,
    (r) => `${r.sdk}@${r.version} ${r.format}`,
  ).values(),
]
  .map((rows) => {
    const valid = rows.filter((r) => kindOf(r) === "valid");
    const bad = rows.filter((r) => kindOf(r) !== "valid");
    // web3.js 1.x reads V1 but writes none, so a write error there says nothing about the transaction.
    const writes = valid.some((r) => r.refused_by === "nothing");
    const passed = bad.filter(
      (r) =>
        ["nothing", "changed"].includes(r.refused_by) ||
        (r.refused_by === "write" && !writes),
    );
    const refused = (kind: string) => {
      const all = bad.filter((r) => kindOf(r) === kind);
      return `${all.filter((r) => !passed.includes(r)).length}/${all.length}`;
    };
    return {
      sdk: rows[0].sdk,
      version: rows[0].version,
      format: rows[0].format,
      blind: rows.some((r) => r.refused_by === "blind"),
      reads: valid.some((r) => r.refused_by !== "read"),
      writes,
      total: bad.length,
      malformed: refused("bytes"),
      rules: refused("rules"),
      passed,
      wrong: writes ? valid.filter((r) => r.refused_by !== "nothing") : [],
    };
  })
  .filter((t) => t.reads)
  .sort(
    (a, b) =>
      b.format.localeCompare(a.format) || a.passed.length - b.passed.length,
  );
const bad = invalid.vectors.filter((v) => v.kind !== "valid");
const valid = invalid.vectors.length - bad.length;
const best = tests
  .filter((t) => t.format === "v1")
  .reduce((a, b) => (b.passed.length < a.passed.length ? b : a));

export default function InvalidTests() {
  return (
    <section
      id="invalid-tests"
      className="replay-section"
      aria-labelledby="invalid-tests-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            Checked on Edgenet {invalid.tested_at.slice(0, 10)} UTC · Agave{" "}
            {invalid.node}
          </div>
          <h2 id="invalid-tests-heading">
            Which SDKs catch an invalid transaction?
          </h2>
          <p className="sim-sub">
            We signed {bad.length} V1 and V2 transactions that each break one
            rule. An Edgenet node refused all of them and accepted {valid} valid
            ones, most of them exactly at a limit. {best.sdk} catches the most
            V1 cases, {best.total - best.passed.length} of {best.total}.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/blob/main/compat/invalid.json"}
          target="_blank"
          rel="noreferrer"
        >
          Transactions
        </a>
      </div>
      <TableScroll>
        <table
          className="replay-table code-matrix"
          aria-label="Invalid transactions refused by each SDK"
        >
          <thead>
            <tr>
              <th>SDK</th>
              <th>Invalid transactions refused</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((t) => (
              <tr key={t.sdk + t.version + t.format}>
                <td>
                  <strong>{t.sdk}</strong>
                  <small>
                    {t.format.toUpperCase()} · {t.version}
                  </small>
                </td>
                <td>
                  <strong>
                    {t.total - t.passed.length} of {t.total}
                  </strong>
                  <small>Malformed: {t.malformed}</small>
                  <small>Rule broken: {t.rules}</small>
                  {t.wrong.map((r) => (
                    <small key={r.vector}>
                      {t.blind ? "Cannot show" : "Also refuses"} a valid one:{" "}
                      {r.vector}
                    </small>
                  ))}
                  <details>
                    <summary>Lets {t.passed.length} through</summary>
                    <ul>
                      {t.passed.map((r) => (
                        <li key={r.vector}>
                          {r.vector}
                          {t.writes &&
                            r.refused_by === "changed" &&
                            " (dropped)"}
                        </li>
                      ))}
                    </ul>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="replay-footnote">
        These transactions cannot land on Edgenet today, so an SDK that lets one
        through only delays the error. Misreading one matters more: when an
        unknown config bit is set in a V1 transaction, Kit shows the wrong
        program for the instruction. We used each SDK’s reader and its own
        validator where it has one. The Rust crate leaves size, heap, duplicate
        accounts and the limits on accounts, instructions and signatures to the
        node. Kit 8.7.0, sava, Firedancer and its forks still apply the V1 limit
        of 4,096 bytes from SIMD-0385, while Edgenet accepts 8,192. SDKs that
        cannot read a format are left out. For the validators we ran only the
        parser. Agave and Firedancer apply further V1 limits later. The Ledger
        app counts as refusing when it falls back to blind signing. It sees only
        the message, so we cut or added the byte there.
      </p>
    </section>
  );
}
