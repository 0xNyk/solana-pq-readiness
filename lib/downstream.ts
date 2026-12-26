import results from "../compat/results.json";
import wires from "../compat/wires.json";

// Project links identify related source, never a deployment or application verdict.
const projects: Record<string, string> = {
  "Wallet Standard adapter": "anza-xyz/wallet-standard",
  "Ledger Solana app": "LedgerHQ/app-solana",
  "@solflare-wallet/sdk · read": "solflare-wallet/solflare-sdk",
  "@solana/pay": "solana-foundation/pay",
  "Helius SDK": "helius-labs/helius-sdk",
  "yellowstone-grpc": "rpcpool/yellowstone-grpc",
  "ShredStream · solana-entry": "jito-labs/shredstream-proxy",
  "Firehose · solana-go": "streamingfast/firehose-solana",
  Firedancer: "firedancer-io/firedancer",
  "Harmonic Firedancer": "harmonic/samba",
  FireBAM: "jito-foundation/firebam",
  "agave-transaction-view": "anza-xyz/agave-sdk",
};
type Observation = {
  version: string;
  result: string;
  transaction?: string;
  name?: string;
  subject?: string;
  tested_at?: string;
};
function builds<T extends Observation>(
  rows: T[],
  label: (row: T) => string,
  probe: string,
  pass = "ok",
) {
  return [
    ...Map.groupBy(rows, (row) => label(row) + "@" + row.version).values(),
  ].map((group) => {
    const first = group[0];
    const fixtures = wires.map((wire) => {
      const matches = group.filter(
        (r) =>
          r.transaction === wire.transaction ||
          r.name === wire.transaction ||
          r.subject === wire.format + " " + wire.bytes + " B",
      );
      if (matches.length !== 1)
        throw Error(
          "Expected one downstream result for " +
            label(first) +
            " " +
            wire.transaction,
        );
      const row = matches[0];
      return {
        format: wire.format,
        bytes: wire.bytes,
        transaction: wire.transaction,
        outcome: row.result,
        passed: row.result === pass,
        testedAt: row.tested_at ?? results.tested_at,
      };
    });
    const name = label(first);
    const repo = probe === "views" ? name : (projects[name] ?? null);
    const id = ["reader", probe, name, first.version]
      .join("-")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    return {
      name,
      version: first.version,
      probe,
      fixtures,
      repo,
      id,
      href: "/interop/#" + id,
      command: "python3 scripts/downstream.py --probe " + probe,
    };
  });
}
const tests = (sdk: string, probe: string, label = sdk) =>
  builds(
    results.tests.filter((t) => t.sdk === sdk),
    () => label,
    probe,
  );
export const downstream = [
  {
    name: "Wallets and payments",
    description:
      "The adapter uses a local wallet stand-in. Phantom can forward bytes even when its signed transaction parser returns no transaction. Ledger runs its message parser with mock device headers.",
    readers: [
      ...builds(
        results.wallets.filter((r) => r.check === "forwards bytes"),
        (r) => r.sdk + " · forward",
        "wallets",
        "unchanged",
      ),
      ...builds(
        results.wallets.filter((r) =>
          r.check.startsWith("reads signed transaction"),
        ),
        (r) => r.sdk + " · read",
        "wallets",
        "read",
      ),
      ...tests(
        "@solana/wallet-standard-wallet-adapter-base",
        "wallets",
        "Wallet Standard adapter",
      ),
      ...tests("Ledger Solana app", "c"),
      ...builds(results.merchants, (r) => r.merchant, "pay"),
    ],
  },
  {
    name: "RPC and data streams",
    description:
      "Helius decodes a simulated preconfirmation frame. Yellowstone converts to gRPC and back. The ShredStream and Firehose checks exercise pinned libraries on saved data.",
    readers: [
      ...builds(
        results.projects.filter((r) => r.project === "helius-labs/helius-sdk"),
        () => "Helius SDK",
        "helius",
      ),
      ...builds(results.streams, (r) => r.stream, "yellowstone"),
      ...builds(
        results.projects.filter(
          (r) => r.project === "jito-labs/shredstream-proxy",
        ),
        () => "ShredStream · solana-entry",
        "shredstream",
      ),
      ...builds(
        results.carriers.filter((r) => r.carrier === "go-firehose"),
        () => "Firehose · solana-go",
        "go-firehose",
      ),
    ],
  },
  {
    name: "Validator parsers",
    description:
      "The C builds exercise transaction parsers. Agave rows use the transaction-view crate pinned by each project. Validator execution and network acceptance require separate tests.",
    readers: [
      ...["Firedancer", "Harmonic Firedancer", "FireBAM"].flatMap((sdk) =>
        tests(sdk, "c"),
      ),
      ...tests("agave-transaction-view", "agave"),
      ...builds(
        results.projects.filter(
          (r) =>
            r.sdk === "agave-transaction-view" &&
            r.project !== "apfitzge/agave",
        ),
        (r) => r.project,
        "views",
      ),
    ],
  },
  {
    name: "Provider dependencies",
    description:
      "These are release-specific byte round trips through the libraries provider SDKs install. The provider applications remain untested by this check.",
    readers: builds(results.libraries, (r) => r.library, "providers"),
  },
];
