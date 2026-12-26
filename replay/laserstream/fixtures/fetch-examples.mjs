// Fetches full getTransaction payloads (incl. meta.loadedAddresses) for the 20 saved
// replay examples from 0xNyk/solana-pq-readiness, so the TS rebuilder can be checked
// against the published message_bytes. Read-only RPC. Never writes the API key.
import fs from "node:fs";
const key = process.env.HELIUS_API_KEY;
if (!key) throw new Error("HELIUS_API_KEY not set");
const src = JSON.parse(fs.readFileSync(new URL("../../../public/replay-examples.json", import.meta.url), "utf8"));
const out = {};
for (const sig of Object.keys(src)) {
  const res = await fetch("https://mainnet.helius-rpc.com/?api-key=" + key, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: [sig, { encoding: "base64", maxSupportedTransactionVersion: 1, commitment: "finalized" }] }),
  });
  const j = await res.json();
  if (!j.result) { console.log(sig.slice(0, 8), "missing", JSON.stringify(j.error ?? {}).slice(0, 200)); continue; }
  const t = j.result;
  out[sig] = { slot: t.slot, version: t.version ?? "legacy", transaction: t.transaction[0], meta: { err: t.meta.err, preBalances: t.meta.preBalances, postBalances: t.meta.postBalances, loadedAddresses: t.meta.loadedAddresses ?? { writable: [], readonly: [] } }, expected: src[sig].expected };
  await new Promise(r => setTimeout(r, 150));
}
const text = JSON.stringify(out, null, 1);
if (text.includes(key)) throw new Error("refusing to write key");
fs.writeFileSync(new URL("./replay-examples-full.json", import.meta.url), text + "\n");
console.log("saved", Object.keys(out).length, "versions", JSON.stringify(Object.values(out).reduce((a, v) => (a[v.version] = (a[v.version] ?? 0) + 1, a), {})));
