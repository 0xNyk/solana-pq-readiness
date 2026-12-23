import TableScroll from "../TableScroll";
import { source } from "../../lib/site";
import matrix from "../../compat/matrix.json";

type Evidence = {
  test?: string;
  npm?: string;
  repo?: string;
  commit?: string;
  file?: string;
  line?: number;
};
type Cell = { status: string; tone: string; evidence: Evidence[] } | null;
type Table = {
  columns: string[];
  rows: { name: string; version: string; cells: Cell[] }[];
};
const tones: Record<string, string | undefined> = {
  ok: "tag-mint",
  warn: "tag-gold",
  bad: "tag-red",
};
// Several tests share one results file, so they need one link.
const links = (evidence: Evidence[]) => [
  ...new Map(
    evidence.map((e) =>
      e.test
        ? ["Test", source + "/blob/main/compat/results.json"]
        : [
            `${e.file!.split("/").pop()}:${e.line}`,
            e.npm
              ? `https://app.unpkg.com/${e.npm}/files/${e.file}#L${e.line}`
              : `https://github.com/${e.repo}/blob/${e.commit}/${e.file}#L${e.line}`,
          ],
    ) as [string, string][],
  ),
];

function Matrix({ label, table }: { label: string; table: Table }) {
  return (
    <div className="replay-block">
      <div className="replay-block-head">
        <h3>{label}</h3>
      </div>
      <TableScroll>
        <table
          className={
            "replay-table code-matrix" +
            (table.columns.length > 2 ? " is-wide" : "")
          }
          aria-label={label}
        >
          <thead>
            <tr>
              <th>Package</th>
              {table.columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.name + row.version}>
                <td>
                  <strong>{row.name}</strong>
                  <small>{row.version}</small>
                </td>
                {row.cells.map((cell, i) => (
                  <td key={table.columns[i]}>
                    {cell ? (
                      <>
                        <span className={tones[cell.tone]}>{cell.status}</span>
                        {links(cell.evidence).map(([label, href]) => (
                          <small key={label}>
                            <a href={href} target="_blank" rel="noreferrer">
                              {label}
                            </a>
                          </small>
                        ))}
                      </>
                    ) : (
                      <span className="code-matrix-none">Not checked</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </div>
  );
}

export default function CodeMatrix() {
  return (
    <section
      id="code-matrix"
      className="replay-section"
      aria-labelledby="code-matrix-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            Pinned releases and commits · December 23, 2026 UTC
          </div>
          <h2 id="code-matrix-heading">
            What has to change in SDKs and wallets?
          </h2>
          <p className="sim-sub">
            Each result links to a test or to the exact line of code it comes
            from. A V2 transaction can hold ML-DSA-44 signatures of 2,420 B and
            up to 8,192 B in total under SIMD-0742, so code that fixes a
            signature at 64 B or a transaction at 4,096 B needs an update.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/blob/main/compat/matrix.json"}
          target="_blank"
          rel="noreferrer"
        >
          Data and checker
        </a>
      </div>
      <Matrix label="SDKs" table={matrix.sdks as Table} />
      <p className="replay-footnote">
        V1 and V2 allow 64 accounts. “Builds 65” means the SDK returns a V1
        message over that limit without an error, so the caller has to check.
        solders wraps the Rust crates. The Anchor TypeScript package comes from{" "}
        <a
          href="https://github.com/otter-sec/anchor"
          target="_blank"
          rel="noreferrer"
        >
          otter-sec/anchor
        </a>
        , where the main Anchor repository now lives.
      </p>
      <Matrix label="Wallets and signers" table={matrix.wallets as Table} />
      <p className="replay-footnote">
        These results cover published packages, firmware source and interfaces.
        We did not test the closed-source wallet apps.
      </p>
      <Matrix label="Token accounts" table={matrix.tokens as Table} />
      <p className="replay-footnote">
        The address of an ML-DSA-44 wallet is derived like a program address, so
        it is never on the Ed25519 curve. Helpers that refuse such owners stop
        these wallets from finding their own token accounts.
      </p>
    </section>
  );
}
