// Runs saved transactions and an off-curve owner through published wallet packages.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import * as phantom from "@phantom/parsers";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import * as token from "@solana/spl-token";
import * as program from "@solana-program/token";

const require = createRequire(import.meta.url);
const installed = (name) =>
  JSON.parse(
    readFileSync(new URL(`node_modules/${name}/package.json`, import.meta.url)),
  ).version;
const wires = JSON.parse(
  readFileSync(new URL("../wires.json", import.meta.url)),
);
const print = (sdk, check, subject, run) => {
  let result;
  try {
    result = run();
  } catch (error) {
    result = "error: " + (String(error.message).split("\n")[0] || error.name);
  }
  console.log(
    JSON.stringify({ sdk, version: installed(sdk), check, subject, result }),
  );
};

for (const { format, bytes, wire } of wires) {
  const raw = Buffer.from(wire, "base64");
  const { parsed } = await phantom.parseToKmsTransaction(
    new Uint8Array(raw),
    "solana:mainnet",
  );
  print("@phantom/parsers", "forwards bytes", `${format} ${bytes} B`, () =>
    Buffer.from(parsed, "base64url").equals(raw) ? "unchanged" : "changed",
  );
  const signed = phantom.parseSolanaSignedTransaction(
    raw.toString("base64url"),
  );
  print(
    "@phantom/parsers",
    "reads signed transaction",
    `${format} ${bytes} B`,
    () => (signed ? "read" : "returns null"),
  );
}

// Solflare hands the signed bytes to whichever web3.js it resolves.
const solflare = createRequire(
  require.resolve("@solflare-wallet/sdk/package.json"),
);
const own = solflare("@solana/web3.js");
const { version } = solflare("@solana/web3.js/package.json");
for (const { format, bytes, wire } of wires.filter(
  (w) => w.format !== "legacy",
)) {
  const raw = Buffer.from(wire, "base64");
  print(
    "@solflare-wallet/sdk",
    `reads signed transaction (web3.js ${version})`,
    `${format} ${bytes} B`,
    () => {
      const tx = own.VersionedTransaction.deserialize(Buffer.from(raw));
      if (format !== "v2") return "read";
      if (tx.version !== 2) throw new Error("Not decoded as V2");
      try {
        return Buffer.from(tx.serialize()).equals(raw)
          ? "exact"
          : "different bytes";
      } catch {
        return "read only";
      }
    },
  );
}

const [owner] = PublicKey.findProgramAddressSync(
  [Buffer.from("pq")],
  SystemProgram.programId,
);
const mint = PublicKey.default;
const same = token.getAssociatedTokenAddressSync(mint, owner, true).toBase58();
print("@solana/spl-token", "off-curve owner", "default arguments", () =>
  token.getAssociatedTokenAddressSync(mint, owner).toBase58() === same
    ? "derives"
    : "different address",
);
const [address] = await program.findAssociatedTokenPda({
  owner: owner.toBase58(),
  mint: mint.toBase58(),
  tokenProgram: program.TOKEN_PROGRAM_ADDRESS,
});
print("@solana-program/token", "off-curve owner", "default arguments", () =>
  address === same ? "derives" : "different address",
);
