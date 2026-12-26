// Read-only capture. A reset must never silently replace the demonstration.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import * as kit from "kit-experimental";

const file = new URL("../../data/payment.json", import.meta.url);
const genesis = "AE5oKD8UMTERYvmqBFaUepp6YFXUHzaeZfsxm4swKqFC";
const id = "48816401b2a0055b13662055b818e15d58beb9c420e454e0da94dedd9fa0baf7";
const rpc = async (method, ...params) => {
  const response = await fetch("https://edgenet.solana.com", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.json();
  assert(response.ok && body.result, method + " unavailable");
  return body.result;
};
async function capture() {
  assert.equal(await rpc("getGenesisHash"), genesis, "Edgenet has reset");
  const options = {
    commitment: "finalized",
    maxSupportedTransactionVersion: 2,
  };
  const t = await rpc("getTransaction", id, { ...options, encoding: "base64" });
  const parsed = await rpc("getTransaction", id, {
    ...options,
    encoding: "jsonParsed",
  });
  const block = await rpc("getBlock", t.slot, {
    ...options,
    encoding: "base64",
  });
  assert.equal(await rpc("getGenesisHash"), genesis);
  const {
    slot,
    version,
    transactionIndex,
    blockTime,
    meta: { preBalances, postBalances, err, fee },
  } = t;
  assert.equal(version, 2);
  assert.equal(parsed.slot, slot);
  assert.equal(parsed.transactionIndex, transactionIndex);
  assert.deepEqual(
    block.transactions[transactionIndex].transaction,
    t.transaction,
  );
  assert.deepEqual(block.transactions[transactionIndex].meta, t.meta);
  const [ix] = parsed.transaction.message.instructions;
  assert.equal(ix.program, "system");
  assert.equal(ix.parsed.type, "transfer");
  return {
    id,
    genesis,
    slot,
    version,
    transactionIndex,
    blockTime,
    blockhash: block.blockhash,
    commitment: options.commitment,
    err,
    fee,
    preBalances,
    postBalances,
    transfer: ix.parsed.info,
    wire: t.transaction[0],
    observedAt: new Date().toISOString(),
  };
}
function reader(record) {
  const bytes = Buffer.from(record.wire, "base64");
  const tx = kit.getTransactionDecoder().decode(bytes);
  const message = kit
    .getCompiledTransactionMessageDecoder()
    .decode(tx.messageBytes);
  assert.equal(message.version, 2);
  assert.equal(message.numInstructions, 1);
  assert.equal(
    message.staticAccounts[message.instructionHeaders[0].programAccountIndex],
    "11111111111111111111111111111111",
  );
  const { instructionAccountIndices, instructionData } =
    message.instructionPayloads[0];
  const [source, destination] = Array.from(instructionAccountIndices).map(
    (i) => message.staticAccounts[i],
  );
  const data = Buffer.from(instructionData);
  assert.equal(data.readUInt32LE(), 2);
  const transfer = {
    source,
    destination,
    lamports: Number(data.readBigUInt64LE(4)),
  };
  assert.deepEqual(transfer, record.transfer);
  assert.equal(kit.getSignatureFromTransaction(tx), id);
  assert.equal(record.id, id);
  assert.equal(record.genesis, genesis);
  assert(Buffer.from(kit.getTransactionEncoder().encode(tx)).equals(bytes));
  const { version } = JSON.parse(
    readFileSync(
      new URL("node_modules/kit-experimental/package.json", import.meta.url),
    ),
  );
  return { version, id, transfer, bytes: bytes.length };
}
if (process.argv[2] === "--capture") {
  const record = await capture();
  writeFileSync(
    file,
    JSON.stringify({ ...record, kit: reader(record) }, null, 2) + "\n",
  );
}
const saved = JSON.parse(readFileSync(file));
assert.deepEqual(reader(saved), saved.kit);
console.log(
  "Kit matched the transfer, ID and every signed byte.",
  saved.kit.version,
);
