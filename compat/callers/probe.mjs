// Runs the shipped function in each project that decodes a raw transaction. Most of them take the bytes from
// a server or a wallet, so a local stand-in supplies the saved transactions. Nothing reaches a network.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  getBase58Decoder,
  getBase58Encoder,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  getTransactionEncoder,
} from "@solana/kit";
import web3 from "@solana/web3.js";
import ts from "typescript";

import { check } from "../read.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const projects = JSON.parse(readFileSync(join(here, "../projects.json")));
const installed = (name) => join(here, "node_modules", name);
const web3For = (name) =>
  createRequire(join(installed(name), "package.json"))("@solana/web3.js");
const realFetch = globalThis.fetch;
console.error = console.warn = console.debug = () => {};

const address = "11111111111111111111111111111112";
const key = new web3.PublicKey(address);
const base64 = (bytes) => bytes.toString("base64");
const reply = (body) => {
  globalThis.fetch = async () => Response.json(body);
};
const encodeKit = (transaction) => getTransactionEncoder().encode(transaction);
const kitV2 = (transaction) => transaction.messageBytes[0] === 0x82;
const web3js = {
  write: (transaction) => transaction.serialize(),
  isV2: (transaction) => transaction.version === 2,
};
// These functions decode the bytes but return something else, so no round trip can be checked.
const decodesOnly = {
  write: () => {
    throw new Error("Decoded, but the function returns no transaction");
  },
  isV2: () => true,
};
const run = (repo, probe) =>
  check(repo, projects[repo].package, projects[repo].version, probe);
/** Unsigned stand-in for the transaction a caller asks a wallet to sign. */
const unsigned = ({ PublicKey, Transaction, TransactionMessage, VersionedTransaction }, bytes) => {
  const payerKey = new PublicKey(address);
  if (bytes[1 + 64 * bytes[0]] < 0x80 && bytes[0] < 0x80)
    return new Transaction({ feePayer: payerKey, recentBlockhash: address });
  return new VersionedTransaction(
    new TransactionMessage({
      payerKey,
      recentBlockhash: address,
      instructions: [],
    }).compileToV0Message(),
  );
};

const pay = await import("@solana/pay");
await run("solana-foundation/pay", {
  read: async (bytes) => {
    reply({ transaction: base64(bytes) });
    try {
      return await pay.fetchTransaction({}, address, "https://merchant.invalid/");
    } catch (error) {
      // Signature checks run after decoding, and this release cannot run them in Node.
      if (error.context?.__code === 3704007) return null;
      throw error;
    }
  },
  write: (transaction) => {
    if (!transaction) throw new Error("Decoded, then stopped at the signature check");
    return encodeKit(transaction);
  },
  isV2: (transaction) => !transaction || kitV2(transaction),
});

const marinade = require("@marinade.finance/marinade-ts-sdk");
await run("marinade-finance/marinade-ts-sdk", {
  ...web3js,
  read: (bytes) => {
    reply({ serializedTx: base64(bytes) });
    return marinade.getRefNativeStakeSOLTx(key, 1, "code");
  },
});

const helium = require("@helium/spl-utils");
await run("helium/helium-program-library", {
  ...decodesOnly,
  read: async (bytes) => {
    let sent = false;
    const connection = {
      getLatestBlockhash: async () => ({ blockhash: address, lastValidBlockHeight: 1 }),
      getBlockHeight: async () => 0,
      sendRawTransaction: async () => ((sent = true), "signature"),
      getTransactions: async () => [{}],
      getSignatureStatuses: async (all) => ({
        value: all.map(() => ({ confirmationStatus: "confirmed" })),
      }),
    };
    await helium.bulkSendRawTransactions(connection, [bytes]);
    if (!sent) throw new Error("Nothing was sent");
  },
});

const raydium = require("@raydium-io/raydium-sdk-v2");
await run("raydium-io/raydium-sdk-V2", {
  read: async (bytes) =>
    (
      await raydium.signAllV1TransactionsWithWallet([], async () => [
        new Uint8Array(bytes),
      ])
    )[0],
  write: encodeKit,
  isV2: kitV2,
});

