// Runs a published package only against local, public fixture bytes.
// It opens no wallet, sends no transaction and uses no RPC endpoint.
import { sdk } from "./reader.mjs";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const [pkg, version] = process.argv.slice(2);
if (!["@solana/kit", "@solana/web3.js"].includes(pkg) || !version)
  throw new Error("usage: probe.mjs <package> <version>");
const wires = JSON.parse(
  readFileSync(new URL("./wires.json", import.meta.url)),
);
const manifest = JSON.parse(
  readFileSync(
    new URL("./node_modules/" + pkg + "/package.json", import.meta.url),
  ),
);
if (manifest.name !== pkg || manifest.version !== version)
  throw new Error("Unexpected installed release");
let installPin;
if (pkg === "@solana/web3.js" && version === "1.87.6") {
  const fromSdk = createRequire(import.meta.resolve(pkg));
  const dependency = fromSdk("rpc-websockets/package.json");
  installPin = dependency.name + "@" + dependency.version;
}
const failures = [];
const outcomes = [];
let controls = 0;
let v2 = 0;
for (const fixture of wires) {
  const bytes = Uint8Array.from(Buffer.from(fixture.wire, "base64"));
  try {
    let decoded;
    if (pkg === "@solana/web3.js") {
      if (bytes[0] === 130 && sdk.TransactionV2)
        decoded = await sdk.TransactionV2.from(bytes);
      else decoded = sdk.VersionedTransaction.deserialize(bytes);
      if (
        fixture.format === "v2" &&
        !(sdk.TransactionV2 && decoded instanceof sdk.TransactionV2)
      )
        throw new Error("Not decoded as V2");
      const output = decoded.serialize();
      if (!Buffer.from(output).equals(Buffer.from(bytes)))
        throw new Error("Different bytes");
    } else if (pkg === "@solana/kit") {
      decoded = sdk.getTransactionDecoder().decode(bytes);
      if (
        fixture.format === "v2" &&
        sdk.getCompiledTransactionMessageDecoder().decode(decoded.messageBytes)
          .version !== 2
      )
        throw new Error("Not decoded as V2");
      const output = sdk.getTransactionEncoder().encode(decoded);
      if (!Buffer.from(output).equals(Buffer.from(bytes)))
        throw new Error("Different bytes");
    } else throw new Error("Unsupported package");
  } catch (error) {
    failures.push({
      transaction: fixture.transaction,
      error: String(error.message || error).split("\n")[0],
    });
  }
  const failure = failures.find(
    (item) => item.transaction === fixture.transaction,
  );
  outcomes.push({
    transaction: fixture.transaction,
    format: fixture.format,
    result: failure ? "failed" : "passed",
    ...(failure ? { error: failure.error } : {}),
  });
  if (!failure) {
    if (fixture.format === "v2") v2++;
    else controls++;
  }
}
console.log(
  JSON.stringify({
    package: pkg,
    installPin,
    version,
    fixtures: wires.length,
    passed: wires.length - failures.length,
    controls_passed: controls,
    v2_passed: v2,
    outcomes,
    failures,
  }),
);
