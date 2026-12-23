import TableScroll from "../TableScroll";
import { source } from "../../lib/site";
import providers from "../../compat/providers/providers.json";
import wires from "../../compat/wires.json";
import results from "../../compat/results.json";

const formatOf = new Map(wires.map((w) => [w.transaction, w.format]));
const tested = [
  ...results.libraries,
  ...results.tests.map((t) => ({ ...t, library: t.sdk })),
];
// Kit re-exports @solana/transactions, so the Kit release with the same version stands for it.
const outcome = (name: string, version: string, format: string) => {
  const library = name === "@solana/transactions" ? "@solana/kit" : name;
  const rows = tested.filter(
    (t) =>
      t.library === library &&
      t.version === version &&
      formatOf.get(t.transaction) === format,
  );
  if (!rows.length)
    throw new Error(`${library} ${version} has no ${format} test`);
  const failed = rows.find((t) => t.result !== "ok");
  return !failed ? "Works" : failed.result === "read only" ? "Reads" : "No";
};
const tones: Record<string, string> = {
  Works: "tag-mint",
  Reads: "tag-gold",
  No: "tag-red",
};
const packages = providers.packages
  .filter((p) => p.libraries.length)
  .map((p) => ({
    ...p,
    libraries: p.libraries.map((l) => ({
      ...l,
      v1: outcome(l.name, l.version, "v1"),
      v2: outcome(l.name, l.version, "v2"),
    })),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));
const blocked = packages.filter((p) => p.libraries.some((l) => l.v1 === "No"));
const v2 = packages.filter((p) => p.libraries.every((l) => l.v2 === "Works"));
const stream = results.streams.filter((s) => s.format === "v1");

export default function ProviderTests() {
  return (
    <section
      id="provider-tests"
      className="replay-section"
      aria-labelledby="provider-tests-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            Fresh installs on {providers.resolved_at.slice(0, 10)} UTC
          </div>
          <h2 id="provider-tests-heading">
            Which provider SDKs can read V1 and V2?
          </h2>
          <p className="sim-sub">
            Most provider and app SDKs read transactions through Kit or web3.js,
            so the version they install decides what they can read.{" "}
            {blocked.length} of these {packages.length} bring in a version that
            cannot read V1, and {v2.length || "none"} can read V2.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/tree/main/compat/providers"}
          target="_blank"
          rel="noreferrer"
        >
          Run the tests
        </a>
      </div>
      <TableScroll>
        <table
          className="replay-table code-matrix"
          aria-label="V1 and V2 support in provider SDKs"
        >
          <thead>
            <tr>
              <th>Package and library</th>
              <th>V1</th>
              <th>V2</th>
            </tr>
          </thead>
          <tbody>
            {packages.map((p) => (
              <tr key={p.name}>
                <td>
                  <strong>{p.name}</strong>
                  <small>{p.version}</small>
                  {p.libraries.map((l) => (
                    <small key={l.name}>
                      {l.name.replace("@solana/", "")} {l.version}
                    </small>
                  ))}
                </td>
                {(["v1", "v2"] as const).map((format) => (
                  <td key={format}>
                    {p.libraries.map((l) => (
                      <span
                        key={l.name}
                        className={tones[l[format]]}
                        style={{ display: "table", marginBottom: 4 }}
                      >
                        {l[format]}
                      </span>
                    ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="replay-footnote">
        “Reads” means the library can read V1 but cannot write it. We ran the
        installed library, not the features each SDK builds on top. An app that
        installs a newer Kit or web3.js itself may get a different result.
        @privy-io/node, @jup-ag/api, @quicknode/sdk and helius-laserstream do
        not install either library, so they are not listed.
      </p>
      <p className="replay-footnote">
        Triton’s Yellowstone gRPC streams transactions in its own message
        format. Its converters returned all{" "}
        {stream.filter((s) => s.result === "ok").length} V1 transactions we sent
        through them unchanged. They cannot take V2, and{" "}
        <a
          href="https://github.com/rpcpool/yellowstone-grpc/blob/44272796e8475eefa5994e67ca19ddb0012d47f2/yellowstone-grpc-proto/proto/solana-storage.proto#L23"
          target="_blank"
          rel="noreferrer"
        >
          the message format
        </a>{" "}
        has no field for a signature type or an ML-DSA-44 public key. Helius
        LaserStream 2.1.0 uses the same transaction fields.
      </p>
    </section>
  );
}
