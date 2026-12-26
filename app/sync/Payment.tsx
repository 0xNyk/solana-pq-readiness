"use client";
import { useState } from "react";
import payment from "../../data/payment.json";
import { source } from "../../lib/site";
import s from "./sync.module.css";

export function ReplayButton() {
  const [state, setState] = useState("Ready");
  const [error, setError] = useState("");
  async function run() {
    setState("Checking…");
    setError("");
    try {
      const { verifyPayment } = await import("../../lib/interop");
      verifyPayment(payment);
      setState("Replay passed");
    } catch (err) {
      setState("Replay failed");
      setError(err instanceof Error ? err.message : "Could not load verifier");
    }
  }
  return (
    <div className={s.run}>
      <button disabled={state === "Checking…"} onClick={run}>
        Replay payment
      </button>
      <strong role="status" data-pass={state === "Replay passed"}>
        {state} {error}
      </strong>
    </div>
  );
}
export default function Payment() {
  const { transfer, kit, fee, slot } = payment;
  const num = (n: number) => n.toLocaleString("en-US");
  return (
    <section id="payment-replay">
      <h2>Payment replay</h2>
      <p>
        Replay a public V2 transfer finalized on Edgenet at slot {num(slot)}.
        Your browser checks the saved receipt locally. It never connects a
        wallet or sends funds.
      </p>
      <div className={s.receipt}>
        <div className={s.line}>
          <strong>{num(transfer.lamports)} lamports</strong>
          <span>Fee · {num(fee)} lamports</span>
        </div>
        <ol>
          <li>
            <b>Rebuild the transfer</b>
            <small>
              From {transfer.source}
              <br />
              To {transfer.destination}
            </small>
          </li>
          <li>
            <b>Verify ML-DSA-44</b>
            <small>
              Check the signer address, signature and all {num(kit.bytes)}{" "}
              signed bytes.
            </small>
          </li>
          <li>
            <b>Compare with Solana Kit</b>
            <small>
              Match the amount, accounts and transaction ID against the saved
              round trip from Kit {kit.version}.
            </small>
          </li>
          <li>
            <b>Reconcile execution</b>
            <small>
              The sender spent {num(transfer.lamports + fee)} lamports including
              fees. The recipient gained {num(transfer.lamports)}.
            </small>
          </li>
        </ol>
        <small>Transaction ID · {payment.id}</small>
        <ReplayButton />
      </div>
      <p>
        <a href="/payment.json">Download receipt JSON ↓</a> ·{" "}
        <a href={source + "/blob/main/compat/js/payment.mjs"}>
          Reproduce the Kit check
        </a>{" "}
        · <a href="/demo/">Try local signing</a>
      </p>
      <p>
        The capture matched the wire against the finalized block. Replay trusts
        that saved RPC record for finality. This example covers one experimental
        Kit build on Edgenet.{" "}
        <a href="/transactions/#sdk-tests">Compare published SDK tests</a> ·{" "}
        <a href="/interop/#payment-readers">Compare three payment readers</a>
      </p>
    </section>
  );
}