const { TurnkeySigner } = require("@turnkey/solana");
await run("tkhq/sdk", {
  ...web3js,
  read: (bytes) =>
    new TurnkeySigner({
      organizationId: "local",
      client: {
        signTransaction: async () => ({
          activity: { status: "ACTIVITY_STATUS_COMPLETED" },
          signedTransaction: bytes.toString("hex"),
        }),
      },
    }).signTransaction(unsigned(web3For("@turnkey/solana"), bytes), address),
});

const { WalletStandardProvider } = await import(
  pathToFileURL(
    join(
      installed("@reown/appkit-adapter-solana"),
      "dist/esm/src/providers/WalletStandardProvider.js",
    ),
  )
);
await run("reown-com/appkit", {
  ...web3js,
  read: (bytes) => {
    const chain = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
    const account = {
      address,
      publicKey: key.toBytes(),
      chains: ["solana:mainnet"],
      features: ["solana:signTransaction"],
    };
    const wallet = {
      name: "Local",
      chains: ["solana:mainnet"],
      accounts: [account],
      features: {
        "standard:events": { on() {} },
        "solana:signTransaction": {
          signTransaction: async () => [{ signedTransaction: new Uint8Array(bytes) }],
        },
      },
    };
    return new WalletStandardProvider({
      wallet,
      getActiveChain: () => ({ id: chain.split(":")[1], caipNetworkId: chain }),
      requestedChains: [],
    }).signTransaction(unsigned(web3For("@reown/appkit-adapter-solana"), bytes));
  },
});

// Stands in for the encrypted session with a phone wallet.
let phone;
globalThis.phoneWallet = () => phone;
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "@solana-mobile/mobile-wallet-adapter-protocol" &&
    context.parentURL?.includes("mobile-wallet-adapter-protocol-web3js")
      ? {
          url: "data:text/javascript,export const transact = async (callback) => callback(globalThis.phoneWallet()); export const startRemoteScenario = 0;",
          shortCircuit: true,
        }
      : next(specifier, context),
});
const mobile = await import("@solana-mobile/mobile-wallet-adapter-protocol-web3js");
await run("solana-mobile/mobile-wallet-adapter", {
  ...web3js,
  read: async (bytes) => {
    phone = { signTransactions: async () => ({ signed_payloads: [base64(bytes)] }) };
    const [transaction] = await mobile.transact((wallet) =>
      wallet.signTransactions({ transactions: [] }),
    );
    return transaction;
  },
});

const hyperlane = await import(
  pathToFileURL(
    join(
      installed("@hyperlane-xyz/sealevel-sdk"),
      "dist/fork/svm-fork-manager.js",
    ),
  )
);
await run("hyperlane-xyz/hyperlane-monorepo", {
  ...decodesOnly,
  read: async (bytes) => {
    // Lookup tables are fetched only after the message is decoded.
    const decoded = new Error("decoded");
    const rpc = {
      getAccountInfo: () => {
        throw decoded;
      },
    };
    try {
      await hyperlane.buildForkReplayTransaction(rpc, {
        transaction_base58: getBase58Decoder().decode(bytes),
      });
    } catch (error) {
      if (error !== decoded) throw error;
    }
  },
});

const mango = require("@blockworks-foundation/mango-v4");
await run("blockworks-foundation/mango-v4", {
  ...decodesOnly,
  read: (bytes) => {
    reply({ swapTransaction: base64(bytes) });
    const getAddressLookupTable = async (table) => ({
      value: new web3.AddressLookupTableAccount({
        key: table,
        state: { addresses: Array(256).fill(key) },
      }),
    });
    return mango.fetchJupiterTransaction({ getAddressLookupTable }, {}, key, 0, key, key);
  },
});

const { ForwardOnlyTxSender } = require("@drift-labs/sdk");
await run("velocity-exchange/protocol-v2", {
  ...decodesOnly,
  read: async (bytes) => {
    let sent;
    const sender = new ForwardOnlyTxSender({
      connection: {},
      wallet: {},
      opts: {},
      timeout: 50,
      retrySleep: 10,
      additionalTxSenderCallbacks: [(value) => (sent = value)],
    });
    sender.confirmTransaction = async () => ({ context: { slot: 1 } });
    await sender.sendRawTransaction(bytes, {});
    if (!Buffer.from(getBase58Encoder().encode(sent)).equals(bytes))
      throw new Error("Sent other bytes");
  },
});

