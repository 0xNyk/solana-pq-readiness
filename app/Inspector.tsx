"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  EDGENET_LIMIT,
  fromBase64,
  MODEL_LIMIT,
  rankPrice,
  readInput,
  rebuild,
  SCHEMES,
  structuralLimits,
  wireSize,
  type Rebuilt,
} from "../lib/inspect";
import {
  SCENARIOS,
  signerBalances,
  pqSigners,
  modeledSize,
  SCENARIO_LABELS,
} from "../replay/laserstream/src/scenarios";
import {
  bucket,
  savedRow,
  replayHref,
  type ReplayFilters,
} from "../lib/replayLinks";
import styles from "./Inspector.module.css";
import TableScroll from "./TableScroll";

const RPC = "https://solana-rpc.publicnode.com";
const fmt = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, word: string) =>
  `${fmt(n)} ${word}${n === 1 ? "" : "s"}`;

type Fetched = {
  transaction: string;
  preBalances: number[];
  postBalances: number[];
};
type Result = {
  tx: Rebuilt;
  balances?: ReturnType<typeof signerBalances>;
  source: string;
  signature?: string;
};

async function savedExample(signature: string) {
  try {
    const response = await fetch("/replay-examples.json");
    if (!response.ok) return undefined;
    const saved: Record<string, Fetched> = await response.json();
    return saved[signature];
  } catch {
    return undefined;
  }
}

