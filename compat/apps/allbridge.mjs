// Replay the pinned project's private response reader. No live Jupiter calls.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { VersionedTransaction } from "@solana/web3.js";

const repo = "allbridge-io/allbridge-core-js-sdk";
const commit = "430762bfa18d748a9b61e2b0cf0bf04301b10c02";
const path = "src/services/bridge/sol/jupiter-service.ts";
const sha256 =
  "353b5a2bb7a10d86256a24d9e3c4abc37ee699c5f3d0f92feb1d47302379a75a";
const source = await fetch(
  `https://raw.githubusercontent.com/${repo}/${commit}/${path}`,
  { signal: AbortSignal.timeout(30000) },
);
assert.ok(source.ok, "Pinned source unavailable");
const code = Buffer.from(await source.arrayBuffer());
assert.equal(
  createHash("sha256").update(code).digest("hex"),
  sha256,
  "Unexpected source file",
);
const sdk = "@solana/web3.js";
const version = createRequire(import.meta.url)(sdk + "/package.json").version;
assert.equal(version, "1.98.4");
const js = ts.transpileModule(code.toString(), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const wires = JSON.parse(
  readFileSync(new URL("../wires.json", import.meta.url)),
);
const outcomes = [];
for (const { transaction, format, wire, bytes } of wires) {
  const input = Buffer.from(wire, "base64");
  assert.equal(input.length, bytes);
  let attempted = false,
    refusal;
  const modules = new Map([
    [
      sdk,
      {
        VersionedTransaction: {
          deserialize(buf) {
            assert.deepEqual(buf, input);
            attempted = true;
            try {
              return VersionedTransaction.deserialize(buf);
            } catch (error) {
              refusal = error;
              throw error;
            }
          },
        },
      },
    ],
    [
      "@solana/spl-token",
      { NATIVE_MINT: "So11111111111111111111111111111111111111112" },
    ],
    [
      "axios",
      {
        default: {
          get: async () => ({ data: { inAmount: "1" } }),
          post: async () => ({ data: { swapTransaction: wire } }),
        },
      },
    ],
    ...[
      "big.js",
      "../../../chains",
      "../../../exceptions",
      "../../../models",
      "../../../utils/calculation",
      "../../utils/sol/compute-budget",
    ].map((key) => [key, {}]),
  ]);
  const exports = {};
  runInNewContext(
    js,
    {
      exports,
      Buffer,
      require(name) {
        assert.ok(modules.has(name), name);
        return modules.get(name);
      },
    },
    { timeout: 2000 },
  );
  const reader = new exports.JupiterService(
    {},
    { jupiterUrl: "https://fixture.invalid" },
  );
  let result;
  try {
    const { tx } = await reader.getJupiterSwapTx(
      "fixture",
      "fixture",
      "1",
      true,
    );
    assert.ok(attempted && !refusal);
    assert.equal(
      tx.version,
      format === "legacy" ? "legacy" : Number(format.slice(1)),
    );
    assert.deepEqual(Buffer.from(tx.serialize()), input);
    result = "roundtrip";
  } catch (error) {
    if (!attempted || !refusal || error !== refusal) throw error;
    result = "decode_failed";
  }
  outcomes.push({
    transaction,
    format,
    bytes,
    result,
    wireSha256: createHash("sha256").update(input).digest("hex"),
  });
}
const record = {
  repo,
  commit,
  path,
  sha256,
  sdk,
  version,
  method: "JupiterService.getJupiterSwapTx",
  outcomes,
};
const file = new URL("../../data/allbridge-reader.json", import.meta.url);
if (process.argv[2] === "--record") {
  writeFileSync(
    file,
    JSON.stringify({ ...record, testedAt: new Date().toISOString() }, null, 2) +
      "\n",
  );
} else {
  const { testedAt, ...saved } = JSON.parse(readFileSync(file));
  assert.deepEqual(
    record,
    saved,
    "Reader outcomes changed. Review before publishing.",
  );
}
console.table(
  outcomes.map(({ format, bytes, result }) => ({ format, bytes, result })),
);
