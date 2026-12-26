import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { RowOutput } from "../src/row-output.ts";
import type { OutputRow } from "../src/report.ts";

const row = {
  seq: 0,
  slot: 1,
  inspectorUrl: "https://solpq.xyz/transactions/?sig=x#inspector",
} as OutputRow;

test("rows publish as one JSON array and leave no temporary files", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "solpq-rows-"));
  try {
    const output = new RowOutput(directory);
    output.append(row);
    output.append({ ...row, seq: 1 });
    const target = output.publish("rows.json");
    assert.equal(
      await readFile(target, "utf8"),
      JSON.stringify([row, { ...row, seq: 1 }], null, 1) + "\n",
    );
    assert.deepEqual(await readdir(directory), ["rows.json"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rows never replace an existing report and clean up their temporary file", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "solpq-rows-"));
  try {
    await writeFile(path.join(directory, "rows.json"), "previous\n");
    const output = new RowOutput(directory);
    output.append(row);
    assert.throws(() => output.publish("rows.json"), /Refusing to overwrite/);
    assert.equal(
      await readFile(path.join(directory, "rows.json"), "utf8"),
      "previous\n",
    );
    assert.deepEqual(await readdir(directory), ["rows.json"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("aborting removes an unpublished rows file", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "solpq-rows-"));
  try {
    const output = new RowOutput(directory);
    output.append(row);
    output.abort();
    assert.deepEqual(await readdir(directory), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("an empty report is still valid JSON", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "solpq-rows-"));
  try {
    const output = new RowOutput(directory);
    const target = output.publish("rows.json");
    assert.deepEqual(JSON.parse(await readFile(target, "utf8")), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
