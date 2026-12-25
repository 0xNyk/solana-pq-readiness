import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { postQuantum, rpc } from "../replay/edgenet.mjs";

const shapes = JSON.parse(
  readFileSync(new URL("../replay/edgenet-shapes.in.json", import.meta.url), "utf8"),
);
const payer = postQuantum(new Uint8Array(32).fill(7));
const blockhash = "11111111111111111111111111111111";

const makeResponse = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: new Headers(headers),
  text: async () => body,
});

const withMockFetch = async (fn, body) => {
  const original = globalThis.fetch;
  globalThis.fetch = fn;
  try {
    return await body();
  } finally {
    globalThis.fetch = original;
  }
};

test("rpc rejects HTTP 429 and 5xx transport errors instead of returning refusal objects", async () => {
  for (const [status, payload] of [
    [429, "Too Many Requests"],
    [429, JSON.stringify({ error: { code: 429, message: "rate limited" } })],
    [502, "<html>Bad Gateway</html>"],
    [503, JSON.stringify({ jsonrpc: "2.0", error: { code: -32005, message: "Node is behind" }, id: 1 })],
    [400, "Bad Request"],
  ]) {
    let calls = 0;
    await withMockFetch(
      async () => {
        calls += 1;
        return makeResponse(status, payload);
      },
      async () => {
        await assert.rejects(
          () => rpc("simulateTransaction", [], { retries: 1, backoffMs: 0, sleep: async () => {} }),
          new RegExp(`HTTP ${status}`),
        );
      },
    );
    assert.equal(calls, status === 429 || status >= 500 ? 2 : 1);
  }
});

test("rpc retries transient 429/5xx responses up to the bound and succeeds when recovered", async () => {
  let calls = 0;
  const reply = await withMockFetch(
    async () => {
      calls += 1;
      if (calls === 1) return makeResponse(429, "Too Many Requests");
      if (calls === 2) return makeResponse(503, "Service Unavailable");
      return makeResponse(
        200,
        JSON.stringify({ jsonrpc: "2.0", id: 1, result: { value: { err: null } } }),
      );
    },
    () => rpc("simulateTransaction", [], { retries: 3, backoffMs: 0, sleep: async () => {} }),
  );
  assert.equal(calls, 3);
  assert.deepEqual(reply.result, { value: { err: null } });
});

test("rpc rejects non-JSON and invalid JSON-RPC payloads on HTTP 200", async () => {
  for (const payload of ["not json", JSON.stringify({ message: "proxy error" }), JSON.stringify({ jsonrpc: "2.0", id: 1 })]) {
    await withMockFetch(
      async () => makeResponse(200, payload),
      async () => {
        await assert.rejects(
          () => rpc("simulateTransaction", [], { retries: 0, backoffMs: 0, sleep: async () => {} }),
          /non-JSON|invalid JSON-RPC/,
        );
      },
    );
  }
});

test("simulate records real JSON-RPC refusals and simulation outcomes, but fails on RPC/transport errors", async () => {
  const { simulate } = await import("../replay/edgenet_shapes.mjs");
  const sample = shapes[0];

  // Real JSON-RPC refusal (-32602) is recorded as refused.
  const refused = await simulate(sample, false, {
    payer,
    blockhash,
    rpc: async () => ({
      jsonrpc: "2.0",
      id: 1,
      error: { code: -32602, message: "base64 encoded data too large: 11212 bytes" },
    }),
  });
  assert.equal(refused.refused, "base64 encoded data too large: 11212 bytes");
  assert.equal(refused.simulation, null);

  // Successful simulation and runtime simulation errors keep refused === null.
  const ok = await simulate(sample, false, {
    payer,
    blockhash,
    rpc: async () => ({ jsonrpc: "2.0", id: 1, result: { value: { err: null } } }),
  });
  assert.equal(ok.refused, null);
  assert.equal(ok.simulation, "ok");

  const sigFail = await simulate(sample, true, {
    payer,
    blockhash,
    rpc: async () => ({
      jsonrpc: "2.0",
      id: 1,
      result: { value: { err: "SignatureFailure" } },
    }),
  });
  assert.equal(sigFail.refused, null);
  assert.equal(sigFail.simulation, "SignatureFailure");

  // Non-refusal JSON-RPC server error (-32603 / -32005) fails loudly instead of recording a refusal.
  await assert.rejects(
    () =>
      simulate(sample, false, {
        payer,
        blockhash,
        rpc: async () => ({
          jsonrpc: "2.0",
          id: 1,
          error: { code: -32603, message: "Internal error" },
        }),
      }),
    /-32603/,
  );

  // End-to-end with rpc() + HTTP 502 must reject rather than recording HTML as refused.
  await withMockFetch(
    async () => makeResponse(502, "<html>Bad Gateway</html>"),
    async () => {
      await assert.rejects(
        () =>
          simulate(sample, false, {
            payer,
            blockhash,
            rpc: (method, params) =>
              rpc(method, params, { retries: 0, backoffMs: 0, sleep: async () => {} }),
          }),
        /HTTP 502/,
      );
    },
  );
});
