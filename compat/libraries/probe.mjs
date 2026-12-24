// Read every saved transaction with the library versions that untested projects install. See untested.json.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const wires = JSON.parse(readFileSync(new URL("../wires.json", import.meta.url), "utf8"));
const { dependencies } = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8"));

for (const [alias, spec] of Object.entries(dependencies)) {
  if (!spec.startsWith("npm:")) continue;
  const [, sdk, version] = spec.match(/^npm:(.+)@([^@]+)$/);
  const library = require(alias);
  const read = library.VersionedTransaction
    ? (bytes) => library.VersionedTransaction.deserialize(bytes).serialize()
    : (bytes) => {
        const transaction = library.getTransactionDecoder().decode(bytes);
        // Kit splits the bytes first. Its message decoder is what knows the versions.
        library.getTransactionVersionDecoder?.().decode(transaction.messageBytes);
        library.getCompiledTransactionMessageDecoder?.().decode(transaction.messageBytes);
        return library.getTransactionEncoder().encode(transaction);
      };
  for (const { transaction, wire } of wires) {
    const bytes = new Uint8Array(Buffer.from(wire, "base64"));
    let result, error = "";
    try {
      result = Buffer.from(read(bytes)).equals(Buffer.from(bytes)) ? "ok" : "different bytes";
    } catch (e) {
      result = "cannot read";
      error = String(e.message).split("\n")[0];
    }
    const row = { sdk, version, transaction, result, error };
    console.log(JSON.stringify({ carrier: "libraries", ...row }));
    // Solayer's command line tool passes its server's reply to this call.
    if (alias === "web3js-1.95.3") console.log(JSON.stringify({ project: "solayer-labs/solayer-cli", ...row }));
  }
}

// micro-sol-signer has its own codec. This is the call its verifyTx makes first.
const { TransactionRaw } = await import("micro-sol-signer");
for (const { transaction, wire } of wires) {
  const bytes = new Uint8Array(Buffer.from(wire, "base64"));
  let result, error = "";
  try {
    result = Buffer.from(TransactionRaw.encode(TransactionRaw.decode(bytes))).equals(Buffer.from(bytes)) ? "ok" : "different bytes";
  } catch (e) {
    result = "cannot read";
    error = String(e.message).split("\n")[0];
  }
  console.log(JSON.stringify({ project: "paulmillr/micro-sol-signer", sdk: "micro-sol-signer", version: dependencies["micro-sol-signer"], transaction, result, error }));
}
