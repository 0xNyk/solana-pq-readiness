// Builds V1 and V2 messages with 64 and 65 accounts. SIMD-0385 allows 64.
import { readFileSync } from "node:fs";

const installed = (name) =>
  JSON.parse(
    readFileSync(new URL(`node_modules/${name}/package.json`, import.meta.url)),
  );
const SYSTEM = "11111111111111111111111111111111";
const { getAddressDecoder } = await import("kit");
const address = (i) =>
  getAddressDecoder().decode(new Uint8Array(32).fill(i + 1));

const kit = (m, version, total) => {
  let message = m.createTransactionMessage({ version });
  message = m.setTransactionMessageFeePayer(address(0), message);
  message = m.setTransactionMessageLifetimeUsingBlockhash(
    { blockhash: SYSTEM, lastValidBlockHeight: 1n },
    message,
  );
  const accounts = Array.from({ length: total - 2 }, (_, i) => ({
    address: address(i + 1),
    role: 0,
  }));
  message = m.appendTransactionMessageInstruction(
    { programAddress: SYSTEM, accounts, data: new Uint8Array() },
    message,
  );
  return m.compileTransaction(message).messageBytes;
};
const web3 = (m, version, total) => {
  const key = (i) => new m.PublicKey(address(i));
  const instruction = new m.TransactionInstruction({
    programId: new m.PublicKey(SYSTEM),
    keys: Array.from({ length: total - 2 }, (_, i) => ({
      pubkey: key(i + 1),
      isSigner: false,
      isWritable: false,
    })),
    data: new Uint8Array(),
  });
  const config = { computeUnitLimit: 1, loadedAccountsDataSizeLimit: 1 };
  if (version === 2) {
    if (!m.TransactionV2) throw new Error("No V2 transaction class");
    const tx = new m.TransactionV2({
      feePayer: key(0),
      recentBlockhash: SYSTEM,
    });
    tx.add(instruction);
    tx.setComputeUnitLimit(config.computeUnitLimit);
    tx.setLoadedAccountsDataSizeLimit(config.loadedAccountsDataSizeLimit);
    return tx.serializeMessage();
  }
  return new m.TransactionMessage({
    payerKey: key(0),
    recentBlockhash: SYSTEM,
    instructions: [instruction],
  })
    .compileToV1Message(config)
    .serialize();
};
const umi = async (m, version, total) => {
  const { createUmi } = m;
  // Umi requires an endpoint. This check never connects to it.
  const { transactions } = createUmi("https://api.mainnet-beta.solana.com");
  const keys = Array.from({ length: total - 2 }, (_, i) => ({
    pubkey: address(i + 1),
    isSigner: false,
    isWritable: false,
  }));
  const tx = transactions.create({
    version,
    payer: address(0),
    blockhash: SYSTEM,
    instructions: [{ programId: SYSTEM, keys, data: new Uint8Array() }],
    transactionConfig: { computeUnitLimit: 1, loadedAccountsDataSizeLimit: 1 },
  });
  if (tx.message.version !== version) throw new Error("No V2 transactions");
  return tx.serializedMessage;
};

for (const [alias, build] of [
  ["web3js-v1", web3],
  ["web3js-latest", web3],
  ["web3js-experimental", web3],
  ["kit", kit],
  ["kit-experimental", kit],
  ["gill", kit],
  ["@metaplex-foundation/umi-bundle-defaults", umi],
]) {
  const { name, version: release } = installed(alias);
  const m = await import(alias);
  for (const version of [1, 2]) {
    const outcome = {};
    for (const total of [64, 65]) {
      try {
        await build(m, version, total);
        outcome[total] = "built";
      } catch (error) {
        outcome[total] = "refused: " + String(error.message).split("\n")[0];
      }
    }
    console.log(
      JSON.stringify({
        sdk: name,
        version: release,
        format: "v" + version,
        outcome,
      }),
    );
  }
}
