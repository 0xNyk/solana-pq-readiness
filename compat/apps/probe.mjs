// Calls the transaction readers that these projects publish. Solana Explorer has no package and the OKX
// packages are published without code, so both are compiled from the commits in projects.json.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { getTransactionEncoder } from "@solana/kit";
import { deserializeRawTransaction } from "@streamflow/common";
import loadTrezor from "@trezor/network-solana/runtime";
import { decodeTransactionFromPayload } from "@x402/svm";
import ts from "typescript";

import { check, checkSizes } from "../read.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const projects = JSON.parse(readFileSync(join(here, "../projects.json")));
const kitV2 = (transaction) => transaction.messageBytes[0] === 0x82;
// x402 logs every payload it refuses.
console.error = () => {};

await check("x402-foundation/x402", "@x402/svm", "2.35.0", {
  read: (bytes) =>
    decodeTransactionFromPayload({ transaction: bytes.toString("base64") }),
  write: (transaction) => getTransactionEncoder().encode(transaction),
  isV2: kitV2,
});
await check("streamflow-finance/js-sdk", "@streamflow/common", "13.5.0", {
  read: (bytes) =>
    deserializeRawTransaction(bytes.toString("base64")).transaction,
  write: (transaction) => transaction.serialize(),
  isV2: (transaction) => transaction.version === 2,
});
let trezor = loadTrezor;
while (typeof trezor === "function" || trezor.default)
  trezor = typeof trezor === "function" ? await trezor() : trezor.default;
await check("trezor/trezor-suite", "@trezor/network-solana", "10.0.1", {
  read: (bytes) => trezor.createTransactionShimFromHex(bytes.toString("hex")),
  write: (transaction) => Buffer.from(transaction.serialize(), "hex"),
  isV2: (transaction) => transaction.serializeMessage().startsWith("82"),
});

/** Compile one folder of a pinned commit to CommonJS, as the project's own build does. */
function compile(repo, folder, out) {
  const { commit } = projects[repo];
  const source = join(here, ".src", repo.replace("/", "-"));
  const git = (...args) =>
    execFileSync("git", ["-C", source, ...args], { encoding: "utf8" }).trim();
  if (!existsSync(join(source, ".git"))) {
    mkdirSync(source, { recursive: true });
    git("init", "-q");
    git("remote", "add", "origin", `https://github.com/${repo}`);
  }
  try {
    git("cat-file", "-e", commit);
  } catch {
    git("fetch", "-q", "--depth", "1", "origin", commit);
  }
  git("-c", "core.symlinks=false", "checkout", "-q", commit, "--", folder);
  const root = join(source, folder);
  for (const entry of readdirSync(root, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    const from = join(entry.parentPath, entry.name);
    const to = join(out, relative(root, from));
    mkdirSync(dirname(to), { recursive: true });
    if (/(?<!\.d)\.ts$/.test(from)) {
      const { outputText } = ts.transpileModule(readFileSync(from, "utf8"), {
        compilerOptions: {
          module: "commonjs",
          target: "es2022",
          esModuleInterop: true,
        },
      });
      writeFileSync(to.replace(/\.ts$/, ".js"), outputText);
    } else if (/\.js(on)?$/.test(from)) copyFileSync(from, to);
  }
}

const built = join(here, ".src/node_modules");
const okx = "okx/js-wallet-sdk";
for (const name of ["coin-base", "coin-solana"])
  compile(okx, `bu-packages/${name}/src`, join(built, "@okxweb3", name));
const explorer = "solana-foundation/explorer";
compile(
  explorer,
  "packages/parsers/src/transaction",
  join(built, "explorer-transaction"),
);
// The compiled files are CommonJS inside an ES module package.
writeFileSync(join(built, "package.json"), '{"type":"commonjs"}\n');
const version = (repo) => projects[repo].version;

const { web3 } = require(join(built, "@okxweb3/coin-solana/index.js"));
await check(okx, projects[okx].package, version(okx), {
  read: (bytes) => web3.VersionedTransaction.deserialize(new Uint8Array(bytes)),
  write: (transaction) => transaction.serialize(),
  isV2: (transaction) => transaction.version === 2,
});

const { decodeWireTransaction } = require(
  join(built, "explorer-transaction/wire.js"),
);
const { getBase58Encoder } = require("@solana/kit");
const raw = (signature) => Buffer.from(getBase58Encoder().encode(signature));
const explorerReader = {
  read: (bytes) => decodeWireTransaction(new Uint8Array(bytes)),
  // Explorer only reads. Joining its decoded parts again shows that it kept every signature and key.
  write: ({ version, messageBytes, signatures }) => {
    if (version === 1)
      return Buffer.concat([
        messageBytes,
        ...signatures.map((s) => raw(s.signature)),
      ]);
    if (version !== 2)
      return Buffer.concat([
        Buffer.from([signatures.length]),
        ...signatures.map((s) => raw(s.signature)),
        messageBytes,
      ]);
    return Buffer.concat([
      messageBytes,
      ...signatures.flatMap((s) =>
        s.scheme === "ed25519"
          ? [Buffer.from([0]), raw(s.signature)]
          : [
              Buffer.from([1, s.bump]),
              Buffer.from(s.mlDsaPublicKey),
              Buffer.from(s.signature),
            ],
      ),
    ]);
  },
  isV2: (transaction) => transaction.version === 2,
};
await check(
  explorer,
  projects[explorer].package,
  version(explorer),
  explorerReader,
);
await checkSizes(explorer, explorerReader);