const squads = await import("@sqds/smart-account-core");
await run("Squads-Protocol/smart-account-program", {
  ...decodesOnly,
  read: (bytes) => {
    // The control transactions name their own first account. V2 stops before accounts are compared.
    let account = address;
    try {
      const { messageBytes } = getTransactionDecoder().decode(bytes);
      account = getCompiledTransactionMessageDecoder().decode(messageBytes).staticAccounts[0];
    } catch {}
    const response = {
      transaction: [base64(bytes), "base64"],
      meta: { err: null, preBalances: [0n], postBalances: [1n] },
    };
    return squads.resolveCreatedAccount(
      { getTransaction: () => ({ send: async () => response }) },
      address,
      [account],
    );
  },
});

const bitgo = require("@bitgo/sdk-coin-sol");
const { coins } = require("@bitgo/statics");
await run("BitGo/BitGoJS", {
  read: (bytes) => {
    const transaction = new bitgo.Transaction(coins.get("tsol"));
    transaction.fromRawTransaction(base64(bytes));
    return transaction;
  },
  write: (transaction) => Buffer.from(transaction.toBroadcastFormat(), "base64"),
  isV2: () => true,
});

// The wallet registers itself with the page, so give it one.
let wallet;
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.dispatchEvent = (event) => event.detail?.({ register: (w) => (wallet = w) });
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const url = "https://wallet.invalid";
require("@lazorkit/wallet").registerLazorkitWallet({
  rpcUrl: url,
  portalUrl: url,
  paymasterConfig: { paymasterUrl: url },
});
await run("lazor-kit/lazor-kit", {
  ...web3js,
  read: async (bytes) => {
    let received;
    wallet._adapter.sendTransaction = async (transaction) => {
      received = transaction;
      return "1".repeat(64);
    };
    try {
      await wallet.features["solana:signAndSendTransaction"].signAndSendTransaction({
        transaction: new Uint8Array(bytes),
      });
    } catch (error) {
      if (!received) throw error;
    }
    return received;
  },
});

// LiteSVM's native binding aborts the process on bytes it cannot read, so each read gets its own process.
await run("LiteSVM/litesvm", {
  ...decodesOnly,
  read: (bytes) => {
    const script =
      'const { LiteSVM } = require("litesvm"); new LiteSVM().inner.sendVersionedTransaction(Buffer.from(process.argv[1], "base64"));';
    try {
      execFileSync(process.execPath, ["-e", script, base64(bytes)], {
        cwd: here,
        stdio: ["ignore", "ignore", "pipe"],
      });
    } catch (error) {
      const reason = /`Err` value: ([^\n]+)/.exec(error.stderr);
      if (error.signal !== "SIGABRT" || !reason) throw new Error("Probe failed: " + error.stderr);
      throw new Error("Process aborted: " + reason[1]);
    }
  },
});

// marginfi's helper lives in an app without a package. Compile that one file from the pinned commit.
const marginfi = "mrgnlabs/mrgn-ts";
{
  const { commit, objects } = projects[marginfi];
  const [path] = Object.keys(objects);
  const file = join(here, ".src/marginfi.cjs");
  if (!existsSync(file)) {
    const source = await realFetch(
      `https://raw.githubusercontent.com/${marginfi}/${commit}/${path}`,
    );
    const text = Buffer.from(await source.arrayBuffer());
    const blob = createHash("sha1").update(`blob ${text.length}\0`).update(text).digest("hex");
    if (blob !== objects[path]) throw new Error("marginfi source differs from projects.json");
    const { outputText } = ts.transpileModule(text.toString(), {
      compilerOptions: { module: "commonjs", target: "es2022" },
    });
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, outputText);
  }
  const { deserializeTransactions } = require(file);
  await run(marginfi, {
    ...web3js,
    read: (bytes) => deserializeTransactions([{ data: new Uint8Array(bytes) }])[0],
  });
}
process.exit(0);
