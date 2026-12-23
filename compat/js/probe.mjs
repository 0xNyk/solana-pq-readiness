// Reads each saved transaction with a published SDK, then writes it back.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const wires = JSON.parse(
  readFileSync(new URL("../wires.json", import.meta.url)),
);
const installed = (name) =>
  JSON.parse(
    readFileSync(new URL(`node_modules/${name}/package.json`, import.meta.url)),
  );

const web3 = async (name) => {
  const m = await import(name);
  const type = (bytes) =>
    bytes[0] === 130 && m.TransactionV2
      ? { read: (b) => m.TransactionV2.from(b) }
      : { read: (b) => m.VersionedTransaction.deserialize(b) };
  return { read: (b) => type(b).read(b), write: (tx) => tx.serialize() };
};
const kit = async (name) => {
  const m = await import(name);
  return {
    read: (b) => m.getTransactionDecoder().decode(b),
    write: (tx) => m.getTransactionEncoder().encode(tx),
  };
};
const umi = async () => {
  const { createUmi } =
    await import("@metaplex-foundation/umi-bundle-defaults");
  // Umi requires an endpoint. This probe never connects to it.
  const { transactions } = createUmi("https://api.mainnet-beta.solana.com");
  return {
    read: (b) => transactions.deserialize(b),
    write: (tx) => transactions.serialize(tx),
  };
};

const sdks = [
  ["web3js-v1", web3],
  ["web3js-latest", web3],
  ["web3js-experimental", web3],
  ["kit", kit],
  ["kit-experimental", kit],
  ["gill", kit],
  ["@metaplex-foundation/umi-bundle-defaults", umi],
];
const message = (error) => String(error?.message ?? error).split("\n")[0];
for (const [alias, load] of sdks) {
  const { name, version } = installed(alias);
  const { read, write } = await load(alias);
  for (const { transaction, wire } of wires) {
    const bytes = new Uint8Array(Buffer.from(wire, "base64"));
    const row = { sdk: name, version, transaction, result: "ok", error: "" };
    let decoded;
    try {
      decoded = await read(bytes);
      try {
        const out = Buffer.from(await write(decoded));
        if (!out.equals(bytes)) row.result = "different bytes";
      } catch (error) {
        Object.assign(row, { result: "read only", error: message(error) });
      }
    } catch (error) {
      Object.assign(row, { result: "cannot read", error: message(error) });
    }
    console.log(JSON.stringify(row));
  }
}
// These packages use whichever web3.js 1.x the lockfile installs for them.
for (const name of [
  "@anchor-lang/core",
  "@coral-xyz/anchor",
  "@sqds/multisig",
  "jito-ts",
]) {
  const pkg = installed(name);
  const own = createRequire(require.resolve(`${name}/package.json`));
  console.log(
    JSON.stringify({
      sdk: pkg.name,
      version: pkg.version,
      requires: pkg.dependencies["@solana/web3.js"],
      installed: own("@solana/web3.js/package.json").version,
    }),
  );
}
