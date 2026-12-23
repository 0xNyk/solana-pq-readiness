// Helius sends each preconfirmed transaction in a binary frame. This calls the SDK's exported frame reader.
import { getTransactionEncoder } from "@solana/kit";
import {
  decodePreconfFrame,
  PRECONF_WIRE_VERSION,
} from "helius-sdk/websockets/preconfWs";

import { check } from "../read.mjs";

// Version, slot, transaction index and status come before the transaction.
const header = Buffer.alloc(18);
header[0] = PRECONF_WIRE_VERSION;
await check("helius-labs/helius-sdk", "helius-sdk", "5.0.0", {
  read: (bytes) =>
    decodePreconfFrame(new Uint8Array(Buffer.concat([header, bytes])))
      .transaction,
  write: (transaction) => getTransactionEncoder().encode(transaction),
  isV2: (transaction) => transaction.messageBytes[0] === 0x82,
});
