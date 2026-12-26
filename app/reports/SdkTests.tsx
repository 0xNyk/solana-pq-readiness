import TableScroll from "../TableScroll";
import WireBoundaries from "./WireBoundaries";
import { source } from "../../lib/site";
import { validatorParsers } from "../../lib/parsers";
import wires from "../../compat/wires.json";
import results from "../../compat/results.json";

const formats = [
  { key: "v2", label: "V2 with ML-DSA-44" },
  { key: "v1", label: "V1" },
  { key: "v0", label: "V0" },
  { key: "legacy", label: "Legacy" },
] as const;
const formatOf = new Map(wires.map((w) => [w.transaction, w.format]));
const languages: Record<string, string> = {
  "solana-transaction": "Rust",
  "solana-go": "Go",
  solders: "Python",
  "Trust Wallet Core": "Rust, C++",
  sava: "Java",
  "web3-solana": "Kotlin",
  Solnet: "C#",
  ...validatorParsers,
  "Ledger Solana app": "Hardware wallet",
};
// These read transactions too, but apps do not build on them.
const notSdks = [...Object.keys(validatorParsers), "Ledger Solana app"];
type Test = Pick<
  (typeof results.tests)[number],
  "transaction" | "result" | "error"
>;
const required = new Map<string, string[]>(
  formats.map(({ key }) => [
    key,
    wires.filter((w) => w.format === key).map((w) => w.transaction),
  ]),
);
function complete(tests: Test[]) {
  const format = formatOf.get(tests[0]?.transaction);
  const expected = format ? required.get(format) : undefined;
  const observed = new Set(tests.map((t) => t.transaction));
  return (
    !!expected?.length &&
    tests.length === expected.length &&
    expected.every((id) => observed.has(id))
  );
}
const passes = (tests: Test[]) =>
  complete(tests) && tests.every((t) => t.result === "ok");
const testedAt = (test: { version: string; tested_at?: string }) =>
  test.tested_at ?? results.tested_at;
const all = [
  ...Map.groupBy(results.tests, (t) => t.sdk + "@" + t.version).values(),
].map((tests) => ({
  sdk: tests[0].sdk,
  version: tests[0].version,
  testedAt: testedAt(tests[0]),
  language: languages[tests[0].sdk] ?? "TypeScript",
  experimental: !/^\d+\.\d+\.\d+$/.test(tests[0].version),
  cells: formats.map(({ key }) =>
    tests.filter((t) => formatOf.get(t.transaction) === key),
  ),
}));
const projects = [
  ...Map.groupBy(results.projects, (t) => t.project).entries(),
].map(([project, tests]) => ({
  sdk: project,
  version: tests[0].version,
  testedAt: testedAt(tests[0]),
  language: tests[0].sdk,
  experimental: false,
  cells: formats.map(({ key }) =>
    tests.filter((t) => formatOf.get(t.transaction) === key),
  ),
}));
const readers = projects.filter((p) => passes(p.cells[0]));
const sdks = all.filter((s) => !notSdks.includes(s.sdk));
const others = all.filter((s) => notSdks.includes(s.sdk));
export const released = sdks
  .filter((s) => !s.experimental)
  .map((s) => ({ ...s, v2: passes(s.cells[0]) }));
const count = (list: typeof sdks, column: number) =>
  list.filter((s) => passes(s.cells[column])).length;
const v2 = wires.filter((w) => w.format === "v2");

function Cell({ tests }: { tests: Test[] }) {
  if (!tests.length) return <span>Untested</span>;
  if (!complete(tests)) return <span>Incomplete test set</span>;
  const failed = tests.find((t) => t.result !== "ok");
  if (!failed) return <span className="tag-mint">Works</span>;
  return (
    <>
      <span
        className={
          ["read only", "blind signing"].includes(failed.result)
            ? "tag-gold"
            : "tag-red"
        }
      >
        {failed.result === "read only"
          ? "Reads, cannot write"
          : failed.result === "cannot read"
            ? "Cannot read"
            : failed.result === "blind signing"
              ? "Blind signing only"
              : "Changes the bytes"}
      </span>
      {failed.error && (
        <small style={{ display: "block", overflowWrap: "anywhere" }}>
          {failed.error}
        </small>
      )}
    </>
  );
}

