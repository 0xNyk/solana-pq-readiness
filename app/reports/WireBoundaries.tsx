import profile from "../../compat/boundaries.json";
import { source } from "../../lib/site";

const builds = Array.from(
  Map.groupBy(profile.tests, (row) => row.sdk + "@" + row.version).values(),
);
const outcomes: Record<string, string> = {
  exact: "Exact",
  read: "Read failed",
  check: "Size refused",
  write: "Write failed",
  changed: "Bytes changed",
  "wrong format": "Wrong format",
};

export default function WireBoundaries() {
  return (
    <div id="wire-boundaries" className="replay-block">
      <div className="replay-block-head">
        <h3>Can SDKs round-trip a 12 KiB V2 transaction?</h3>
        <a
          className="replay-repo-btn"
          href={source + "/raw/main/compat/boundaries.json"}
        >
          Download results
        </a>
      </div>
      <p className="sim-sub">
        We ran {profile.tests.length} offline checks on{" "}
        {profile.tested_at.slice(0, 10)} UTC. Each column tests a signed
        ML-DSA-44 transaction one byte below, at or one byte above a size limit.
        The second row for each build uses three signers.
      </p>
      <div className="replay-table-wrap">
        <table className="replay-table" aria-label="Signed V2 size boundaries">
          <thead>
            <tr>
              <th>JavaScript build</th>
              <th>Signers</th>
              {[8191, 8192, 8193, 12287, 12288, 12289].map((size) => (
                <th key={size}>{size.toLocaleString("en-US")} B</th>
              ))}
            </tr>
          </thead>
          {builds.map((rows) => (
            <tbody key={rows[0].sdk + rows[0].version}>
              {[1, 3].map((n) => (
                <tr key={n}>
                  {n === 1 && (
                    <th
                      rowSpan={2}
                      scope="rowgroup"
                      style={{
                        whiteSpace: "normal",
                        overflowWrap: "anywhere",
                        minWidth: 155,
                      }}
                    >
                      {rows[0].sdk}
                      <small style={{ display: "block" }}>
                        {rows[0].version}
                      </small>
                    </th>
                  )}
                  <th scope="row">{n}</th>
                  {n === 3 && (
                    <td colSpan={3}>Signatures alone exceed 8 KiB</td>
                  )}
                  {rows
                    .filter((r) => r.signers === n)
                    .sort((a, b) => a.bytes - b.bytes)
                    .map((r) => (
                      <td
                        key={r.bytes}
                        className={
                          r.boundary === "exact" ? "tag-mint" : undefined
                        }
                      >
                        {outcomes[r.boundary] ?? r.boundary}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="replay-footnote">
        Exact means the SDK identified V2, passed its size check where available
        and returned identical bytes. Wrong format means the decoder returned
        another transaction version. Refusal above 8,192 B is consistent with
        the Edgenet limit. The{" "}
        <a href={source + "/blob/main/compat/js/boundaries.mjs"}>
          synthetic fixtures
        </a>{" "}
        use a dummy blockhash and never reach a validator. These results do not
        affect repository scores.
      </p>
    </div>
  );
}
