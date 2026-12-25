import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

type RpcOptions = {
  fetchImpl?: typeof fetch;
  retries?: number;
  backoffMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

type RpcReply = {
  jsonrpc?: string;
  id?: number;
  result?: unknown;
  error?: { code?: unknown; message?: unknown } | null;
};

type EdgenetModule = {
  postQuantum: (seed: Uint8Array) => {
    address: Buffer;
    sign: (m: Uint8Array, context?: Uint8Array) => Buffer;
  };
  rpc: (
    method: string,
    params: unknown[],
    options?: RpcOptions,
  ) => Promise<RpcReply>;
};

type Shape = {
  slot: number;
  index: number;
  bytes: number;
  programs: string;
  ed25519: number[];
  message: string;
};

type SimulationOutcome = {
  signers: number;
  ed25519_signers: number;
  refused: string | null;
  simulation: unknown;
};

type ShapesModule = {
  simulate: (
    shape: Shape,
    tamper: boolean,
    opts: {
      payer: ReturnType<EdgenetModule["postQuantum"]>;
      blockhash: string;
      rpc: (method: string, params: unknown[]) => Promise<RpcReply>;
    },
  ) => Promise<SimulationOutcome>;
};

const importEsm = new Function("specifier", "return import(specifier)") as <T>(
  specifier: string,
) => Promise<T>;

const moduleUrl = (rel: string) =>
  pathToFileURL(resolve(process.cwd(), rel)).href;

const shapes: Shape[] = JSON.parse(
  readFileSync(resolve(process.cwd(), "replay/edgenet-shapes.in.json"), "utf8"),
);
const blockhash = "11111111111111111111111111111111";

function makeResponse(
  status: number,
  body: string | (() => Promise<string>),
  headers: Record<string, string> = {},
): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    text: typeof body === "function" ? body : async () => body,
  } as Response;
}

test("rpc rejects HTTP 429 and 5xx transport errors instead of returning refusal objects", async () => {
  const { rpc } = await importEsm<EdgenetModule>(
    moduleUrl("replay/edgenet.mjs"),
  );
  const cases: Array<[number, string]> = [
    [429, "Too Many Requests"],
    [429, JSON.stringify({ error: { code: 429, message: "rate limited" } })],
    [502, "<html>Bad Gateway</html>"],
    [
      503,
      JSON.stringify({
        jsonrpc: "2.0",
        error: { code: -32005, message: "Node is behind" },
        id: 1,
      }),
    ],
    [400, "Bad Request"],
  ];
  for (const [status, payload] of cases) {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return makeResponse(status, payload);
    }) as typeof fetch;
    await expect(
      rpc("simulateTransaction", [], {
        fetchImpl,
        retries: 1,
        backoffMs: 0,
        sleep: async () => {},
      }),
    ).rejects.toThrow(new RegExp(`HTTP ${status}`));
    expect(calls).toBe(status === 429 || status >= 500 ? 2 : 1);
  }
});

test("rpc retries transient 429/5xx responses and honors Retry-After seconds and HTTP-dates", async () => {
  const { rpc } = await importEsm<EdgenetModule>(
    moduleUrl("replay/edgenet.mjs"),
  );
  const delays: number[] = [];
  let calls = 0;
  const futureDate = new Date(Date.now() + 3_000).toUTCString();
  const pastDate = new Date(Date.now() - 5_000).toUTCString();
  const fetchImpl = (async () => {
    calls += 1;
    if (calls === 1)
      return makeResponse(429, "Too Many Requests", { "retry-after": "2" });
    if (calls === 2)
      return makeResponse(429, "Too Many Requests", { "retry-after": "30" });
    if (calls === 3)
      return makeResponse(503, "Service Unavailable", {
        "retry-after": futureDate,
      });
    if (calls === 4)
      return makeResponse(503, "Service Unavailable", {
        "retry-after": pastDate,
      });
    return makeResponse(
      200,
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        result: { value: { err: null } },
      }),
    );
  }) as typeof fetch;

  const reply = await rpc("simulateTransaction", [], {
    fetchImpl,
    retries: 4,
    backoffMs: 250,
    sleep: async (ms) => {
      delays.push(ms);
    },
  });
  expect(calls).toBe(5);
  expect(delays[0]).toBe(2_000);
  expect(delays[1]).toBe(10_000);
  expect(delays[2]).toBeGreaterThan(0);
  expect(delays[2]).toBeLessThanOrEqual(10_000);
  expect(delays[3]).toBe(0);
  expect(reply.result).toEqual({ value: { err: null } });
});

