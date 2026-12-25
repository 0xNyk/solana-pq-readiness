#!/usr/bin/env node
/**
 * Deterministic FIPS 204 ML-DSA-44 + SIMD-0759 TxV2 test vector generator.
 *
 * TEST VECTOR SEED ONLY — NOT FOR PRODUCTION.
 * Every seed below is a fixed, public test-vector input used solely to make
 * compat/pq-vectors.json 100% reproducible across machines and CI runs.
 *
 * Usage:
 *   node compat/pq/generate.mjs          # regenerate compat/pq-vectors.json
 *   node compat/pq/generate.mjs --check  # verify compat/pq-vectors.json has zero drift
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { ed25519 } from "@noble/curves/ed25519.js";
import {
  MAX_TX_V2_12KIB_BYTES,
  MAX_TX_V2_EDGENET_BYTES,
  SIGNATURE_SCHEME_ED25519,
  SIGNATURE_SCHEME_ML_DSA_44,
  SYSTEM_PROGRAM_ID_BYTES,
  bytesToHex,
  computeTransactionV2Id,
  deserializeTransactionV2,
  generateEd25519Keypair,
  generateMlDsa44Keypair,
  hexToBytes,
  mlDsa44SignDeterministic,
  mlDsa44Verify,
  serializeMessageV2,
  serializeTransactionV2,
  sha256Bytes,
  verifyTransactionV2Signatures,
} from "./codec.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const VECTORS_PATH = resolve(HERE, "..", "pq-vectors.json");

export const SEED_WARNING = "TEST VECTOR SEED ONLY — NOT FOR PRODUCTION";

// Fixed 32-byte deterministic test seeds (TEST VECTOR SEED ONLY — NOT FOR PRODUCTION).
const FIXED_SEEDS = {
  mldsa44_signer_1: "0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20",
  mldsa44_signer_2: "2122232425262728292a2b2c2d2e2f303132333435363738393a3b3c3d3e3f40",
  mldsa44_wrong_signer: "4142434445464748494a4b4c4d4e4f505152535455565758595a5b5c5d5e5f60",
  ed25519_signer_1: "6162636465666768696a6b6c6d6e6f707172737475767778797a7b7c7d7e7f80",
};

function systemTransferData(lamports) {
  const out = new Uint8Array(12);
  const view = new DataView(out.buffer);
  view.setUint32(0, 2, true); // SystemInstruction::Transfer discriminant
  view.setBigUint64(4, BigInt(lamports), true);
  return out;
}

function deterministicPayload(label, length) {
  const out = new Uint8Array(length);
  let offset = 0;
  let counter = 0;
  while (offset < length) {
    const block = sha256Bytes(
      new TextEncoder().encode(`${label}:${counter}`),
    );
    const take = Math.min(block.length, length - offset);
    out.set(block.subarray(0, take), offset);
    offset += take;
    counter += 1;
  }
  return out;
}

function signSlot(kp, messageBytes) {
  if (kp.scheme === SIGNATURE_SCHEME_ED25519) {
    const signature = ed25519.sign(messageBytes, kp.secretKey);
    return {
      scheme: SIGNATURE_SCHEME_ED25519,
      bump: 0,
      publicKey: new Uint8Array(0),
      signature,
      recordPublicKey: kp.publicKey,
      address: kp.address,
      addressBytes: kp.addressBytes,
    };
  }
  const signature = mlDsa44SignDeterministic(
    kp.secretKey,
    messageBytes,
    kp.addressBytes,
  );
  return {
    scheme: SIGNATURE_SCHEME_ML_DSA_44,
    bump: kp.bump,
    publicKey: kp.publicKey,
    signature,
    recordPublicKey: kp.publicKey,
    address: kp.address,
    addressBytes: kp.addressBytes,
  };
}

function formatSlot(slot) {
  return {
    scheme: slot.scheme === SIGNATURE_SCHEME_ML_DSA_44 ? "ML-DSA-44" : "Ed25519",
    scheme_id: slot.scheme,
    bump: slot.bump,
    address: slot.address,
    address_hex: bytesToHex(slot.addressBytes),
    public_key_hex: bytesToHex(slot.recordPublicKey),
    signature_hex: bytesToHex(slot.signature),
  };
}

function buildSignedVector({
  vector,
  description,
  scheme,
  message,
  signers,
  primaryMlDsaSlotIndex,
  maxBytes,
}) {
  const messageBytes = serializeMessageV2(message);
  const signedSlots = signers.map((kp) => signSlot(kp, messageBytes));
  const tx = {
    message,
    signatures: signedSlots.map((s) => ({
      scheme: s.scheme,
      bump: s.bump,
      publicKey: s.publicKey,
      signature: s.signature,
    })),
  };
  const wireBytes = serializeTransactionV2(tx, { maxBytes });
  const roundTripped = deserializeTransactionV2(wireBytes);
  const check = verifyTransactionV2Signatures(roundTripped);
  if (!check.valid) {
    throw new Error(`Generated positive vector ${vector} failed self-check: ${check.reason}`);
  }
  const primary = signedSlots[primaryMlDsaSlotIndex];
  return {
    vector,
    description,
    expected: "verify",
    scheme,
    signers: signers.length,
    bytes: wireBytes.length,
    txid_hex: bytesToHex(computeTransactionV2Id(messageBytes)),
    signer_address: primary.address,
    signer_address_hex: bytesToHex(primary.addressBytes),
    bump: primary.bump,
    public_key_hex: bytesToHex(primary.recordPublicKey),
    message_hex: bytesToHex(messageBytes),
    signature_hex: bytesToHex(primary.signature),
    wire_hex: bytesToHex(wireBytes),
    signer_slots: signedSlots.map(formatSlot),
  };
}

export function generateVectorsDocument() {
  const mldsa1 = generateMlDsa44Keypair(hexToBytes(FIXED_SEEDS.mldsa44_signer_1));
  const mldsa2 = generateMlDsa44Keypair(hexToBytes(FIXED_SEEDS.mldsa44_signer_2));
  const mldsaWrong = generateMlDsa44Keypair(hexToBytes(FIXED_SEEDS.mldsa44_wrong_signer));
  const ed1 = generateEd25519Keypair(hexToBytes(FIXED_SEEDS.ed25519_signer_1));

  // Deterministic non-signer recipient and memo-program-like account keys.
  const recipientKey = sha256Bytes(new TextEncoder().encode("solpq-vector-recipient-v1"));
  const payloadProgramKey = sha256Bytes(new TextEncoder().encode("solpq-vector-memo-program-v1"));

  // 1. Valid single-signer ML-DSA-44 TxV2 transaction (<= 8,192 B).
  const singleMessage = {
    header: {
      numRequiredSignatures: 1,
      numReadonlySignedAccounts: 0,
      numReadonlyUnsignedAccounts: 1,
    },
    config: {
      priorityFee: 1000n,
      computeUnitLimit: 200_000,
    },
    lifetimeSpecifier: sha256Bytes(new TextEncoder().encode("solpq-blockhash-single-v2")),
    accountKeys: [mldsa1.addressBytes, recipientKey, SYSTEM_PROGRAM_ID_BYTES],
    instructions: [
      {
        programIdIndex: 2,
        accountKeyIndexes: new Uint8Array([0, 1]),
        data: systemTransferData(1_000_000n),
      },
    ],
  };
  const vSingle = buildSignedVector({
    vector: "mldsa44_single_v2",
    description: "Valid single-signer FIPS 204 ML-DSA-44 SIMD-0759 TxV2 transaction (<= 8,192 B)",
    scheme: "ML-DSA-44",
    message: singleMessage,
    signers: [mldsa1],
    primaryMlDsaSlotIndex: 0,
    maxBytes: MAX_TX_V2_EDGENET_BYTES,
  });
  if (vSingle.bytes > MAX_TX_V2_EDGENET_BYTES) {
    throw new Error(`mldsa44_single_v2 unexpectedly exceeded 8,192 B: ${vSingle.bytes}`);
  }

  // 2. Valid 2-signer ML-DSA-44 TxV2 transaction (> 8,192 B and <= 12,288 B).
  // 2 ML-DSA-44 slots = 7,468 B; adding a 1,024 B structured instruction payload crosses 8,192 B cleanly.
  const twoSignerMessage = {
    header: {
      numRequiredSignatures: 2,
      numReadonlySignedAccounts: 0,
      numReadonlyUnsignedAccounts: 2,
    },
    config: {
      priorityFee: 2500n,
      computeUnitLimit: 350_000,
    },
    lifetimeSpecifier: sha256Bytes(new TextEncoder().encode("solpq-blockhash-two-signer-12kib")),
    accountKeys: [
      mldsa1.addressBytes,
      mldsa2.addressBytes,
      recipientKey,
      SYSTEM_PROGRAM_ID_BYTES,
      payloadProgramKey,
    ],
    instructions: [
      {
        programIdIndex: 3,
        accountKeyIndexes: new Uint8Array([0, 2]),
        data: systemTransferData(2_500_000n),
      },
      {
        programIdIndex: 4,
        accountKeyIndexes: new Uint8Array([0, 1]),
        data: deterministicPayload("solpq-12kib-instruction-payload-v1", 1024),
      },
    ],
  };
  const vTwoSigner12k = buildSignedVector({
    vector: "mldsa44_two_signer_12kib",
    description:
      "Valid two-signer FIPS 204 ML-DSA-44 TxV2 transaction exceeding 8,192 B and within 12,288 B",
    scheme: "ML-DSA-44",
    message: twoSignerMessage,
    signers: [mldsa1, mldsa2],
    primaryMlDsaSlotIndex: 0,
    maxBytes: MAX_TX_V2_12KIB_BYTES,
  });
  if (vTwoSigner12k.bytes <= MAX_TX_V2_EDGENET_BYTES || vTwoSigner12k.bytes > MAX_TX_V2_12KIB_BYTES) {
    throw new Error(
      `mldsa44_two_signer_12kib must be in (8192, 12288], got ${vTwoSigner12k.bytes}`,
    );
  }

  // 3. Valid mixed Ed25519 + ML-DSA-44 2-signer TxV2 transaction (<= 8,192 B).
  const mixedMessage = {
    header: {
      numRequiredSignatures: 2,
      numReadonlySignedAccounts: 0,
      numReadonlyUnsignedAccounts: 1,
    },
    config: {
      priorityFee: 1500n,
      computeUnitLimit: 250_000,
    },
    lifetimeSpecifier: sha256Bytes(new TextEncoder().encode("solpq-blockhash-mixed-v2")),
    accountKeys: [
      ed1.addressBytes,
      mldsa1.addressBytes,
      recipientKey,
      SYSTEM_PROGRAM_ID_BYTES,
    ],
    instructions: [
      {
        programIdIndex: 3,
        accountKeyIndexes: new Uint8Array([0, 2]),
        data: systemTransferData(500_000n),
      },
      {
        programIdIndex: 3,
        accountKeyIndexes: new Uint8Array([1, 2]),
        data: systemTransferData(750_000n),
      },
    ],
  };
  const vMixed = buildSignedVector({
    vector: "mixed_ed25519_mldsa44_v2",
    description: "Valid mixed Ed25519 + FIPS 204 ML-DSA-44 two-signer TxV2 transaction (<= 8,192 B)",
    scheme: "Ed25519+ML-DSA-44",
    message: mixedMessage,
    signers: [ed1, mldsa1],
    primaryMlDsaSlotIndex: 1,
    maxBytes: MAX_TX_V2_EDGENET_BYTES,
  });
  if (vMixed.bytes > MAX_TX_V2_EDGENET_BYTES) {
    throw new Error(`mixed_ed25519_mldsa44_v2 unexpectedly exceeded 8,192 B: ${vMixed.bytes}`);
  }

  // 4. Negative control: 1-bit flip in the ML-DSA-44 signature of mldsa44_single_v2.
  const forgedSigBytes = hexToBytes(vSingle.signature_hex);
  forgedSigBytes[0] = forgedSigBytes[0] ^ 1;
  const forgedTx = deserializeTransactionV2(hexToBytes(vSingle.wire_hex));
  const forgedWire = serializeTransactionV2(
    {
      message: forgedTx.message,
      signatures: [
        {
          ...forgedTx.signatures[0],
          signature: forgedSigBytes,
        },
      ],
    },
    { maxBytes: MAX_TX_V2_EDGENET_BYTES },
  );
  if (verifyTransactionV2Signatures(deserializeTransactionV2(forgedWire)).valid) {
    throw new Error("mldsa44_forged_signature unexpectedly verified");
  }
  const vForged = {
    vector: "mldsa44_forged_signature",
    description:
      "Negative control: 1-bit flip in the ML-DSA-44 signature of mldsa44_single_v2",
    expected: "reject",
    mutation: "signature_bit_flip",
    scheme: "ML-DSA-44",
    signers: 1,
    bytes: forgedWire.length,
    txid_hex: vSingle.txid_hex,
    signer_address: vSingle.signer_address,
    signer_address_hex: vSingle.signer_address_hex,
    bump: vSingle.bump,
    public_key_hex: vSingle.public_key_hex,
    message_hex: vSingle.message_hex,
    signature_hex: bytesToHex(forgedSigBytes),
    wire_hex: bytesToHex(forgedWire),
    signer_slots: [
      {
        ...vSingle.signer_slots[0],
        signature_hex: bytesToHex(forgedSigBytes),
      },
    ],
  };

  // 5. Negative control: 1-byte tamper in serialized message bytes (instruction data) with original signature.
  const tamperedMsgBytes = hexToBytes(vSingle.message_hex);
  tamperedMsgBytes[tamperedMsgBytes.length - 1] =
    (tamperedMsgBytes[tamperedMsgBytes.length - 1] + 1) & 0xff;
  const singleSigChunk = hexToBytes(vSingle.wire_hex).slice(tamperedMsgBytes.length);
  const tamperedWire = new Uint8Array(tamperedMsgBytes.length + singleSigChunk.length);
  tamperedWire.set(tamperedMsgBytes, 0);
  tamperedWire.set(singleSigChunk, tamperedMsgBytes.length);
  // Confirm tampered wire is still syntactically valid TxV2 and fails only signature verification.
  const parsedTampered = deserializeTransactionV2(tamperedWire);
  if (verifyTransactionV2Signatures(parsedTampered).valid) {
    throw new Error("mldsa44_tampered_message unexpectedly verified");
  }
  const vTampered = {
    vector: "mldsa44_tampered_message",
    description:
      "Negative control: 1-byte tamper in serialized V2 message instruction data with original signature",
    expected: "reject",
    mutation: "message_byte_tamper",
    scheme: "ML-DSA-44",
    signers: 1,
    bytes: tamperedWire.length,
    txid_hex: bytesToHex(computeTransactionV2Id(tamperedMsgBytes)),
    signer_address: vSingle.signer_address,
    signer_address_hex: vSingle.signer_address_hex,
    bump: vSingle.bump,
    public_key_hex: vSingle.public_key_hex,
    message_hex: bytesToHex(tamperedMsgBytes),
    signature_hex: vSingle.signature_hex,
    wire_hex: bytesToHex(tamperedWire),
    signer_slots: vSingle.signer_slots,
  };

  // 6. Negative control: valid ML-DSA-44 signature from signer 1 verified against a different
  // ML-DSA-44 public key whose PDA binding is valid (off-curve canonical bump), so parsing and
  // PDA verification both pass and rejection occurs strictly inside FIPS 204 ml_dsa44.verify.
  const wrongPkMessage = {
    ...singleMessage,
    accountKeys: [mldsaWrong.addressBytes, recipientKey, SYSTEM_PROGRAM_ID_BYTES],
  };
  const wrongPkMsgBytes = serializeMessageV2(wrongPkMessage);
  const sigFromOtherKey = mlDsa44SignDeterministic(
    mldsa1.secretKey,
    wrongPkMsgBytes,
    mldsaWrong.addressBytes,
  );
  if (!mlDsa44Verify(mldsa1.publicKey, wrongPkMsgBytes, sigFromOtherKey, mldsaWrong.addressBytes)) {
    throw new Error("mldsa44_wrong_pubkey base signature unexpectedly failed under signer 1");
  }
  const wrongPkWire = serializeTransactionV2(
    {
      message: wrongPkMessage,
      signatures: [
        {
          scheme: SIGNATURE_SCHEME_ML_DSA_44,
          bump: mldsaWrong.bump,
          publicKey: mldsaWrong.publicKey,
          signature: sigFromOtherKey,
        },
      ],
    },
    { maxBytes: MAX_TX_V2_EDGENET_BYTES },
  );
  const wrongPkCheck = verifyTransactionV2Signatures(deserializeTransactionV2(wrongPkWire));
  if (
    wrongPkCheck.valid ||
    wrongPkCheck.reason !== "ML-DSA-44 signature verification failed at slot 0" ||
    mlDsa44Verify(
      mldsaWrong.publicKey,
      wrongPkMsgBytes,
      sigFromOtherKey,
      mldsaWrong.addressBytes,
    )
  ) {
    throw new Error(`mldsa44_wrong_pubkey unexpected verification outcome: ${wrongPkCheck.reason}`);
  }
  const vWrongPk = {
    vector: "mldsa44_wrong_pubkey",
    description:
      "Negative control: valid ML-DSA-44 signature from another key verified against a validly bound ML-DSA-44 public key",
    expected: "reject",
    mutation: "wrong_public_key",
    scheme: "ML-DSA-44",
    signers: 1,
    bytes: wrongPkWire.length,
    txid_hex: bytesToHex(computeTransactionV2Id(wrongPkMsgBytes)),
    signer_address: mldsaWrong.address,
    signer_address_hex: bytesToHex(mldsaWrong.addressBytes),
    bump: mldsaWrong.bump,
    public_key_hex: bytesToHex(mldsaWrong.publicKey),
    message_hex: bytesToHex(wrongPkMsgBytes),
    signature_hex: bytesToHex(sigFromOtherKey),
    wire_hex: bytesToHex(wrongPkWire),
    signer_slots: [
      {
        scheme: "ML-DSA-44",
        scheme_id: SIGNATURE_SCHEME_ML_DSA_44,
        bump: mldsaWrong.bump,
        address: mldsaWrong.address,
        address_hex: bytesToHex(mldsaWrong.addressBytes),
        public_key_hex: bytesToHex(mldsaWrong.publicKey),
        signature_hex: bytesToHex(sigFromOtherKey),
      },
    ],
  };

  return {
    schema_version: 1,
    standard: "FIPS 204 ML-DSA-44 + SIMD-0759 TxV2",
    seed_warning: SEED_WARNING,
    test_seeds_hex: FIXED_SEEDS,
    vectors: [vSingle, vTwoSigner12k, vMixed, vForged, vTampered, vWrongPk],
  };
}

export function serializeVectorsDocument() {
  return JSON.stringify(generateVectorsDocument(), null, 2) + "\n";
}

function main() {
  const args = new Set(process.argv.slice(2));
  const checkOnly = args.has("--check");
  const expected = serializeVectorsDocument();
  if (checkOnly) {
    let actual;
    try {
      actual = readFileSync(VECTORS_PATH, "utf8");
    } catch (err) {
      console.error(`Failed to read ${VECTORS_PATH}: ${err.message}`);
      process.exit(2);
    }
    if (actual !== expected) {
      console.error(
        `Drift detected in ${VECTORS_PATH}. Regenerate with: node compat/pq/generate.mjs`,
      );
      process.exit(1);
    }
    console.log(
      `OK: ${VECTORS_PATH} matches deterministic FIPS 204 ML-DSA-44 generation byte-for-byte (${Buffer.byteLength(expected, "utf8")} bytes).`,
    );
    return;
  }
  writeFileSync(VECTORS_PATH, expected, "utf8");
  console.log(
    `Wrote ${VECTORS_PATH} (${Buffer.byteLength(expected, "utf8")} bytes).`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
