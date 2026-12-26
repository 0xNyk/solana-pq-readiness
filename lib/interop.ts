import type payment from "../data/payment.json";
import { buildV2Transaction } from "./sdk/v2";
import {
  deserializeTransactionV2,
  serializeTransactionV2,
  verifyTransactionV2Signatures,
} from "./sdk/txv2";
import { SIGNATURE_SCHEME_ML_DSA_44 } from "./sdk/constants";

export function verifyPayment(r: typeof payment) {
  const bytes = Uint8Array.from(atob(r.wire), (c) => c.charCodeAt(0));
  const tx = deserializeTransactionV2(bytes);
  const { source, destination, lamports } = r.transfer;
  if (
    !Number.isSafeInteger(lamports) ||
    lamports <= 0 ||
    source === destination
  )
    throw Error("Invalid transfer");
  const data = new Uint8Array(12);
  const view = new DataView(data.buffer);
  view.setUint32(0, 2, true);
  view.setBigUint64(4, BigInt(lamports), true);
  const rebuilt = buildV2Transaction({
    feePayer: source,
    lifetimeSpecifier: tx.message.lifetimeSpecifier,
    config: tx.message.config,
    instructions: [
      {
        programId: "11111111111111111111111111111111",
        keys: [
          { pubkey: source, isSigner: true, isWritable: true },
          { pubkey: destination, isSigner: false, isWritable: true },
        ],
        data,
      },
    ],
  });
  const encoded = serializeTransactionV2({
    message: rebuilt.message,
    signatures: tx.signatures,
  });
  if (
    r.version !== 2 ||
    rebuilt.txidHex !== r.id ||
    encoded.length !== bytes.length ||
    !encoded.every((b, i) => b === bytes[i])
  )
    throw Error("Rebuilt transfer differs from the signed wire");
  if (
    tx.signatures.length !== 1 ||
    tx.signatures[0].scheme !== SIGNATURE_SCHEME_ML_DSA_44 ||
    !verifyTransactionV2Signatures(tx).valid
  )
    throw Error("ML-DSA-44 verification failed");
  const { kit } = r;
  if (
    kit.bytes !== bytes.length ||
    kit.id !== r.id ||
    kit.transfer.source !== source ||
    kit.transfer.destination !== destination ||
    kit.transfer.lamports !== lamports
  )
    throw Error("Kit recorded a different transfer");
  const { preBalances: pre, postBalances: post, fee } = r;
  if (
    r.commitment !== "finalized" ||
    r.err !== null ||
    pre.length !== 3 ||
    post.length !== 3 ||
    ![...pre, ...post, fee].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    pre[0] - post[0] !== lamports + fee ||
    post[1] - pre[1] !== lamports ||
    pre[2] !== post[2]
  )
    throw Error("Execution receipt or balances disagree");
  return bytes.length;
}
