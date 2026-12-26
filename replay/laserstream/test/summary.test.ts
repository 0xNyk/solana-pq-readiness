import { test } from "node:test";
import assert from "node:assert/strict";
import { createBenchmark, toMarkdown } from "../src/report.ts";
import { ScenarioAccumulator } from "../src/aggregate.ts";
import { offlineSamples } from "../src/offline.ts";

const samples = offlineSamples().slice(0, 2);

test("summary keeps exact medians while retaining rows only on request", () => {
  const summary = createBenchmark("offline");
  const rows = createBenchmark("offline", { rows: true });
  for (let slot = 1; slot <= 4; slot++) {
    const block = { ...samples[slot % samples.length], slot };
    summary.addBlock(block);
    rows.addBlock(block);
  }
  const a = summary.finish("offline");
  const b = rows.finish("offline");
  assert.deepEqual(a.bench.totals.scenarios, b.bench.totals.scenarios);
  assert.equal(a.rows.length, 0);
  assert.equal(b.rows.length, 4);
  assert.equal(b.rows[0].slot, 1);
  assert.match(b.rows[0].inspectorUrl, /transactions\/\?sig=.*#inspector$/);
  assert.match(
    toMarkdown(a.bench),
    /\[inspect\]\(https:\/\/solpq.xyz\/transactions\/\?sig=/,
  );
});

test("unencodable transactions do not dilute byte expansion", () => {
  const totals = new ScenarioAccumulator();
  totals.add(3_734, 100);
  totals.add(null, 10_000);
  assert.equal(totals.originalWireBytes(), 100);
  assert.equal(totals.stats().modeledBytes / totals.originalWireBytes(), 37.34);
});

test("median handles even, odd and repeated middle sizes", () => {
  const counts = new ScenarioAccumulator();
  for (const size of [11, 3, 7, 30]) counts.add(size, 1);
  assert.equal(counts.stats().medianBytes, 9);
  counts.add(7, 1);
  assert.equal(counts.stats().medianBytes, 7);
  counts.add(7, 1);
  assert.equal(counts.stats().medianBytes, 7);
});

test("a legacy row with 256 instructions stays in totals but has no V2 size", () => {
  const input = samples[0].txs[0];
  const baseline = createBenchmark("rpc-sample");
  baseline.addBlock({ ...samples[0], source: "rpc", txs: [input] });
  const reference = baseline.finish("test").bench.totals;
  // One legacy signature, two static keys, a blockhash and 256 empty instructions.
  const raw = Uint8Array.from([
    1,
    ...new Uint8Array(64),
    1,
    0,
    1,
    2,
    ...new Uint8Array(96),
    128,
    2,
    ...Array(256).fill([1, 0, 0]).flat(),
  ]);
  const both = createBenchmark("rpc-sample");
  both.addBlock({
    ...samples[0],
    source: "rpc",
    txs: [
      input,
      {
        raw,
        rpcVersion: "legacy",
        meta: {
          err: null,
          preBalances: [1, 0],
          postBalances: [1, 0],
          loadedWritable: [],
          loadedReadonly: [],
        },
      },
    ],
  });
  const { bench } = both.finish("test");
  for (const result of [bench.totals, bench.blocks[0]]) {
    assert.equal(result.nonVoteTransactions, 2);
    assert.equal(result.decodeErrors, 0);
    assert.equal(result.unencodableAsV2, 1);
    assert.equal(
      result.originalWireBytes,
      reference.originalWireBytes + raw.length,
    );
    assert.deepEqual(result.expansionRatio, reference.expansionRatio);
    assert.deepEqual(result.scenarios, reference.scenarios);
  }
});
