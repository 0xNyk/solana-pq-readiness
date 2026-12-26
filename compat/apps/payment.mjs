// Rebuild the Explorer parser from its reviewed Git tree, even if a checkout
// has local edits. No wallet, RPC connection or signing key is needed.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const cwd = fileURLToPath(new URL(".", import.meta.url));
const root = join(cwd, "../..");
const read = (path) => readFileSync(join(root, path));
const json = (path) => JSON.parse(read(path));
const hash = (data) => createHash("sha256").update(data).digest("hex");
const repo = "solana-foundation/explorer";
const project = json("compat/projects.json")[repo];
const folder = "packages/parsers/src/transaction";
const cache = join(cwd, ".src", repo.replace("/", "-"));
const git = (...args) =>
  execFileSync("git", args, { cwd: cache, encoding: "utf8" });
function explorer() {
  mkdirSync(cache, { recursive: true });
  if (!existsSync(join(cache, ".git"))) {
    git("init", "-q");
    git("remote", "add", "origin", "https://github.com/" + repo);
  }
  const tree = project.commit + ":" + folder;
  try {
    git("cat-file", "-e", tree);
  } catch {
    git("fetch", "--depth=1", "https://github.com/" + repo, project.commit);
  }
  assert.equal(git("rev-parse", tree).trim(), project.objects[folder]);
  const dest = mkdtempSync(join(cwd, ".src", "reader-"));
  try {
    writeFileSync(join(dest, "package.json"), '{"type":"commonjs"}');
    for (const file of git("ls-tree", "--name-only", tree).split("\n")) {
      if (!/^[\w-]+\.ts$/.test(file)) continue;
      const text = git("show", tree + "/" + file);
      const built = ts.transpileModule(text, {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      });
      writeFileSync(join(dest, file.replace(/\.ts$/, ".js")), built.outputText);
    }
    const load = createRequire(import.meta.url);
    return {
      ...load(join(dest, "wire.js")),
      ...load(join(dest, "transaction-id.js")),
    };
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
}
const record = json("data/payment.json");
const bytes = Buffer.from(record.wire, "base64");
const { decodeWireTransaction, computeTransactionId } = explorer();
const tx = decodeWireTransaction(new Uint8Array(bytes));
assert.equal(tx.version, 2);
assert.equal(tx.signatures.length, 1);
const msg = tx.compiledMessage;
assert.equal(msg.numInstructions, 1);
assert.equal(
  msg.staticAccounts[msg.instructionHeaders[0].programAccountIndex],
  "11111111111111111111111111111111",
);
const payload = msg.instructionPayloads[0];
assert.equal(payload.instructionAccountIndices.length, 2);
const [source, destination] = payload.instructionAccountIndices.map(
  (i) => msg.staticAccounts[i],
);
const data = Buffer.from(payload.instructionData);
assert.equal(data.length, 12);
assert.equal(data.readUInt32LE(), 2);
const transfer = {
  source,
  destination,
  lamports: Number(data.readBigUInt64LE(4)),
};
const id = computeTransactionId(tx.messageBytes);
assert.deepEqual(transfer, record.transfer);
assert.equal(id, record.id);
const rust = JSON.parse(
  execFileSync(
    "cargo",
    [
      "run",
      "--quiet",
      "--locked",
      "--manifest-path",
      "compat/edgenet/Cargo.toml",
      "--",
      "--payment",
    ],
    { cwd: root, encoding: "utf8" },
  ),
);
assert.deepEqual(rust.transfer, transfer);
assert.equal(rust.message, Buffer.from(tx.messageBytes).toString("base64"));
execFileSync(process.execPath, ["compat/js/payment.mjs"], { cwd: root });
const lock = read("compat/edgenet/Cargo.lock").toString();
const pin = lock.match(
  /name = "agave-transaction-view"\nversion = "[^"]+"\nsource = "git\+https:\/\/github.com\/blueshift-gg\/agave-sdk[^#]+#([0-9a-f]{40})"/,
);
assert(pin);
const result = {
  schemaVersion: 1,
  scenario: "edgenet.system-transfer.v1",
  mode: "offline-replay",
  receipt: {
    genesis: record.genesis,
    slot: record.slot,
    observedAt: record.observedAt,
    transactionId: id,
    wireSha256: hash(bytes),
    bytes: bytes.length,
    transfer,
  },
  messageSha256: hash(tx.messageBytes),
  readers: [
    {
      name: "Solana Explorer",
      repo,
      revision: project.commit,
      entry: "decodeWireTransaction",
      usesKit: json("compat/apps/node_modules/@solana/kit/package.json")
        .version,
      checks: ["transfer", "message", "transactionId"],
    },
    {
      name: "Agave transaction view",
      repo: "blueshift-gg/agave-sdk",
      revision: pin[1],
      entry: "TransactionView::try_new_sanitized",
      checks: ["transfer", "message"],
    },
    {
      name: "Solana Kit",
      repo: "anza-xyz/kit",
      revision: record.kit.version,
      entry: "getTransactionDecoder",
      checks: ["transfer", "transactionId", "roundTrip"],
    },
  ],
  inputs: Object.fromEntries(
    [
      "data/payment.json",
      "compat/apps/payment.mjs",
      "compat/apps/package-lock.json",
      "compat/js/payment.mjs",
      "compat/js/package-lock.json",
      "compat/edgenet/Cargo.lock",
      "compat/edgenet/Cargo.toml",
      "compat/edgenet/src/main.rs",
    ].map((path) => [path, hash(read(path))]),
  ),
};
const output = "data/interop-payment.json";
if (process.argv[2] === "--record") {
  writeFileSync(
    join(root, output),
    JSON.stringify(
      {
        ...result,
        testedAt: new Date().toISOString(),
        toolchain: {
          node: process.version,
          rust: execFileSync("rustc", ["--version"], {
            encoding: "utf8",
          }).trim(),
        },
      },
      null,
      2,
    ) + "\n",
  );
} else {
  const { testedAt, toolchain, ...saved } = json(output);
  assert.deepEqual(result, saved);
}
console.log("Explorer, Agave and Kit agreed on the recorded transfer.", id);
