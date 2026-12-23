import * as umiRelease from "@metaplex-foundation/umi-bundle-defaults";
import * as gillRelease from "gill";
import * as kitExperimental from "kit-experimental";
import * as kitRelease from "kit";
import * as web3Experimental from "web3js-experimental";
import * as web3Latest from "web3js-latest";
import * as web3V1 from "web3js-v1";
import { boundaries } from "./boundaries.mjs";
// Gives each SDK the transactions in invalid.json and records the first step that refuses them.
// "read" covers the transaction, its message and the decompiled instructions. "check" is the SDK's own
// validator, where it has one. "changed" means it was accepted but written back as different bytes.
// "program" is the program Kit shows for the first instruction of a transaction it accepts.
import { readFileSync } from "node:fs";

const { vectors } = JSON.parse(
  readFileSync(new URL("../invalid.json", import.meta.url)),
);
const installed = (name) =>
  JSON.parse(
    readFileSync(new URL(`node_modules/${name}/package.json`, import.meta.url)),
  );

const web3 = (m) => ({
  isV2: (tx) => !!m.TransactionV2 && tx instanceof m.TransactionV2,
  read: (bytes) => {
    if (bytes[0] === 130 && m.TransactionV2) return m.TransactionV2.from(bytes);
    const tx = m.VersionedTransaction.deserialize(bytes);
    m.TransactionMessage.decompile(tx.message);
    return tx;
  },
  write: (tx) => tx.serialize(),
});
const kit = (m) => ({
  isV2: (tx) =>
    m.getCompiledTransactionMessageDecoder().decode(tx.messageBytes).version ===
    2,
  read: (bytes) => {
    const tx = m.getTransactionDecoder().decode(bytes);
    const message = m
      .getCompiledTransactionMessageDecoder()
      .decode(tx.messageBytes);
    m.decompileTransactionMessage(message);
    return tx;
  },
  write: (tx) => m.getTransactionEncoder().encode(tx),
  program: (tx) =>
    m.decompileTransactionMessage(
      m.getCompiledTransactionMessageDecoder().decode(tx.messageBytes),
    ).instructions[0].programAddress,
  check: (tx) => m.assertIsTransactionWithinSizeLimit(tx),
});
const umi = ({ createUmi }) => {
  // Umi requires an endpoint. This probe never connects to it.
  const { transactions } = createUmi("https://api.mainnet-beta.solana.com");
  return {
    read: (bytes) => transactions.deserialize(bytes),
    isV2: (tx) => tx.message.version === 2,
    write: (tx) => transactions.serialize(tx),
  };
};

async function test(
  { read, write, check, program, isV2 },
  bytes,
  boundary = false,
) {
  let step = "read";
  try {
    const tx = await read(boundary ? bytes.slice() : bytes);
    if (boundary && isV2 && !isV2(tx)) return { refused_by: "wrong format" };
    if (check) {
      step = "check";
      check(tx);
    }
    step = "write";
    const same = Buffer.from(await write(tx)).equals(Buffer.from(bytes));
    return {
      refused_by: same ? "nothing" : "changed",
      error: "",
      ...(program && { program: program(tx) }),
    };
  } catch (error) {
    return {
      refused_by: step,
      error: String(error?.message ?? error).split("\n")[0],
    };
  }
}
for (const [alias, implementation, load] of [
  ["web3js-v1", web3V1, web3],
  ["web3js-latest", web3Latest, web3],
  ["web3js-experimental", web3Experimental, web3],
  ["kit", kitRelease, kit],
  ["kit-experimental", kitExperimental, kit],
  ["gill", gillRelease, kit],
  ["@metaplex-foundation/umi-bundle-defaults", umiRelease, umi],
]) {
  const { name, version } = installed(alias);
  const sdk = load(implementation);
  for (const { bytes, signers, wire } of boundaries) {
    const { refused_by } = await test(sdk, wire, true);
    console.log(
      JSON.stringify({
        sdk: name,
        version,
        bytes,
        signers,
        boundary: refused_by === "nothing" ? "exact" : refused_by,
      }),
    );
  }
  if (process.argv.includes("--boundaries")) continue;
  for (const { format, name: vector, wire } of vectors)
    console.log(
      JSON.stringify({
        sdk: name,
        version,
        format,
        vector,
        ...(await test(sdk, new Uint8Array(Buffer.from(wire, "base64")))),
      }),
    );
}
