import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readPinnedSource } from "./pinned-source.mjs";

const body = "export const pinned = true;\n";
const sha256 = createHash("sha256").update(body).digest("hex");
const response = (status, text = "") =>
  new Response(text, { status, statusText: `status ${status}` });

test("retries transient responses and honors Retry-After seconds", async () => {
  const responses = [response(503), response(429), response(200, body)];
  const calls = [];
  const waits = [];
  const result = await readPinnedSource({
    url: "https://example.test/source.ts",
    sha256,
    fetchImpl: async (url) => {
      calls.push(url);
      const current = responses.shift();
      if (current.status === 429) current.headers.set("Retry-After", "7");
      return current;
    },
    sleep: async (milliseconds) => waits.push(milliseconds),
  });

  assert.deepEqual(result, Buffer.from(body));
  assert.equal(calls.length, 3);
  assert.deepEqual(waits, [1000, 7000]);
});

test("retries network and timeout failures with a fresh signal each time", async () => {
  const signals = [];
  let attempts = 0;
  const result = await readPinnedSource({
    url: "https://example.test/source.ts",
    sha256,
    fetchImpl: async (_url, options) => {
      signals.push(options.signal);
      attempts += 1;
      if (attempts === 1) throw new TypeError("network reset");
      if (attempts === 2)
        throw new DOMException("request timed out", "TimeoutError");
      return response(200, body);
    },
    sleep: async () => {},
  });

  assert.deepEqual(result, Buffer.from(body));
  assert.equal(signals.length, 3);
  assert.notEqual(signals[0], signals[1]);
  assert.notEqual(signals[1], signals[2]);
});

test("does not retry a non-transient HTTP response", async () => {
  let attempts = 0;
  await assert.rejects(
    readPinnedSource({
      url: "https://example.test/missing.ts",
      sha256,
      fetchImpl: async () => {
        attempts += 1;
        return response(404);
      },
      sleep: async () => {},
    }),
    /404/,
  );
  assert.equal(attempts, 1);
});

test("reports the transient status after three exhausted attempts", async () => {
  let attempts = 0;
  await assert.rejects(
    readPinnedSource({
      url: "https://example.test/source.ts",
      sha256,
      fetchImpl: async () => {
        attempts += 1;
        return response(502);
      },
      sleep: async () => {},
    }),
    /502/,
  );
  assert.equal(attempts, 3);
});

test("rejects a downloaded source whose digest does not match without retrying", async () => {
  let attempts = 0;
  await assert.rejects(
    readPinnedSource({
      url: "https://example.test/source.ts",
      sha256,
      fetchImpl: async () => {
        attempts += 1;
        return response(200, "changed");
      },
      sleep: async () => {},
    }),
    /Unexpected source file/,
  );
  assert.equal(attempts, 1);
});

test("verifies a local source without calling the network", async () => {
  const directory = await mkdtemp(join(tmpdir(), "solpq-pinned-source-"));
  const path = join(directory, "source.ts");
  const calls = [];
  try {
    await writeFile(path, body);
    assert.deepEqual(
      await readPinnedSource({
        url: "https://example.test/should-not-fetch.ts",
        sourceFile: path,
        sha256,
        fetchImpl: async () => {
          calls.push(true);
          throw Error("network must not be used");
        },
      }),
      Buffer.from(body),
    );
    await assert.rejects(
      readPinnedSource({
        url: "https://example.test/should-not-fetch.ts",
        sourceFile: path,
        sha256: "0".repeat(64),
        fetchImpl: async () => {
          calls.push(true);
          throw Error("network must not be used");
        },
      }),
      /Unexpected source file/,
    );
    await assert.rejects(
      readPinnedSource({
        url: "https://example.test/should-not-fetch.ts",
        sourceFile: join(directory, "missing.ts"),
        sha256,
        fetchImpl: async () => {
          calls.push(true);
          throw Error("network must not be used");
        },
      }),
      /ENOENT/,
    );
    assert.deepEqual(calls, []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("stops when the server asks for a wait beyond the retry budget", async () => {
  await assert.rejects(
    readPinnedSource({
      url: "https://example.test/source.ts",
      sha256,
      fetchImpl: async () =>
        new Response(null, { status: 429, headers: { "Retry-After": "120" } }),
      sleep: async () => assert.fail("must not retry early"),
    }),
    /429/,
  );
});

test("retries if the timeout aborts a partially read body", async () => {
  let calls = 0;
  const bytes = await readPinnedSource({
    url: "https://example.test/source.ts",
    sha256,
    fetchImpl: async () => {
      if (++calls > 1) return response(200, body);
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.error(new DOMException("body aborted", "AbortError"));
          },
        }),
      );
    },
    sleep: async () => {},
  });
  assert.equal(calls, 2);
  assert.deepEqual(bytes, Buffer.from(body));
});
