// Builds V1 and V2 transactions that each break one rule, signs them correctly and records what an
// Edgenet node says. The valid ones sit exactly at the limits, so refusing everything is not a pass.
// usage: node compat/invalid.mjs <funded Ed25519 wallet JSON> <funded ML-DSA-44 wallet JSON with a "seed" field>
// Writes invalid.json. Transactions are simulated, never sent, and move 0 lamports. The wallets pay the
// simulated fee so that a valid transaction can finish. Every other signer is a throwaway key in memory.
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import {
  RPC,
  classic,
  decode58,
  postQuantum,
  rpc,
} from "../replay/edgenet.mjs";

const { blockhash } = (
  await rpc("getLatestBlockhash", [{ commitment: "confirmed" }])
).result.value;
const wallet = (i) => JSON.parse(readFileSync(process.argv[i]));
const payers = {
  1: classic(Uint8Array.from(wallet(2).slice(0, 32))),
  2: postQuantum(Uint8Array.from(wallet(3).seed)),
};
const u32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
// A System Program transfer of 0 lamports from the payer to itself. Extra data is ignored padding.
const call = (over = {}) => ({
  program: -1,
  accounts: [0, 0],
  data: 12,
  ...over,
});

function build(version, over = {}) {
  const o = {
    signers: 1,
    readonlySigned: 0,
    readonlyUnsigned: 1,
    accounts: 3,
    calls: [call()],
    mask: 0b01100,
    config: [200_000, 1 << 20],
    ...over,
  };
  const keys = Array.from({ length: o.signers }, (_, i) =>
    i ? classic() : payers[version],
  );
  const addresses = [
    ...keys.map((k) => k.address),
    ...Array.from({ length: o.accounts - o.signers - 1 }, () =>
      randomBytes(32),
    ),
    Buffer.alloc(32), // the System Program
  ];
  if (o.duplicate) addresses[1] = addresses[0];
  const program = (c) => (c.program < 0 ? addresses.length - 1 : c.program);
  const message = Buffer.concat([
    Buffer.from([
      128 + version,
      o.signers,
      o.readonlySigned,
      o.readonlyUnsigned,
    ]),
    u32(o.mask),
    decode58(blockhash),
    Buffer.from([o.calls.length, addresses.length]),
    ...addresses,
    ...o.config.map(u32),
    ...o.calls.map((c) =>
      Buffer.from([program(c), c.accounts.length, c.data & 255, c.data >> 8]),
    ),
    ...o.calls.flatMap((c) => [
      Buffer.from(c.accounts),
      u32(2),
      Buffer.alloc(c.data - 4),
    ]),
  ]);
  const signed = new Uint8Array(message);
  // A V1 signature is the bare 64 bytes, without the V2 scheme byte.
  const slots = keys.map((k) => k.sign(signed).subarray(version === 1 ? 1 : 0));
  return { message, slots };
}
const wire = ({ message, slots }) => Buffer.concat([message, ...slots]);
const make = (over) => (v) => wire(build(v, over));

