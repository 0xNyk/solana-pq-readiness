import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import payment from "../data/payment.json";
import result from "../data/interop-payment.json";
import wires from "../compat/wires.json";
import tests from "../compat/results.json";
import boundaries from "../compat/boundaries.json";
import { verifyPayment } from "./interop";

import { deserializeTransactionV2, serializeMessageV2 } from "./sdk/txv2";
export function validateReplay(run: typeof result) {
  const { receipt: r } = run;
  const bytes = verifyPayment(payment);
  const hash = (data: Buffer) =>
    createHash("sha256").update(data).digest("hex");
  const tx = deserializeTransactionV2(Buffer.from(payment.wire, "base64"));
  if (
    run.messageSha256 !== hash(Buffer.from(serializeMessageV2(tx.message))) ||
    run.schemaVersion !== 1 ||
    run.scenario !== "edgenet.system-transfer.v1" ||
    run.mode !== "offline-replay" ||
    !Number.isFinite(Date.parse(run.testedAt)) ||
    r.genesis !== payment.genesis ||
    r.slot !== payment.slot ||
    r.observedAt !== payment.observedAt ||
    r.transactionId !== payment.id ||
    r.bytes !== bytes ||
    r.wireSha256 !== hash(Buffer.from(payment.wire, "base64")) ||
    r.transfer.source !== payment.transfer.source ||
    r.transfer.destination !== payment.transfer.destination ||
    r.transfer.lamports !== payment.transfer.lamports
  )
    throw Error("Payment replay does not match the saved receipt");
  const files = [
    "data/payment.json",
    "compat/apps/payment.mjs",
    "compat/apps/package-lock.json",
    "compat/js/payment.mjs",
    "compat/js/package-lock.json",
    "compat/edgenet/Cargo.lock",
    "compat/edgenet/Cargo.toml",
    "compat/edgenet/src/main.rs",
  ] as const;
  for (const file of files)
    if (hash(readFileSync(file)) !== run.inputs[file])
      throw Error("Reproduce the payment replay after changing " + file);
  if (
    !run.readers.some(
      (r) =>
        r.repo === "solana-foundation/explorer" &&
        r.checks.includes("message") &&
        r.checks.includes("transactionId") &&
        /^[a-f0-9]{40}$/.test(r.revision),
    ) ||
    !run.readers.some(
      (r) =>
        r.repo === "blueshift-gg/agave-sdk" &&
        r.checks.includes("message") &&
        /^[a-f0-9]{40}$/.test(r.revision),
    ) ||
    run.readers.length !== 3 ||
    new Set(run.readers.map((row) => row.repo)).size !== 3 ||
    !run.readers.every((row) => row.checks.includes("transfer")) ||
    !run.readers.some(
      (row) =>
        row.repo === "anza-xyz/kit" &&
        row.checks.includes("transactionId") &&
        row.checks.includes("roundTrip") &&
        row.revision === payment.kit.version,
    )
  )
    throw Error("Incomplete payment evidence");
  return run;
}
export const replay = validateReplay(result);
const selected = new Set(["@solana/kit", "@solana/web3.js"]);
const builds = Map.groupBy(
  tests.tests.filter((t) => selected.has(t.sdk)),
  (t) => t.sdk + "@" + t.version,
);
export const matrix = [...builds.values()]
  .map((group) => {
    const { sdk, version } = group[0];
    const series = boundaries.tests.filter(
      (t) => t.sdk === sdk && t.version === version && t.signers === 1,
    );
    const score = (v2: boolean) => {
      const expected = wires.filter((w) => (w.format === "v2") === v2);
      const results = expected.map((w) =>
        group.filter((t) => t.transaction === w.transaction),
      );
      return {
        passed: results.filter(
          (rows) => rows.length === 1 && rows[0].result === "ok",
        ).length,
        total: expected.length,
        complete:
          expected.length > 0 && results.every((rows) => rows.length === 1),
      };
    };
    const dates = group.map(
      (row: { version: string; tested_at?: string }) =>
        row.tested_at ?? tests.tested_at,
    );
    return {
      sdk,
      version,
      channel: /^\d+\.\d+\.\d+$/.test(version) ? "stable" : "preview",
      testedAt: dates.sort()[0],
      controls: score(false),
      v2: score(true),
      boundaries: series.map((t) => ({ bytes: t.bytes, outcome: t.boundary })),
      boundaryTestedAt: boundaries.tested_at,
    };
  })
  .sort((a, b) => a.sdk.localeCompare(b.sdk));