test("rpc retries fetch and body-read transport errors and throws when exhausted", async () => {
  const { rpc } = await importEsm<EdgenetModule>(
    moduleUrl("replay/edgenet.mjs"),
  );

  // Recovers when a body-read failure is followed by a clean 200 response.
  let recoverCalls = 0;
  const recoveringFetch = (async () => {
    recoverCalls += 1;
    if (recoverCalls === 1) {
      return makeResponse(200, async () => {
        throw new Error("socket reset mid-body");
      });
    }
    return makeResponse(
      200,
      JSON.stringify({ jsonrpc: "2.0", id: 1, result: "ok" }),
    );
  }) as typeof fetch;
  const ok = await rpc("getVersion", [], {
    fetchImpl: recoveringFetch,
    retries: 2,
    backoffMs: 0,
    sleep: async () => {},
  });
  expect(recoverCalls).toBe(2);
  expect(ok.result).toBe("ok");

  // Exhausted fetch rejections fail loudly with a transport error.
  let fetchErrCalls = 0;
  const failingFetch = (async () => {
    fetchErrCalls += 1;
    throw new Error("ECONNRESET");
  }) as typeof fetch;
  await expect(
    rpc("simulateTransaction", [], {
      fetchImpl: failingFetch,
      retries: 2,
      backoffMs: 0,
      sleep: async () => {},
    }),
  ).rejects.toThrow(/transport error: ECONNRESET/);
  expect(fetchErrCalls).toBe(3);

  // Exhausted response.text() rejections fail loudly with a transport error.
  let bodyErrCalls = 0;
  const failingBodyFetch = (async () => {
    bodyErrCalls += 1;
    return makeResponse(200, async () => {
      throw new Error("body timeout");
    });
  }) as typeof fetch;
  await expect(
    rpc("simulateTransaction", [], {
      fetchImpl: failingBodyFetch,
      retries: 1,
      backoffMs: 0,
      sleep: async () => {},
    }),
  ).rejects.toThrow(/transport error: body timeout/);
  expect(bodyErrCalls).toBe(2);
});

test("rpc rejects non-JSON, invalid JSON-RPC envelopes, and malformed error payloads on HTTP 200", async () => {
  const { rpc } = await importEsm<EdgenetModule>(
    moduleUrl("replay/edgenet.mjs"),
  );
  const payloads = [
    ["not json", /non-JSON/],
    [JSON.stringify({ message: "proxy error" }), /invalid JSON-RPC/],
    [JSON.stringify({ jsonrpc: "2.0", id: 1 }), /invalid JSON-RPC/],
    [
      JSON.stringify({ jsonrpc: "2.0", id: 1, error: null }),
      /malformed JSON-RPC error/,
    ],
    [
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        error: { code: "bad", message: "oops" },
      }),
      /malformed JSON-RPC error/,
    ],
    [
      JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32602 } }),
      /malformed JSON-RPC error/,
    ],
  ] as const;

  for (const [payload, pattern] of payloads) {
    const fetchImpl = (async () => makeResponse(200, payload)) as typeof fetch;
    await expect(
      rpc("simulateTransaction", [], {
        fetchImpl,
        retries: 0,
        backoffMs: 0,
        sleep: async () => {},
      }),
    ).rejects.toThrow(pattern);
  }
});

test("simulate records real JSON-RPC refusals and simulation outcomes, but fails on RPC/transport errors", async () => {
  const { postQuantum, rpc } = await importEsm<EdgenetModule>(
    moduleUrl("replay/edgenet.mjs"),
  );
  const { simulate } = await importEsm<ShapesModule>(
    moduleUrl("replay/edgenet_shapes.mjs"),
  );
  const payer = postQuantum(new Uint8Array(32).fill(7));
  const sample = shapes[0];

  // Real JSON-RPC refusal (-32602) is recorded as refused.
  const refused = await simulate(sample, false, {
    payer,
    blockhash,
    rpc: async () => ({
      jsonrpc: "2.0",
      id: 1,
      error: {
        code: -32602,
        message: "base64 encoded data too large: 11212 bytes",
      },
    }),
  });
  expect(refused.refused).toBe("base64 encoded data too large: 11212 bytes");
  expect(refused.simulation).toBeNull();

  // Successful simulation and runtime simulation errors keep refused === null.
  const ok = await simulate(sample, false, {
    payer,
    blockhash,
    rpc: async () => ({
      jsonrpc: "2.0",
      id: 1,
      result: { value: { err: null } },
    }),
  });
  expect(ok.refused).toBeNull();
  expect(ok.simulation).toBe("ok");

  const sigFail = await simulate(sample, true, {
    payer,
    blockhash,
    rpc: async () => ({
      jsonrpc: "2.0",
      id: 1,
      result: { value: { err: "SignatureFailure" } },
    }),
  });
  expect(sigFail.refused).toBeNull();
  expect(sigFail.simulation).toBe("SignatureFailure");

  // Non-refusal JSON-RPC server error (-32603) fails loudly instead of recording a refusal.
  await expect(
    simulate(sample, false, {
      payer,
      blockhash,
      rpc: async () => ({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32603, message: "Internal error" },
      }),
    }),
  ).rejects.toThrow(/-32603/);

  // Malformed result/value payloads fail loudly instead of crashing on property access.
  for (const result of [null, {}, { value: null }, { value: "bad" }]) {
    await expect(
      simulate(sample, false, {
        payer,
        blockhash,
        rpc: async () => ({ jsonrpc: "2.0", id: 1, result }),
      }),
    ).rejects.toThrow(/returned no result\.value/);
  }

  // End-to-end with rpc() + HTTP 502 must reject rather than recording HTML as refused.
  const badGateway = (async () =>
    makeResponse(502, "<html>Bad Gateway</html>")) as typeof fetch;
  await expect(
    simulate(sample, false, {
      payer,
      blockhash,
      rpc: (method, params) =>
        rpc(method, params, {
          fetchImpl: badGateway,
          retries: 0,
          backoffMs: 0,
          sleep: async () => {},
        }),
    }),
  ).rejects.toThrow(/HTTP 502/);
});
