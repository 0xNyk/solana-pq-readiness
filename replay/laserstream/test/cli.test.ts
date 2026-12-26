import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = fileURLToPath(new URL("..", import.meta.url));
const cli = path.join(root, "src", "cli.ts");

async function invoke(...args: string[]) {
  return run(process.execPath, ["--import", "tsx", cli, ...args], {
    cwd: root,
    env: { ...process.env, HELIUS_API_KEY: "" },
  });
}

test("offline mode writes a benchmark, rows, and a modeled-only report", async () => {
  const out = await mkdtemp(path.join(tmpdir(), "solpq-laserstream-"));
  try {
    await invoke("--mode", "offline", "--rows", "--out", out);
    const files = await readdir(out);
    const jsonFile = files.find((name) => /^benchmark-.*\.json$/.test(name));
    const markdownFile = files.find((name) => /^benchmark-.*\.md$/.test(name));
    const rowsFile = files.find((name) => /^rows-.*\.json$/.test(name));
    assert.ok(jsonFile);
    assert.ok(markdownFile);
    assert.ok(rowsFile);

    const benchmark = JSON.parse(
      await readFile(path.join(out, jsonFile), "utf8"),
    );
    const rows = JSON.parse(await readFile(path.join(out, rowsFile), "utf8"));
    const markdown = await readFile(path.join(out, markdownFile), "utf8");
    assert.equal(benchmark.mode, "offline");
    assert.equal(benchmark.totals.nonVoteTransactions, 20);
    assert.equal(rows.length, 20);
    assert.equal(benchmark.totals.decodeErrors, 0);
    assert.equal(benchmark.totals.slots.length, 18);
    assert.doesNotMatch(markdown, /Live part|Data: Helius|streamed via Helius/);
    assert.ok(
      benchmark.blocks.every((b: { source: string }) => b.source === "offline"),
    );
    assert.match(markdown, /Modeled wire sizes/);
    assert.match(markdown, /No ML-DSA-44 transaction/);
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("offline mode rejects a live block count before writing output", async () => {
  const out = await mkdtemp(path.join(tmpdir(), "solpq-laserstream-"));
  try {
    await assert.rejects(
      invoke("--mode", "offline", "--blocks", "3", "--out", out),
      /--blocks is unavailable in offline mode/,
    );
    assert.deepEqual(await readdir(out), []);
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("live modes still require the API key", async () => {
  await assert.rejects(
    invoke("--mode", "rpc-sample", "--blocks", "1"),
    /HELIUS_API_KEY is not set/,
  );
});
