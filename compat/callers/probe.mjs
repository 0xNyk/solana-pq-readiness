// Runs the shipped function in each project that decodes a raw transaction. Most of them take the bytes from
// a server or a wallet, so a local stand-in supplies the saved transactions. They never reach a network. The only
// request fetches one pinned source file for marginfi, whose web app publishes no package.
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
      // Signature checks run after decoding. This release imports the key as non-extractable and Kit then refuses it.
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

const bitgo = require("@bitgo/sdk-coin-sol");
const { coins } = require("@bitgo/statics");
await run("BitGo/BitGoJS", {
  read: (bytes) => {
    const transaction = new bitgo.Transaction(coins.get("tsol"));
    try {
      transaction.fromRawTransaction(base64(bytes));
    } catch (error) {
      // BitGo decoded these bytes, then found an instruction it has no wallet type for.
      if (/instruction type not supported/i.test(error.message)) return null;
      throw error;
    }
    return transaction;
  },
  write: (transaction) => {
    if (!transaction) throw new Error("Decoded, then refused an unsupported instruction");
    return Buffer.from(transaction.toBroadcastFormat(), "base64");
  },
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

// marginfi's web app takes signed transactions over HTTP and hands them to Jito. Fetch that file from the pinned
// commit, check its hash, compile it and replace its imports.
const marginfi = "mrgnlabs/mrgn-ts";
{
  const { commit, objects } = projects[marginfi];
  const [path] = Object.keys(objects);
  const file = join(here, ".src/sendBundle.ts");
  const verified = (text) =>
    createHash("sha1").update(`blob ${text.length}\0`).update(text).digest("hex") === objects[path];
  if (!existsSync(file) || !verified(readFileSync(file))) {
    const source = await realFetch(
      `https://raw.githubusercontent.com/${marginfi}/${commit}/${path}`,
    );
    const text = Buffer.from(await source.arrayBuffer());
    if (!verified(text)) throw new Error("marginfi source differs from projects.json");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: "commonjs", target: "es2022", esModuleInterop: true },
  });
  let bundled;
  const imports = {
    "./jito/sdk/block-engine/searcher": {
      searcherClient: () => ({
        getNextScheduledLeader: async () => ({ nextLeaderSlot: 1, currentSlot: 0 }),
        sendBundle: async () => "bundle",
      }),
    },
    "./jito/sdk/block-engine/types": {
      Bundle: class {
        addTransactions(...transactions) {
          bundled = transactions;
        }
      },
    },
    "./jito/sdk/block-engine/utils": { isError: (value) => value instanceof Error },
    "./jito/gen/block-engine/bundle": {},
    "@coral-xyz/anchor/dist/cjs/utils/bytes": {
      bs58: { decode: (text) => new Uint8Array(getBase58Encoder().encode(text)) },
    },
    "@mrgnlabs/mrgn-common": {
      setTimeoutPromise: async () => new Error("stopped"),
      sleep: async () => {},
    },
    "@solana/web3.js": require("web3js-marginfi"),
  };
  const compiled = {};
  new Function("require", "exports", outputText)((name) => {
    if (!(name in imports)) throw new Error("Unexpected marginfi import " + name);
    return imports[name];
  }, compiled);
  await run(marginfi, {
    ...web3js,
    read: async (bytes) => {
      bundled = undefined;
      let failure;
      const response = { status: () => response, json: (body) => (failure = body.error) };
      await compiled.default(
        { method: "POST", body: { transactions: [getBase58Decoder().decode(bytes)] } },
        response,
      );
      if (!bundled) throw new Error(failure);
      return bundled[0];
    },
  });
}
process.exit(0);
