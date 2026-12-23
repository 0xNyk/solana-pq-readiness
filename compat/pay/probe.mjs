import { readFileSync } from "node:fs";
import { fetchTransaction } from "@solana/pay";
import {
  getCompiledTransactionMessageDecoder,
  getTransactionEncoder,
} from "@solana/kit";

const load = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const { name: sdk, version } = load("node_modules/@solana/pay/package.json");
// A local merchant supplies finalized bytes. Signed requests need no RPC.
for (const { transaction, format, wire } of load("../wires.json")) {
  const row = {
    merchant: sdk,
    version,
    transaction,
    format,
    result: "ok",
    error: "",
  };
  globalThis.fetch = async () => Response.json({ transaction: wire });
  let tx;
  try {
    tx = await fetchTransaction(
      {},
      "11111111111111111111111111111111",
      "https://merchant.invalid/",
    );
    if (
      getCompiledTransactionMessageDecoder().decode(tx.messageBytes).version !==
      (format === "legacy" ? "legacy" : Number(format.slice(1)))
    ) {
      row.result = "cannot read";
      row.error = "Unexpected transaction version";
    } else if (
      !Buffer.from(getTransactionEncoder().encode(tx)).equals(
        Buffer.from(wire, "base64"),
      )
    )
      row.result = "different bytes";
  } catch (error) {
    if (error.context?.__code === 3704007) {
      row.result = "verification error";
      row.error = error.message.split(".")[0];
    } else {
      if (
        !tx &&
        ![
          "failed to decode transaction wire format",
          "failed to decode compiled transaction message",
        ].includes(error.message)
      )
        throw error;
      row.result = tx ? "read only" : "cannot read";
      row.error = error.message.split("\n")[0];
    }
  }
  console.log(JSON.stringify(row));
}
