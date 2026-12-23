"use client";
import { useState } from "react";
import { MAX_TX_V2_SIZE } from "../../lib/sdk/constants";
import type { generate, inspect, signIn } from "./operations";
type Result<T extends (...args: never[]) => unknown> = Awaited<ReturnType<T>>;
function Status({
  id,
  ok,
  children,
}: {
  id: string;
  ok?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      id={id}
      role="status"
      className={"status " + (ok === undefined ? "" : ok ? "ok" : "err")}
    >
      {children}
    </div>
  );
}
export default function Workbench() {
  const [session, setSession] = useState<
    Result<typeof generate> & { operations: typeof import("./operations") }
  >();
  const [signin, setSignin] = useState<Result<typeof signIn>>();
  const [tamper, setTamper] =
    useState<ReturnType<Result<typeof signIn>["testTamper"]>>();
  const [transaction, setTransaction] = useState<Result<typeof inspect>>();
  const [legacy, setLegacy] = useState("");
  const [includeEd, setIncludeEd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(
        "Operation failed. Use HTTPS or localhost and try generating a new wallet.",
      );
    } finally {
      setBusy(false);
    }
  }
  function create() {
    run(async () => {
      const operations = await import("./operations");
      setSession({ ...(await operations.generate()), operations });
      setSignin(undefined);
      setTamper(undefined);
      setTransaction(undefined);
      setLegacy("");
    });
  }
  function legacyCheck() {
    if (!session) return;
    try {
      session.operations.testLegacy(session);
      setLegacy("Unexpected success");
    } catch (e) {
      setLegacy(e instanceof Error ? e.message : "Legacy derivation rejected");
    }
  }
  const disabled = !session || busy;
  const account = session?.pqAccount;
  return (
    <div className="grid" aria-busy={busy}>
      {error && <p role="alert">{error}</p>}
      <section id="wallet" className="card">
        <h2>
          1. ML-DSA-44 Keypair &amp; Off-Curve PDA{" "}
          <span className="step-num">@solana/wallet-standard-pq</span>
        </h2>
        <div className="actions">
          <button id="btn-keygen" disabled={busy} onClick={create}>
            {busy && !session
              ? "Generating wallet…"
              : session
                ? "Generate a new wallet"
                : "Generate ML-DSA-44 Wallet"}
          </button>
        </div>
        {session && (
          <p className="wallet-note">
            Generating another wallet clears the current signatures and
            transaction.
          </p>
        )}
        <div className="kv">
          <div className="k">Solana Address</div>
          <div className="v" id="pq-address">
            {account?.address ?? "(click Generate)"}
          </div>
          <div className="k">Canonical Bump</div>
          <div className="v" id="pq-bump">
            {account?.bump ?? "-"}
          </div>
          <div className="k">Public Key</div>
          <div className="v" id="pq-pk-len">
            {account
              ? account.publicKey.length + " bytes (FIPS 204 ML-DSA-44)"
              : "-"}
          </div>
          <div className="k">Off-Curve PDA</div>
          <div className="v" id="pq-offcurve">
            {session
              ? session.offCurve
                ? "YES (System Program PDA)"
                : "NO"
              : "-"}
          </div>
          <div className="k">Browser Keygen</div>
          <div className="v" id="pq-keygen-ms">
            {session ? session.elapsed.toFixed(2) + " ms" : "-"}
          </div>
        </div>
      </section>
      <section id="ata" className="card">
        <h2>
          2. Off-Curve ATA Derivation{" "}
          <span className="step-num">@solana/anchor-pq</span>
        </h2>
        <div className="actions">
          <button
            id="btn-ata-legacy"
            className="danger"
            disabled={disabled}
            onClick={legacyCheck}
          >
            Test Legacy allowOwnerOffCurve=false
          </button>
        </div>
        <div className="kv">
          <div className="k">SPL Token ATA</div>
          <div className="v" id="ata-spl">
            {session
              ? session.splAta.address + " (bump " + session.splAta.bump + ")"
              : "-"}
          </div>
          <div className="k">Token-2022 ATA</div>
          <div className="v" id="ata-t22">
            {session
              ? session.t22Ata.address + " (bump " + session.t22Ata.bump + ")"
              : "-"}
          </div>
        </div>
        <Status id="ata-status" ok={session && !legacy}>
          {legacy ||
            (session
              ? "Off-curve ATA derivation succeeded (allowOwnerOffCurve = true)"
              : "Waiting for keypair…")}
        </Status>
      </section>
      <section id="sign-in" className="card full">
        <h2>
          3. Post-Quantum Sign-In With Solana (SIWS-PQ){" "}
          <span className="step-num">@solana/siws-pq</span>
        </h2>
        <div className="actions">
          <button
            id="btn-siws"
            disabled={disabled}
            onClick={() =>
              session &&
              run(async () => {
                setTamper(undefined);
                setSignin(await session.operations.signIn(session));
              })
            }
          >
            Sign &amp; Verify SIWS-PQ
          </button>
          <button
            id="btn-siws-tamper"
            className="danger"
            disabled={!signin || busy}
            onClick={() => setTamper(signin?.testTamper())}
          >
            Simulate Message Tamper
          </button>
        </div>
        <Status id="siws-status" ok={tamper?.valid ?? signin?.result.valid}>
          {tamper
            ? tamper.valid
              ? "UNEXPECTED PASS"
              : "TAMPER REJECTED: " + tamper.reason
            : signin
              ? signin.result.valid
                ? "VERIFIED: SIWS-PQ signature and address verified"
                : "REJECTED: " + signin.result.reason
              : session
                ? "Ready to sign."
                : "Generate a wallet first."}
        </Status>
        <pre className="code" id="siws-meta">
          {signin?.meta}
        </pre>
        <pre className="code" id="siws-message">
          {signin?.message}
        </pre>
      </section>
      <section id="transaction" className="card full">
        <h2>
          4. SIMD-0759 TxV2 Wire Builder &amp; Inspector{" "}
          <span className="step-num">0x82 + 3734 B slot</span>
        </h2>
        <div className="actions">
          <button
            id="btn-txv2"
            disabled={disabled}
            onClick={() =>
              session &&
              run(async () =>
                setTransaction(
                  await session.operations.inspect(session, includeEd),
                ),
              )
            }
          >
            Build, Sign &amp; Inspect TxV2
          </button>
          <label className="toggle">
            <input
              type="checkbox"
              id="chk-ed-cosigner"
              checked={includeEd}
              disabled={busy}
              onChange={(e) => {
                setIncludeEd(e.target.checked);
                setTransaction(undefined);
              }}
            />{" "}
            Include Ed25519 co-signer
          </label>
        </div>
        <Status id="tx-status" ok={transaction?.valid}>
          {transaction?.status ??
            (session ? "Ready to build." : "Generate a wallet first.")}
        </Status>
        <div className="bar" id="tx-bar" aria-hidden="true">
          {transaction?.segments.map(
            ([key, size, label]) =>
              size > 0 && (
                <div
                  className={"bar-seg seg-" + key}
                  key={key}
                  style={{ width: (size / MAX_TX_V2_SIZE) * 100 + "%" }}
                  title={label + " " + size + " B"}
                >
                  {label} {size} B
                </div>
              ),
          )}
        </div>
        {transaction && (
          <ul className="wire-key">
            {transaction.segments.map(
              ([key, size, label]) =>
                size > 0 && (
                  <li key={key}>
                    <i aria-hidden="true" className={"seg-" + key} />
                    {label} {size.toLocaleString("en-US")} B
                  </li>
                ),
            )}
          </ul>
        )}
        <table aria-label="Transaction byte breakdown">
          <thead>
            <tr>
              <th>Section</th>
              <th>Bytes</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody id="tx-table-body">
            {transaction?.rows.map(([name, bytes, detail]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{bytes} B</td>
                <td>{detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="kv">
          <div className="k">BLAKE3 TxID</div>
          <div className="v" id="tx-txid">
            {transaction?.txid ?? "-"}
          </div>
          <div className="k">Wire Preview</div>
          <div className="v" id="tx-wire-hex">
            {transaction?.preview ?? "-"}
          </div>
        </div>
      </section>
    </div>
  );
}