async function fromRpc(signature: string, rpc: string): Promise<Fetched> {
  let body;
  try {
    const response = await fetch(rpc, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTransaction",
        params: [
          signature,
          {
            encoding: "base64",
            maxSupportedTransactionVersion: 1,
            commitment: "confirmed",
          },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    body = await response.json();
  } catch {
    throw new Error(
      "The RPC node did not answer. Try another node, or paste the transaction as base64.",
    );
  }
  if (body.error)
    throw new Error("The RPC node returned an error: " + body.error.message);
  if (!body.result)
    throw new Error(
      rpc === RPC
        ? "PublicNode does not have this transaction. It keeps about 30 hours of history, so use an RPC node with full history for older ones."
        : "This RPC node does not have the transaction.",
    );
  const { transaction, meta } = body.result;
  return {
    transaction: transaction[0],
    preBalances: meta?.preBalances ?? [],
    postBalances: meta?.postBalances ?? [],
  };
}

function verdict(tx: Rebuilt, bytes: number) {
  if (structuralLimits(tx).length)
    return { text: "Breaks a V2 limit at any size", tone: "tag-red" };
  if (bytes <= EDGENET_LIMIT) return { text: "Fits 8 KiB", tone: "tag-mint" };
  if (bytes <= MODEL_LIMIT) return { text: "Needs 12 KiB", tone: "tag-gold" };
  return { text: "Over 12 KiB", tone: "tag-red" };
}

function SignerScenarios({
  tx,
  balances,
  selected,
}: Result & { selected?: ReplayFilters["scenario"] }) {
  const scenarios = balances ? SCENARIOS : (["payer", "all"] as const);
  return (
    <section className={styles.scenarios} aria-labelledby="signer-heading">
      <h3 id="signer-heading">ML-DSA-44 signer scenarios</h3>
      <p>
        {balances
          ? "Compare which signers use ML-DSA-44. The remaining signers use Ed25519."
          : "This input lacks signer balances. Use a transaction signature to compare the three balance-based scenarios."}
      </p>
      <table aria-labelledby="signer-heading">
        <thead>
          <tr>
            <th>Scenario</th>
            <th>PQ keys</th>
            <th>Size</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {scenarios.map((key) => {
            const count = pqSigners(
              key,
              tx.signers,
              balances?.oneOff ?? 0,
              balances?.unfunded ?? 0,
            );
            const size = modeledSize(tx.messageBytes, count, tx.signers);
            const { text, tone } = verdict(tx, size);
            return (
              <tr
                key={key}
                aria-current={key === selected ? "true" : undefined}
              >
                <th scope="row">{SCENARIO_LABELS[key]}</th>
                <td>
                  {count} / {tx.signers}
                </td>
                <td>{fmt(size)} B</td>
                <td>
                  <span className={tone}>{text}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {balances && (
        <details>
          <summary>How the replay counts wallets</summary>
          <p>
            The model treats a signer that starts at zero SOL and gains funds as
            a newly created account. Wallets exclude those keys. Funded signers
            also exclude keys with zero SOL before and after the transaction.
            Sponsored keeps the payer on Ed25519 when another wallet can sign
            with ML-DSA-44. Otherwise the payer uses ML-DSA-44.
          </p>
        </details>
      )}
      <a href="#laserstream">Replay the saved transactions locally →</a>
    </section>
  );
}

function Reasons({ tx, created }: { tx: Rebuilt; created: number }) {
  const mldsa = SCHEMES[2];
  const bytes = wireSize(tx, mldsa.slot);
  const limits = structuralLimits(tx);
  const keys = tx.signers * mldsa.slot;
  const lead =
    bytes > EDGENET_LIMIT
      ? `With ML-DSA-44 on every signer, this transaction is ${fmt(bytes - EDGENET_LIMIT)} B over 8 KiB${bytes > MODEL_LIMIT ? ` and ${fmt(bytes - MODEL_LIMIT)} B over 12 KiB` : ""}.`
      : `With ML-DSA-44 on every signer, ${fmt(EDGENET_LIMIT - bytes)} B remain under 8 KiB.`;
  return (
    <ul className={styles.reasons}>
      <li>{lead}</li>
      <li>
        {plural(tx.signers, "signer")} at {fmt(mldsa.slot)} B each take{" "}
        {fmt(keys)} B, {Math.round((100 * keys) / bytes)}% of the total.
      </li>
      {tx.fromTables > 0 && (
        <li>
          V2 has no lookup tables, so {plural(tx.fromTables, "table account")}{" "}
          {tx.fromTables === 1 ? "moves" : "move"} into the message at 32 B
          each.
        </li>
      )}
      <li>
        Agave 5.0 ranks transactions by size as well as compute. With ML-DSA-44
        and the same compute limit, this one would have to pay the block
        producer {rankPrice(tx, mldsa.slot).toFixed(1)} times as much to keep
        its rank.{" "}
        <a href="/research/#post-quantum-fees">How we worked it out</a>
      </li>
      {limits.map(({ label, value, max }) => (
        <li key={label}>
          It has {value} {label}. V2 allows {max}, and a larger packet does not
          change that.
        </li>
      ))}
      {created > 0 && (
        <li>
          {plural(created, "signer")} only {created === 1 ? "signs" : "sign"} to
          create {created === 1 ? "its" : "their"} own account and could stay on
          Ed25519. That gives{" "}
          {fmt(wireSize(tx, mldsa.slot, tx.signers - created))} B.
        </li>
      )}
    </ul>
  );
}

function ShareLink({ path }: { path: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state === "manual") {
      field.current?.focus();
      field.current?.select();
    }
    if (state !== "copied") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + path);
      setState("copied");
    } catch {
      setState("manual");
    }
  }
  return state === "manual" ? (
    <div className={styles.manual}>
      <span role="status">Copy this transaction link manually.</span>
      <input
        ref={field}
        aria-label="Transaction link"
        readOnly
        value={location.origin + path}
        onClick={(event) => event.currentTarget.select()}
      />
    </div>
  ) : (
    <button type="button" aria-live="polite" onClick={copy}>
      {state === "copied" ? "Copied" : "Copy link"}
    </button>
  );
}

export default function Inspector({
  sample,
  filters,
}: {
  sample: string;
  filters: ReplayFilters;
}) {
  const [input, setInput] = useState("");
  const [rpc, setRpc] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result>();
  const latest = useRef(0);

  const inspect = useCallback(async (text: string, node: string) => {
    const run = ++latest.current;
    const initialSearch = location.search;
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const { signature, raw } = readInput(text);
      let next: Result;
      if (raw) next = { tx: rebuild(raw), source: "Pasted bytes" };
      else {
        const indexed = savedRow(signature);
        const saved = indexed ? await savedExample(signature) : undefined;
        if (run !== latest.current) return;
        if (!saved && indexed && !node)
          throw new Error(
            "Couldn’t load the saved transaction. Select Check size to retry.",
          );
        if (!saved && node && !/^https?:\/\/\S+$/.test(node))
          throw new Error("Enter the RPC address as a full https:// URL.");
        const found = saved ?? (await fromRpc(signature, node || RPC));
        const tx = rebuild(fromBase64(found.transaction));
        next = {
          tx,
          balances: signerBalances(
            tx.signers,
            found.preBalances,
            found.postBalances,
          ),
          source: saved
            ? "Saved with the mainnet sample"
            : "Fetched from " + new URL(node || RPC).host,
          signature,
        };
      }
      if (run !== latest.current) return;
      setResult(next);
      // A newer replay filter or history entry owns the query string.
      if (location.search !== initialSearch) return;
      const url = new URL(location.href);
      // A pasted transaction may be unsent, so only signatures go in the address.
      if (next.signature) url.searchParams.set("sig", next.signature);
      else url.searchParams.delete("sig");
      history.replaceState(history.state, "", url);
    } catch (problem) {
      if (run === latest.current)
        setError(
          problem instanceof Error
            ? problem.message
            : "This transaction could not be read.",
        );
    } finally {
      if (run === latest.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const shared = new URLSearchParams(location.search).get("sig");
    if (!shared) return;
    setInput(shared);
    inspect(shared, "");
  }, [inspect]);

  const row = result?.signature && savedRow(result.signature);
  const matches =
    row &&
    (!filters.program ||
      row.programs.some((name) => name === filters.program)) &&
    (!filters.fit || bucket(row.sizes[filters.scenario]) === filters.fit);
  const sharePath =
    result?.signature &&
    (matches
      ? replayHref(filters, result.signature)
      : "/transactions/?sig=" + result.signature + "#inspector");

  return (
    <section
      id="inspector"
      className="sim-section"
      aria-labelledby="inspector-heading"
    >
      <div className="sim-head">
        <div>
          <h2 id="inspector-heading">Will your transaction fit?</h2>
          <p className="sim-sub">
            Paste a mainnet signature or a base64 transaction. We rebuild it as
            V2 in your browser and show its exact size with each signature
            scheme.
          </p>
        </div>
      </div>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          inspect(input, rpc.trim());
        }}
      >
        <label htmlFor="inspect-input">Signature or base64 transaction</label>
        <div className={styles.row}>
          <textarea
            id="inspect-input"
            rows={2}
            spellCheck={false}
            autoComplete="off"
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              latest.current++;
              setBusy(false);
              setResult(undefined);
              setError("");
              const url = new URL(location.href);
              if (url.searchParams.has("sig")) {
                url.searchParams.delete("sig");
                history.replaceState(history.state, "", url);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form!.requestSubmit();
              }
            }}
          />
          <button type="submit" disabled={busy}>
            {busy ? "Checking…" : "Check size"}
          </button>
        </div>
        <div className={styles.hint}>
          <button
            type="button"
            onClick={() => {
              setInput(sample);
              inspect(sample, "");
            }}
          >
            Try a Jupiter swap from our sample
          </button>
          <details>
            <summary>Use another RPC node</summary>
            <label htmlFor="inspect-rpc">RPC address</label>
            <input
              id="inspect-rpc"
              type="url"
              placeholder="https://"
              spellCheck={false}
              autoComplete="off"
              value={rpc}
              onChange={(event) => setRpc(event.target.value)}
            />
          </details>
        </div>
        <p className={styles.privacy}>
          Saved examples load from SolPQ. Other signatures go to PublicNode or
          your chosen RPC node. Pasted transaction bytes stay in your browser.
        </p>
      </form>
      <div aria-live="polite">
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {result && (
          <div className={styles.result} data-testid="inspection">
            <div className={styles.facts}>
              <span>
                {result.tx.format}, {fmt(result.tx.originalBytes)} B today
              </span>
              <span>{plural(result.tx.signers, "signer")}</span>
              <span>{plural(result.tx.accounts, "account")}</span>
              <span>{plural(result.tx.instructions, "instruction")}</span>
              <span>{result.source}</span>
              {matches && (
                <a className={styles.back} href={replayHref(filters)}>
                  Back to saved replay
                </a>
              )}
              {sharePath && <ShareLink key={sharePath} path={sharePath} />}
            </div>
            <TableScroll>
              <table
                className="replay-table"
                aria-label="Size of this transaction as V2"
                style={{ minWidth: 0 }}
              >
                <thead>
                  <tr>
                    <th>Signatures</th>
                    <th className="num">Every signer</th>
                    <th>Result</th>
                    <th className="num">Fee payer only</th>
                  </tr>
                </thead>
                <tbody>
                  {SCHEMES.map(({ key, name, slot }) => {
                    const bytes = wireSize(result.tx, slot);
                    const { text, tone } = verdict(result.tx, bytes);
                    return (
                      <tr key={key}>
                        <td>
                          <strong>{name}</strong>
                        </td>
                        <td className="num">{fmt(bytes)} B</td>
                        <td>
                          <span className={tone}>{text}</span>
                        </td>
                        <td className="num">
                          {fmt(wireSize(result.tx, slot, 1))} B
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableScroll>
            <SignerScenarios
              {...result}
              selected={matches ? filters.scenario : undefined}
            />
            <Reasons tx={result.tx} created={result.balances?.oneOff ?? 0} />
          </div>
        )}
      </div>
      <p className="replay-footnote">
        V2 is not active on mainnet. Edgenet accepts ML-DSA-44 up to 8,192 B.
        FN-DSA-512 sizes assume the same slot format, and 12,288 B is a roadmap
        target. We measure size only, so a transaction that fits can still fail
        to run.
      </p>
    </section>
  );
}
