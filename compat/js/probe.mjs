// Reads each saved transaction with a published SDK, then writes it back.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import * as web3V1 from "web3js-v1";
import * as web3Latest from "web3js-latest";
import * as web3Experimental from "web3js-experimental";
import * as kitRelease from "kit";
import * as kitExperimental from "kit-experimental";
import {
  deserializeTransactions,
  serializeTransactions,
} from "jito-ts/dist/sdk/block-engine/utils.js";
import * as gill from "gill";

const require = createRequire(import.meta.url);
const wires = JSON.parse(
  readFileSync(new URL("../wires.json", import.meta.url)),
);
const installed = (name) =>
  JSON.parse(
    readFileSync(new URL(`node_modules/${name}/package.json`, import.meta.url)),
  );

const web3 = (m) => {
  const type = (bytes) =>
    bytes[0] === 130 && m.TransactionV2
      ? { read: (b) => m.TransactionV2.from(b) }
      : { read: (b) => m.VersionedTransaction.deserialize(b) };
  return {
    isV2: (tx) => !!m.TransactionV2 && tx instanceof m.TransactionV2,
    read: (b) => type(b).read(b),
    write: (tx) => tx.serialize(),
  };
};
const kit = (m) => {
  return {
    isV2: (tx) =>
      m.getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
        .version === 2,
    read: (b) => m.getTransactionDecoder().decode(b),
    write: (tx) => m.getTransactionEncoder().encode(tx),
  };
};
const umi = () => {
  // Umi requires an endpoint. This probe never connects to it.
  const { transactions } = createUmi("https://api.mainnet-beta.solana.com");
  return {
    isV2: (tx) => tx.message.version === 2,
    read: (b) => transactions.deserialize(b),
    write: (tx) => transactions.serialize(tx),
  };
};

const sdks = [
  ["web3js-v1", web3(web3V1)],
  ["web3js-latest", web3(web3Latest)],
  ["web3js-experimental", web3(web3Experimental)],
  ["kit", kit(kitRelease)],
  ["kit-experimental", kit(kitExperimental)],
  ["gill", kit(gill)],
  [
    "jito-ts",
    {
      read: (data) => deserializeTransactions([{ data }])[0],
      isV2: (tx) => tx.version === 2,
      write: (tx) => serializeTransactions([tx])[0].data,
    },
  ],
  ["@metaplex-foundation/umi-bundle-defaults", umi()],
];
const message = (error) => String(error?.message ?? error).split("\n")[0];
for (const [alias, { read, write, isV2 }] of sdks) {
  const { name, version } = installed(alias);
  for (const { transaction, wire, format } of wires) {
    const bytes = new Uint8Array(Buffer.from(wire, "base64"));
    const row = { sdk: name, version, transaction, result: "ok", error: "" };
    let decoded;
    try {
      decoded = await read(bytes.slice());
      if (format === "v2" && !isV2(decoded))
        throw new Error("Not decoded as V2");
      try {
        const out = Buffer.from(await write(decoded));
        if (!out.equals(bytes)) row.result = "different bytes";
      } catch (error) {
        Object.assign(row, { result: "read only", error: message(error) });
      }
    } catch (error) {
      Object.assign(row, { result: "cannot read", error: message(error) });
    }
    if (
      name === "jito-ts" &&
      ["legacy", "v0"].includes(format) &&
      row.result !== "ok"
    )
      throw new Error("Packet codec control failed: " + row.error);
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
