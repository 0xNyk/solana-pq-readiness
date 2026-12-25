// Read every saved transaction with the library versions that untested projects install. See untested.json.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const wires = JSON.parse(readFileSync(new URL("../wires.json", import.meta.url), "utf8"));
const { dependencies } = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8"));
const message = (error) => String(error?.message ?? error).split("\n")[0];
const roundTrip = (bytes, read, write) => {
  let decoded;
  try {
    decoded = read(bytes.slice());
    if (decoded == null) throw new TypeError("empty decode result");
  } catch (e) {
    return { result: "cannot read", error: message(e) };
  }
  try {
    const encoded = write(decoded);
    if (!(encoded instanceof Uint8Array)) throw new TypeError("non-byte encode result");
    return {
      result: Buffer.from(encoded).equals(Buffer.from(bytes)) ? "ok" : "different bytes",
      error: "",
    };
  } catch (e) {
    return { result: "read only", error: message(e) };
  }
};

for (const [alias, spec] of Object.entries(dependencies)) {
  if (!spec.startsWith("npm:")) continue;
  const [, sdk, version] = spec.match(/^npm:(.+)@([^@]+)$/);
  const library = require(alias);
  const codec = library.VersionedTransaction
    ? [
        (bytes) => library.VersionedTransaction.deserialize(bytes),
        (transaction) => transaction.serialize(),
      ]
    : [
        (bytes) => {
          const transaction = library.getTransactionDecoder().decode(bytes);
          // Kit splits the bytes first. Its message decoder is what knows the versions.
          library.getTransactionVersionDecoder?.().decode(transaction.messageBytes);
          library.getCompiledTransactionMessageDecoder?.().decode(transaction.messageBytes);
          return transaction;
        },
        (transaction) => library.getTransactionEncoder().encode(transaction),
      ];
  for (const { transaction, wire } of wires) {
    const bytes = new Uint8Array(Buffer.from(wire, "base64"));
    const row = { sdk, version, transaction, ...roundTrip(bytes, ...codec) };
    console.log(JSON.stringify({ carrier: "libraries", ...row }));
    // Solayer's command line tool passes its server's reply to this call.
    if (alias === "web3js-1.95.3") console.log(JSON.stringify({ project: "solayer-labs/solayer-cli", ...row }));
  }
}

// micro-sol-signer has its own codec. This is the call its verifyTx makes first.
const { TransactionRaw } = await import("micro-sol-signer");
for (const { transaction, wire } of wires) {
  const bytes = new Uint8Array(Buffer.from(wire, "base64"));
  const outcome = roundTrip(bytes, (b) => TransactionRaw.decode(b), (tx) => TransactionRaw.encode(tx));
  console.log(JSON.stringify({ project: "paulmillr/micro-sol-signer", sdk: "micro-sol-signer", version: dependencies["micro-sol-signer"], transaction, ...outcome }));
}