const LIMIT = 8192;
const valid = [
  [
    "Exactly 8,192 bytes",
    (v) => {
      const padding = LIMIT - make()(v).length;
      return make({ calls: [call({ data: call().data + padding })] })(v);
    },
  ],
  ["One signer, one instruction", make()],
  ["64 accounts", make({ accounts: 64 })],
  [
    "64 instructions",
    make({ calls: Array.from({ length: 64 }, () => call()) }),
  ],
  ["12 signatures", make({ signers: 12, accounts: 14 })],
  [
    "Priority fee and heap size set",
    make({ mask: 0b11111, config: [1, 0, 200_000, 1 << 20, 64 * 1024] }),
  ],
];
// "bytes": the bytes do not follow the format. "rules": they do, but the message breaks a protocol rule.
const invalid = [
  ["bytes", "Last byte missing", (v) => wire(build(v)).subarray(0, -1)],
  [
    "bytes",
    "One extra byte at the end",
    (v) => Buffer.concat([wire(build(v)), Buffer.alloc(1)]),
  ],
  [
    "bytes",
    "Unknown config bit set",
    make({ mask: 0b101100, config: [200_000, 1 << 20, 0] }),
  ],
  [
    "bytes",
    "Only half of the priority fee set",
    make({ mask: 0b01101, config: [1, 200_000, 1 << 20] }),
  ],
  [
    "bytes",
    "Unknown signature type",
    (v) => {
      const t = build(v);
      t.slots[0][0] = 9;
      return wire(t);
    },
    2,
  ],
  ["rules", "65 accounts", make({ accounts: 65 })],
  [
    "rules",
    "65 instructions",
    make({ calls: Array.from({ length: 65 }, () => call()) }),
  ],
  ["rules", "13 signatures", make({ signers: 13, accounts: 15 })],
  ["rules", "No signers", make({ signers: 0 })],
  ["rules", "Read-only fee payer", make({ readonlySigned: 1 })],
  [
    "rules",
    "Header counts more accounts than exist",
    make({ readonlyUnsigned: 3 }),
  ],
  ["rules", "Same account listed twice", make({ duplicate: true })],
  [
    "rules",
    "Program index out of range",
    make({ calls: [call({ program: 3 })] }),
  ],
  [
    "rules",
    "Fee payer used as the program",
    make({ calls: [call({ program: 0 })] }),
  ],
  [
    "rules",
    "Account index out of range",
    make({ calls: [call({ accounts: [0, 3] })] }),
  ],
  [
    "rules",
    "Heap size not a multiple of 1,024",
    make({ mask: 0b11100, config: [200_000, 1 << 20, 64 * 1024 + 1] }),
  ],
  ["rules", "Larger than 8,192 bytes", make({ calls: [call({ data: 8192 })] })],
  [
    "rules",
    "Public key does not match the address",
    (v) => {
      const t = build(v);
      const other = postQuantum(randomBytes(32));
      const mine = t.message.subarray(42, 74);
      t.slots[0] = other.sign(new Uint8Array(t.message), mine);
      return wire(t);
    },
    2,
  ],
];

const vectors = [
  ...valid.map(([name, bytes]) => ["valid", name, bytes]),
  ...invalid,
].flatMap(([kind, name, bytes, only]) =>
  [1, 2]
    .filter((v) => !only || only === v)
    .map((v) => ({ kind, name, format: "v" + v, wire: bytes(v) })),
);
const judge = async (vector) => {
  const reply = await rpc("simulateTransaction", [
    vector.wire.toString("base64"),
    { encoding: "base64", sigVerify: true, commitment: "confirmed" },
  ]);
  const error = reply.error?.message ?? reply.result.value.err ?? "ok";
  return {
    ...vector,
    bytes: vector.wire.length,
    node: typeof error === "string" ? error : JSON.stringify(error),
    wire: vector.wire.toString("base64"),
  };
};
const out = [];
for (let i = 0; i < vectors.length; i += 4)
  out.push(...(await Promise.all(vectors.slice(i, i + 4).map(judge))));
const wrong = out.filter((v) => (v.kind === "valid") !== (v.node === "ok"));
for (const v of out)
  console.log(v.format, v.kind, v.bytes, v.name, "=>", v.node.slice(0, 150));
if (wrong.length)
  console.error(
    "\nUNEXPECTED:",
    wrong.map((v) => `${v.format} ${v.name}: ${v.node}`),
  );
const { result: node } = await rpc("getVersion", []);
writeFileSync(
  new URL("invalid.json", import.meta.url),
  JSON.stringify(
    {
      tested_at: new Date().toISOString().slice(0, 16) + "Z",
      rpc: RPC,
      node: node["solana-core"],
      vectors: out,
    },
    null,
    1,
  ) + "\n",
);
process.exitCode = wrong.length ? 1 : 0;
