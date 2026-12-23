// Runs the saved transactions through the older library versions that provider SDKs install.
// providers.json says which package gets which version.
import { readFileSync } from "node:fs";

const wires = JSON.parse(
  readFileSync(new URL("../wires.json", import.meta.url)),
);
const { dependencies } = JSON.parse(
  readFileSync(new URL("package.json", import.meta.url)),
);
for (const [alias, spec] of Object.entries(dependencies)) {
  const [, library, version] = spec.match(/^npm:(.+)@(.+)$/);
  const m = await import(alias);
  const sdk = m.VersionedTransaction
    ? {
        read: (b) => m.VersionedTransaction.deserialize(b),
        write: (tx) => tx.serialize(),
      }
    : {
        read: (b) => {
          const tx = m.getTransactionDecoder().decode(b);
          m.getCompiledTransactionMessageDecoder().decode(tx.messageBytes);
          return tx;
        },
        write: (tx) => m.getTransactionEncoder().encode(tx),
      };
  for (const { transaction, wire } of wires) {
    const bytes = new Uint8Array(Buffer.from(wire, "base64"));
    const row = {
      library,
      version,
      transaction,
      result: "cannot read",
      error: "",
    };
    try {
      const tx = sdk.read(bytes);
      row.result = "read only";
      row.result = Buffer.from(sdk.write(tx)).equals(Buffer.from(bytes))
        ? "ok"
        : "different bytes";
    } catch (error) {
      row.error = String(error?.message ?? error).split("\n")[0];
    }
    console.log(JSON.stringify(row));
  }
}
