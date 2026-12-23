import speed from "../../bench/results/epyc-9354.json";
import repeat from "../../bench/results/epyc-9354-repeat.json";
import native from "../../bench/results/epyc-9354-native.json";
import edited from "../../bench/results/avx2-keccak.json";
import search from "../../bench/results/epyc-9354-agreement.json";
import migration from "../../data/migration.json";
import { source } from "../../lib/site";
import styles from "../ValidatorSpeed.module.css";
import TableScroll from "../TableScroll";

type Run = Pick<typeof speed, "verify" | "check">;
const { physical_cores: half, logical_cores: all } = speed.machine;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const times = (n: number) => `${n.toFixed(n < 1 ? 2 : 1)}x`;
function rate(run: Run, path: string, threads: number, scheme = "ML-DSA-44") {
  return run.verify.rows.find(
    (r) => r.path === path && r.scheme === scheme && r.threads === threads,
  )!.per_second.median;
}
const ed = (threads: number) => rate(speed, "Agave", threads, "Ed25519");

const anza = "our copy, solana-ml-dsa";
const libcrux = "our copy, libcrux-ml-dsa";
const rows: {
  name: string;
  note: string;
  run: Run;
  path: string;
  scheme?: string;
}[] = [
  {
    name: "Ed25519",
    note: "The check Agave uses today",
    run: speed,
    path: "Agave",
    scheme: "Ed25519",
  },
  {
    name: "ML-DSA-44 in Agave’s pull request",
    note: "RustCrypto ml-dsa 0.1.3 with keccak 0.2.2",
    run: speed,
    path: "Agave",
  },
  {
    name: "Same check, newer hash library",
    note: "keccak 0.2.4, using AVX-512",
    run: edited,
    path: "Agave",
  },
  {
    name: "libcrux-ml-dsa 0.0.13",
    note: "Proposed in a pull request to Blueshift’s SDK",
    run: speed,
    path: libcrux,
  },
  {
    name: "aws-lc-rs 1.20.0",
    note: "Amazon’s library",
    run: speed,
    path: "our copy, aws-lc-rs",
  },
  {
    name: "solana-ml-dsa",
    note: "Anza’s draft, not merged or audited",
    run: speed,
    path: anza,
  },
];
const at = (row: (typeof rows)[number], threads: number) =>
  rate(row.run, row.path, threads, row.scheme);
const most = Math.max(...rows.map((r) => at(r, half)));
const agave = rate(speed, "Agave", half);
const spread = Math.max(
  ...speed.verify.rows.map((r, i) =>
    Math.abs(repeat.verify.rows[i].per_second.median / r.per_second.median - 1),
  ),
);

export default function ValidatorSpeed() {
  return (
    <section
      id="validator-speed"
      className="replay-section bench-section"
      aria-labelledby="validator-speed-heading"
    >
      <div className="replay-head">
        <div>
          <div className="sim-eyebrow">
            {half}-core AMD EPYC 9354 · {speed.measured_at}
          </div>
          <h2 id="validator-speed-heading">
            Can validators check ML-DSA-44 fast enough?
          </h2>
          <p className="sim-sub">
            The code in{" "}
            <a href="https://github.com/anza-xyz/agave-block-production/pull/131">
              Agave’s open pull request
            </a>{" "}
            checks {fmt(agave)} ML-DSA-44 transactions per second on {half}{" "}
            threads, about {Math.round((100 * agave) / ed(half))}% of its
            Ed25519 rate. The gap depends mostly on the library and its hash
            code. With{" "}
            <a href="https://github.com/anza-xyz/cryptography/pull/248">
              Anza’s draft ML-DSA library
            </a>
            , the same check ran {times(rate(speed, anza, half) / agave)} as
            fast and passed Ed25519. Even the slowest library checked over{" "}
            {Math.floor(
              agave / migration.observed.transactions_per_second / 10,
            ) * 10}{" "}
            times the {fmt(migration.observed.transactions_per_second)}{" "}
            transactions per second mainnet averaged.
          </p>
        </div>
        <a
          className="replay-repo-btn"
          href={source + "/tree/main/bench"}
          target="_blank"
          rel="noreferrer"
        >
          Benchmark code and data
        </a>
      </div>
      <TableScroll>
        <table
          className="replay-table bench-table"
          aria-label="Transactions checked per second by signature library"
        >
          <thead>
            <tr>
              <th>Signature check</th>
              <th className="num">1 thread</th>
              <th className="num">{half} threads</th>
              <th className="num">{all} threads</th>
              <th>Compared with Ed25519 on {half} threads</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <td>
                  <strong>{row.name}</strong>
                  <small className={styles.note}>{row.note}</small>
                </td>
                <td className="num">{fmt(at(row, 1))}</td>
                <td className="num">
                  <strong>{fmt(at(row, half))}</strong>
                </td>
                <td className="num">{fmt(at(row, all))}</td>
                <td>
                  <span className={styles.bar} aria-hidden="true">
                    <span
                      style={{ width: `${(100 * at(row, half)) / most}%` }}
                    />
                  </span>
                  {times(at(row, half) / ed(half))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="replay-footnote">
        <strong>Measured:</strong> whole signed transactions per second through
        the function Agave’s signature stage calls, including parsing. Agave
        gives this job half of the logical cores by default, which is {half}{" "}
        threads here. The last three rows run a copy of Agave’s check in which
        only the library changes. Receiving packets, removing duplicates and
        running transactions are left out, so these are not validator speeds.
        The test also doesn’t show what sending and storing larger transactions
        costs. Validators also check transactions that never reach a block, and
        the mainnet average leaves out votes. A second run differed by at most{" "}
        {(100 * spread).toFixed(1)}%.
      </p>
      <p className="replay-footnote">
        Build settings and CPU features change these results, most of all for
        libcrux. It reached {fmt(rate(native, libcrux, half))} on {half} threads
        when compiled for this exact CPU instead of the older level Agave
        targets, and Agave’s own ML-DSA-44 check reached{" "}
        {fmt(rate(native, "Agave", half))}. Anza’s library and keccak 0.2.4 both
        use AVX-512 instructions on this CPU. Limited to AVX2, which more
        servers have, Anza’s library reached {fmt(rate(edited, anza, half))}. We
        did not measure keccak 0.2.4 that way. The keccak 0.2.4 row and that
        AVX2 figure come from an{" "}
        <a href={source + "/tree/main/bench#the-edited-build"}>edited build</a>.
      </p>
      <p className="replay-footnote">
        Validators must also agree on which signatures are valid. All four
        ML-DSA-44 libraries gave the same answer on {fmt(search.cases)}{" "}
        generated signatures, about half of them built to break exactly one
        rule, and on {search.published_cases} published test cases. That is
        evidence, not proof. The pull requests to Agave’s block production
        repository, Anza’s cryptography library and{" "}
        <a href="https://github.com/blueshift-gg/solana-sdk/pull/3">
          Blueshift’s SDK
        </a>{" "}
        were all unmerged on December 23, 2026, and their speed can change.
      </p>
    </section>
  );
}