function Table({ label, rows }: { label: string; rows: typeof all }) {
  return (
    <TableScroll>
      <table className="replay-table" aria-label={label}>
        <thead>
          <tr>
            <th>Name</th>
            {formats.map((f) => (
              <th key={f.key}>{f.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.sdk + s.version}>
              <td
                style={{
                  whiteSpace: "normal",
                  overflowWrap: "anywhere",
                  minWidth: 125,
                }}
              >
                <strong>{s.sdk}</strong>
                <small style={{ display: "block" }}>
                  {s.language} · <span>{s.version}</span>
                </small>
                <small style={{ display: "block" }}>
                  Tested{" "}
                  <time style={{ whiteSpace: "nowrap" }} dateTime={s.testedAt}>
                    {s.testedAt.slice(0, 10)}
                  </time>
                </small>
              </td>
              {s.cells.map((tests, i) => (
                <td
                  key={formats[i].key}
                  className="test-result"
                  style={{ whiteSpace: "normal" }}
                >
                  <Cell tests={tests} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

export default function SdkTests() {
  return (
    <section
      id="sdk-tests"
      className="replay-section"
      aria-labelledby="sdk-tests-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">Pinned versions · Test dates in UTC</div>
          <h2 id="sdk-tests-heading">Which Solana SDKs can handle V2 today?</h2>
          <p className="sim-sub">
            Each SDK reads real finalized transactions and writes them back. A
            pass means the bytes match exactly. Some SDKs keep the original
            bytes, so for them this mainly tests reading. {count(released, 0)}{" "}
            of the {released.length} released SDKs we tested handle V2, and{" "}
            {count(released, 1)} handle V1. The experimental builds of Kit and
            web3.js handle both.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/tree/main/compat"}
          target="_blank"
          rel="noreferrer"
        >
          Run the tests
        </a>
      </div>
      <Table label="SDK support by transaction format" rows={sdks} />
      <p className="replay-footnote">
        The {v2.length} V2 transactions come from Edgenet and range from{" "}
        {Math.min(...v2.map((w) => w.bytes)).toLocaleString("en-US")} to{" "}
        {Math.max(...v2.map((w) => w.bytes)).toLocaleString("en-US")} B. The
        legacy one is also from Edgenet. V0 and V1 come from mainnet. Each of
        those three formats rests on one transaction. These tests cover encoding
        only. They do not test signing, wallets or RPC responses.
      </p>
      <p className="replay-footnote">
        Trust Wallet Core was built from source. The others are published
        packages. Solnet’s transaction class rebuilds a transaction from its
        instructions when it writes. That reordered the accounts of the V0
        transaction, so its signatures no longer matched.
      </p>
      <div className="replay-block">
        <div className="replay-block-head">
          <h3>Validators and hardware wallet</h3>
        </div>
        <Table label="Validator and hardware wallet support" rows={others} />
        <p className="replay-footnote">
          We compiled the transaction parsers of Firedancer, its Harmonic and
          FireBAM forks and Ledger’s Solana app from source. Agave reads
          incoming transactions with the published agave-transaction-view crate.
          The validator tests cover reading only. “Blind signing only” means the
          Ledger app reads the format but cannot show every instruction in this
          transaction. It refuses to sign unless blind signing is on, and that
          is off by default.
        </p>
      </div>
      <div className="replay-block" id="project-tests">
        <div className="replay-block-head">
          <h3>Projects tested through their own reader</h3>
        </div>
        <p className="sim-sub">
          {readers.length} of {projects.length} read every V2 transaction:{" "}
          {readers.map((p) => p.sdk).join(" and ")}.
        </p>
        <Table label="Project support by transaction format" rows={projects} />
        <p className="replay-footnote">
          Each test runs the code a project uses to decode raw transaction
          bytes. For services that need a full deployment, such as ShredStream,
          Chainlink and Carbon, we make the same decode call with the library
          version they lock. Where the code takes its bytes from a server or a
          wallet, a local stand-in supplied them. Some functions decode without
          returning the transaction, so they show “read only” and could not earn
          a pass. Solana Pay decoded the controls and then stopped at a
          signature check that rejects the key this release gives it. BitGo’s
          function refuses v0, so legacy is its only control. Surfpool refused
          V2 on size before decoding it. Validators use the exact parser version
          in their lockfile. apfitzge/agave is the Edgenet reference branch,
          which patches that parser to read V2. Validators, Explorer and
          Keystone only read. For Explorer we joined the decoded parts again and
          compared the bytes. Keystone signs messages, so it received them
          without signatures.
        </p>
      </div>
      <p className="replay-footnote">
        Jito’s packet codec reads and writes block engine packets. The Wallet
        Standard bridge passes decoded transactions to a local adapter that
        returns them unchanged. Neither test signs or sends transactions.
      </p>
      <p id="pay-control" className="replay-footnote">
        Solana Pay {results.merchants[0].version}. We supplied signed
        transactions through a local merchant response. The SDK could not decode{" "}
        {
          results.merchants.filter(
            (r) => r.format === "v2" && r.result === "cannot read",
          ).length
        }{" "}
        of {v2.length} V2 transactions. Legacy, v0 and v1 reached signature
        verification, where the library required an extractable public key. That
        shows its decoder ran, so the V2 result counts.
      </p>
      <WireBoundaries />
    </section>
  );
}
