/**
 * Pure ESM SIMD-0759 TxV2 + FIPS 204 ML-DSA-44 + Ed25519 codec and verifier.
 * Mirrors lib/sdk/txv2.ts and lib/sdk/pda.ts byte-for-byte with zero extra dependencies.
 */
import { createHash } from "node:crypto";
import { ed25519 } from "@noble/curves/ed25519.js";
import { blake3 } from "@noble/hashes/blake3.js";
import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";

export const SIGNATURE_SCHEME_ED25519 = 0x00;
export const SIGNATURE_SCHEME_ML_DSA_44 = 0x01;

export const ED25519_PUBLIC_KEY_BYTES = 32;
export const ED25519_SIGNATURE_BYTES = 64;
export const ED25519_TYPED_SLOT_BYTES = 1 + ED25519_SIGNATURE_BYTES; // 65 B

export const ML_DSA_44_PUBLIC_KEY_BYTES = 1312;
export const ML_DSA_44_SIGNATURE_BYTES = 2420;
export const ML_DSA_44_BUMP_BYTES = 1;
export const ML_DSA_44_TYPED_SLOT_BYTES =
  1 + ML_DSA_44_BUMP_BYTES + ML_DSA_44_PUBLIC_KEY_BYTES + ML_DSA_44_SIGNATURE_BYTES; // 3734 B

export const V2_MESSAGE_PREFIX = 0x82;
export const MAX_TX_V2_EDGENET_BYTES = 8192;
export const MAX_TX_V2_12KIB_BYTES = 12288;

export const CONFIG_MASK_PRIORITY_FEE = 0b11;
export const CONFIG_MASK_COMPUTE_UNIT_LIMIT = 0b100;
export const CONFIG_MASK_LOADED_ACCOUNTS_DATA_SIZE = 0b1000;
export const CONFIG_MASK_HEAP_SIZE = 0b10000;
export const CONFIG_MASK_KNOWN_BITS =
  CONFIG_MASK_PRIORITY_FEE |
  CONFIG_MASK_COMPUTE_UNIT_LIMIT |
  CONFIG_MASK_LOADED_ACCOUNTS_DATA_SIZE |
  CONFIG_MASK_HEAP_SIZE;

const TYPED_SIGNER_SEED = new TextEncoder().encode("typed-signer");
const PDA_MARKER = new TextEncoder().encode("ProgramDerivedAddress");
const TRANSACTION_ID_DOMAIN = new TextEncoder().encode("solana-tx-message-v1");
export const SYSTEM_PROGRAM_ID_BYTES = new Uint8Array(32);

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function bytesToHex(bytes) {
  return Buffer.from(bytes).toString("hex");
}

export function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
    throw new Error("Invalid hex string");
  }
  return new Uint8Array(Buffer.from(hex, "hex"));
}

export function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function concatBytes(...arrays) {
  let total = 0;
  for (const a of arrays) total += a.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

export function sha256Bytes(...parts) {
  const h = createHash("sha256");
  for (const p of parts) {
    h.update(p);
  }
  return new Uint8Array(h.digest());
}

export function encodeBase58(bytes) {
  if (bytes.length === 0) return "";
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  let n = 0n;
  for (let i = zeros; i < bytes.length; i++) {
    n = (n << 8n) | BigInt(bytes[i]);
  }
  let encoded = "";
  while (n > 0n) {
    encoded = BASE58_ALPHABET[Number(n % 58n)] + encoded;
    n /= 58n;
  }
  return "1".repeat(zeros) + encoded;
}

export function isOnEd25519Curve(bytes) {
  if (bytes.length !== 32) return false;
  try {
    ed25519.Point.fromBytes(bytes, true);
    return true;
  } catch {
    return false;
  }
}

export function deriveTypedSignerAddress(scheme, publicKey, bump) {
  if (scheme === SIGNATURE_SCHEME_ED25519) {
    if (publicKey.length !== ED25519_PUBLIC_KEY_BYTES) {
      throw new Error(`Expected 32-byte Ed25519 public key, got ${publicKey.length}`);
    }
    return {
      addressBytes: new Uint8Array(publicKey),
      address: encodeBase58(publicKey),
      bump: 0,
      isOffCurve: !isOnEd25519Curve(publicKey),
    };
  }
  if (scheme === SIGNATURE_SCHEME_ML_DSA_44) {
    if (publicKey.length !== ML_DSA_44_PUBLIC_KEY_BYTES) {
      throw new Error(`Expected 1312-byte ML-DSA-44 public key, got ${publicKey.length}`);
    }
    const pkHash = sha256Bytes(publicKey);
    const tryBump = (candidateBump) => {
      const candidate = sha256Bytes(
        TYPED_SIGNER_SEED,
        new Uint8Array([SIGNATURE_SCHEME_ML_DSA_44]),
        pkHash,
        new Uint8Array([candidateBump]),
        SYSTEM_PROGRAM_ID_BYTES,
        PDA_MARKER,
      );
      if (isOnEd25519Curve(candidate)) return null;
      return candidate;
    };
    if (bump !== undefined) {
      if (!Number.isInteger(bump) || bump < 0 || bump > 255) {
        throw new Error(`Invalid PDA bump: ${bump}`);
      }
      const addressBytes = tryBump(bump);
      if (!addressBytes) {
        throw new Error("Derived address falls on the Ed25519 curve");
      }
      return {
        addressBytes,
        address: encodeBase58(addressBytes),
        bump,
        isOffCurve: true,
      };
    }
    for (let b = 255; b >= 0; b--) {
      const addressBytes = tryBump(b);
      if (addressBytes) {
        return {
          addressBytes,
          address: encodeBase58(addressBytes),
          bump: b,
          isOffCurve: true,
        };
      }
    }
    throw new Error("Unable to find off-curve PDA bump");
  }
  throw new Error(`Unsupported signature scheme: ${scheme}`);
}

export function verifyTypedSignerAddress(addressBytes, scheme, publicKey, bump) {
  if (addressBytes.length !== 32) {
    return { valid: false, reason: `Invalid address length: ${addressBytes.length}` };
  }
  if (scheme === SIGNATURE_SCHEME_ED25519) {
    if (publicKey.length !== ED25519_PUBLIC_KEY_BYTES) {
      return { valid: false, reason: `Invalid Ed25519 public key length: ${publicKey.length}` };
    }
    return bytesEqual(addressBytes, publicKey)
      ? { valid: true }
      : { valid: false, reason: "Ed25519 public key does not match account address" };
  }
  if (scheme === SIGNATURE_SCHEME_ML_DSA_44) {
    if (publicKey.length !== ML_DSA_44_PUBLIC_KEY_BYTES) {
      return { valid: false, reason: `Invalid ML-DSA-44 public key length: ${publicKey.length}` };
    }
    if (!Number.isInteger(bump) || bump < 0 || bump > 255) {
      return { valid: false, reason: `Invalid PDA bump: ${bump}` };
    }
    if (isOnEd25519Curve(addressBytes)) {
      return { valid: false, reason: "ML-DSA-44 address must be off-curve" };
    }
    try {
      const derived = deriveTypedSignerAddress(scheme, publicKey, bump);
      if (!bytesEqual(addressBytes, derived.addressBytes)) {
        return { valid: false, reason: "Derived ML-DSA-44 PDA does not match signer address" };
      }
      return { valid: true };
    } catch (err) {
      return { valid: false, reason: err.message };
    }
  }
  return { valid: false, reason: `Unsupported signature scheme: ${scheme}` };
}

export function generateMlDsa44Keypair(seed) {
  if (!(seed instanceof Uint8Array) || seed.length !== 32) {
    throw new Error("ML-DSA-44 seed must be a 32-byte Uint8Array");
  }
  const { publicKey, secretKey } = ml_dsa44.keygen(seed);
  const derived = deriveTypedSignerAddress(SIGNATURE_SCHEME_ML_DSA_44, publicKey);
  return {
    scheme: SIGNATURE_SCHEME_ML_DSA_44,
    publicKey,
    secretKey,
    addressBytes: derived.addressBytes,
    address: derived.address,
    bump: derived.bump,
  };
}

export function generateEd25519Keypair(seed) {
  if (!(seed instanceof Uint8Array) || seed.length !== 32) {
    throw new Error("Ed25519 seed must be a 32-byte Uint8Array");
  }
  const secretKey = new Uint8Array(seed);
  const publicKey = ed25519.getPublicKey(secretKey);
  const derived = deriveTypedSignerAddress(SIGNATURE_SCHEME_ED25519, publicKey);
  return {
    scheme: SIGNATURE_SCHEME_ED25519,
    publicKey,
    secretKey,
    addressBytes: derived.addressBytes,
    address: derived.address,
    bump: 0,
  };
}

/** Deterministic FIPS 204 ML-DSA-44 signing (rnd = 0^32, ctx = 32-byte signer PDA). */
export function mlDsa44SignDeterministic(secretKey, messageBytes, contextBytes) {
  return ml_dsa44.sign(messageBytes, secretKey, {
    context: contextBytes,
    extraEntropy: false,
  });
}

export function mlDsa44Verify(publicKey, messageBytes, signatureBytes, contextBytes) {
  return ml_dsa44.verify(signatureBytes, messageBytes, publicKey, {
    context: contextBytes,
  });
}

export function computeTransactionV2Id(serializedMessageV2) {
  return blake3
    .create({})
    .update(TRANSACTION_ID_DOMAIN)
    .update(serializedMessageV2)
    .digest();
}

export function encodeConfigMask(config) {
  let mask = 0;
  if (config.priorityFee !== undefined) mask |= CONFIG_MASK_PRIORITY_FEE;
  if (config.computeUnitLimit !== undefined) mask |= CONFIG_MASK_COMPUTE_UNIT_LIMIT;
  if (config.loadedAccountsDataSizeLimit !== undefined) {
    mask |= CONFIG_MASK_LOADED_ACCOUNTS_DATA_SIZE;
  }
  if (config.heapSize !== undefined) mask |= CONFIG_MASK_HEAP_SIZE;
  return mask >>> 0;
}

function computeConfigValuesSize(config) {
  let size = 0;
  if (config.priorityFee !== undefined) size += 8;
  if (config.computeUnitLimit !== undefined) size += 4;
  if (config.loadedAccountsDataSizeLimit !== undefined) size += 4;
  if (config.heapSize !== undefined) size += 4;
  return size;
}

export function serializeMessageV2(message) {
  if (message.lifetimeSpecifier.length !== 32) {
    throw new Error("lifetimeSpecifier must be 32 bytes");
  }
  const fixedHeaderSize = 42;
  const keysSize = message.accountKeys.length * 32;
  const configSize = computeConfigValuesSize(message.config);
  let ixHeadersSize = 0;
  let ixBodiesSize = 0;
  for (const ix of message.instructions) {
    ixHeadersSize += 4;
    ixBodiesSize += ix.accountKeyIndexes.length + ix.data.length;
  }
  const totalSize = fixedHeaderSize + keysSize + configSize + ixHeadersSize + ixBodiesSize;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  let offset = 0;

  out[offset++] = V2_MESSAGE_PREFIX;
  out[offset++] = message.header.numRequiredSignatures & 0xff;
  out[offset++] = message.header.numReadonlySignedAccounts & 0xff;
  out[offset++] = message.header.numReadonlyUnsignedAccounts & 0xff;

  view.setUint32(offset, encodeConfigMask(message.config), true);
  offset += 4;

  out.set(message.lifetimeSpecifier, offset);
  offset += 32;

  out[offset++] = message.instructions.length;
  out[offset++] = message.accountKeys.length;

  for (const key of message.accountKeys) {
    out.set(key, offset);
    offset += 32;
  }

  if (message.config.priorityFee !== undefined) {
    view.setBigUint64(offset, message.config.priorityFee, true);
    offset += 8;
  }
  if (message.config.computeUnitLimit !== undefined) {
    view.setUint32(offset, message.config.computeUnitLimit, true);
    offset += 4;
  }
  if (message.config.loadedAccountsDataSizeLimit !== undefined) {
    view.setUint32(offset, message.config.loadedAccountsDataSizeLimit, true);
    offset += 4;
  }
  if (message.config.heapSize !== undefined) {
    view.setUint32(offset, message.config.heapSize, true);
    offset += 4;
  }

  for (const ix of message.instructions) {
    out[offset++] = ix.programIdIndex & 0xff;
    out[offset++] = ix.accountKeyIndexes.length & 0xff;
    view.setUint16(offset, ix.data.length, true);
    offset += 2;
  }

  for (const ix of message.instructions) {
    out.set(ix.accountKeyIndexes, offset);
    offset += ix.accountKeyIndexes.length;
    out.set(ix.data, offset);
    offset += ix.data.length;
  }

  return out;
}

export function deserializeMessageV2(bytes, startOffset = 0) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = startOffset;
  if (bytes.length - offset < 42) throw new Error("Truncated V2 message header");
  const prefix = bytes[offset++];
  if (prefix !== V2_MESSAGE_PREFIX) {
    throw new Error(`Expected V2 prefix 0x82, got 0x${prefix.toString(16)}`);
  }

  const header = {
    numRequiredSignatures: bytes[offset++],
    numReadonlySignedAccounts: bytes[offset++],
    numReadonlyUnsignedAccounts: bytes[offset++],
  };

  const mask = view.getUint32(offset, true);
  offset += 4;
  if ((mask | CONFIG_MASK_KNOWN_BITS) !== CONFIG_MASK_KNOWN_BITS) {
    throw new Error(`Unknown TransactionConfigMask bits: 0x${mask.toString(16)}`);
  }
  const pfBits = mask & CONFIG_MASK_PRIORITY_FEE;
  if (pfBits !== 0 && pfBits !== CONFIG_MASK_PRIORITY_FEE) {
    throw new Error("Invalid priority fee config mask bits");
  }

  const lifetimeSpecifier = bytes.slice(offset, offset + 32);
  offset += 32;

  const numInstructions = bytes[offset++];
  const numAddresses = bytes[offset++];
  if (offset + numAddresses * 32 > bytes.length) {
    throw new Error("Truncated V2 message account keys");
  }
  const accountKeys = [];
  for (let i = 0; i < numAddresses; i++) {
    accountKeys.push(bytes.slice(offset, offset + 32));
    offset += 32;
  }

  let priorityFee;
  let computeUnitLimit;
  let loadedAccountsDataSizeLimit;
  let heapSize;
  if ((mask & CONFIG_MASK_PRIORITY_FEE) === CONFIG_MASK_PRIORITY_FEE) {
    if (offset + 8 > bytes.length) throw new Error("Truncated priorityFee config");
    priorityFee = view.getBigUint64(offset, true);
    offset += 8;
  }
  if ((mask & CONFIG_MASK_COMPUTE_UNIT_LIMIT) !== 0) {
    if (offset + 4 > bytes.length) throw new Error("Truncated computeUnitLimit config");
    computeUnitLimit = view.getUint32(offset, true);
    offset += 4;
  }
  if ((mask & CONFIG_MASK_LOADED_ACCOUNTS_DATA_SIZE) !== 0) {
    if (offset + 4 > bytes.length) throw new Error("Truncated loadedAccountsDataSizeLimit config");
    loadedAccountsDataSizeLimit = view.getUint32(offset, true);
    offset += 4;
  }
  if ((mask & CONFIG_MASK_HEAP_SIZE) !== 0) {
    if (offset + 4 > bytes.length) throw new Error("Truncated heapSize config");
    heapSize = view.getUint32(offset, true);
    offset += 4;
  }

  if (offset + numInstructions * 4 > bytes.length) {
    throw new Error("Truncated V2 instruction headers");
  }
  const ixMeta = [];
  for (let i = 0; i < numInstructions; i++) {
    const programIdIndex = bytes[offset++];
    const numAccounts = bytes[offset++];
    const dataLen = view.getUint16(offset, true);
    offset += 2;
    ixMeta.push({ programIdIndex, numAccounts, dataLen });
  }

  const instructions = [];
  for (const meta of ixMeta) {
    if (offset + meta.numAccounts + meta.dataLen > bytes.length) {
      throw new Error("Truncated V2 instruction body");
    }
    const accountKeyIndexes = bytes.slice(offset, offset + meta.numAccounts);
    offset += meta.numAccounts;
    const data = bytes.slice(offset, offset + meta.dataLen);
    offset += meta.dataLen;
    instructions.push({
      programIdIndex: meta.programIdIndex,
      accountKeyIndexes,
      data,
    });
  }

  return {
    message: {
      header,
      config: {
        priorityFee,
        computeUnitLimit,
        loadedAccountsDataSizeLimit,
        heapSize,
      },
      lifetimeSpecifier,
      accountKeys,
      instructions,
    },
    bytesRead: offset - startOffset,
  };
}

export function serializeTypedSignature(entry) {
  if (entry.scheme === SIGNATURE_SCHEME_ED25519) {
    if (entry.signature.length !== ED25519_SIGNATURE_BYTES) {
      throw new Error(`Invalid Ed25519 signature length: ${entry.signature.length}`);
    }
    const out = new Uint8Array(ED25519_TYPED_SLOT_BYTES);
    out[0] = SIGNATURE_SCHEME_ED25519;
    out.set(entry.signature, 1);
    return out;
  }
  if (entry.scheme === SIGNATURE_SCHEME_ML_DSA_44) {
    if (entry.publicKey.length !== ML_DSA_44_PUBLIC_KEY_BYTES) {
      throw new Error(`Invalid ML-DSA-44 publicKey length: ${entry.publicKey.length}`);
    }
    if (entry.signature.length !== ML_DSA_44_SIGNATURE_BYTES) {
      throw new Error(`Invalid ML-DSA-44 signature length: ${entry.signature.length}`);
    }
    const out = new Uint8Array(ML_DSA_44_TYPED_SLOT_BYTES);
    out[0] = SIGNATURE_SCHEME_ML_DSA_44;
    out[1] = entry.bump & 0xff;
    out.set(entry.publicKey, 2);
    out.set(entry.signature, 2 + ML_DSA_44_PUBLIC_KEY_BYTES);
    return out;
  }
  throw new Error(`Unsupported signature scheme: ${entry.scheme}`);
}

export function deserializeTypedSignature(bytes, startOffset = 0) {
  if (startOffset >= bytes.length) {
    throw new Error("Truncated typed signature");
  }
  const scheme = bytes[startOffset];
  if (scheme === SIGNATURE_SCHEME_ED25519) {
    if (startOffset + ED25519_TYPED_SLOT_BYTES > bytes.length) {
      throw new Error("Truncated Ed25519 typed signature");
    }
    return {
      entry: {
        scheme: SIGNATURE_SCHEME_ED25519,
        bump: 0,
        publicKey: new Uint8Array(0),
        signature: bytes.slice(startOffset + 1, startOffset + ED25519_TYPED_SLOT_BYTES),
      },
      bytesRead: ED25519_TYPED_SLOT_BYTES,
    };
  }
  if (scheme === SIGNATURE_SCHEME_ML_DSA_44) {
    if (startOffset + ML_DSA_44_TYPED_SLOT_BYTES > bytes.length) {
      throw new Error("Truncated ML-DSA-44 typed signature");
    }
    const bump = bytes[startOffset + 1];
    const pkStart = startOffset + 2;
    const sigStart = pkStart + ML_DSA_44_PUBLIC_KEY_BYTES;
    return {
      entry: {
        scheme: SIGNATURE_SCHEME_ML_DSA_44,
        bump,
        publicKey: bytes.slice(pkStart, sigStart),
        signature: bytes.slice(sigStart, sigStart + ML_DSA_44_SIGNATURE_BYTES),
      },
      bytesRead: ML_DSA_44_TYPED_SLOT_BYTES,
    };
  }
  throw new Error(`Unknown signature scheme discriminant: 0x${scheme.toString(16)}`);
}

export function serializeTransactionV2(tx, { maxBytes = MAX_TX_V2_12KIB_BYTES } = {}) {
  if (tx.signatures.length !== tx.message.header.numRequiredSignatures) {
    throw new Error("Signature count does not match numRequiredSignatures");
  }
  const msgBytes = serializeMessageV2(tx.message);
  const sigChunks = tx.signatures.map((s) => serializeTypedSignature(s));
  const out = concatBytes(msgBytes, ...sigChunks);
  if (out.length > maxBytes) {
    throw new Error(`Serialized TxV2 size (${out.length} B) exceeds limit (${maxBytes} B)`);
  }
  return out;
}

export function deserializeTransactionV2(bytes) {
  const { message, bytesRead } = deserializeMessageV2(bytes, 0);
  let offset = bytesRead;
  const signatures = [];
  for (let i = 0; i < message.header.numRequiredSignatures; i++) {
    const { entry, bytesRead: slotLen } = deserializeTypedSignature(bytes, offset);
    signatures.push(entry);
    offset += slotLen;
  }
  if (offset !== bytes.length) {
    throw new Error(`Trailing bytes in TxV2 wire: consumed ${offset} of ${bytes.length}`);
  }
  return { message, signatures, messageBytes: bytes.slice(0, bytesRead) };
}

export function verifyTransactionV2Signatures(tx) {
  const msgBytes = serializeMessageV2(tx.message);
  if (tx.signatures.length !== tx.message.header.numRequiredSignatures) {
    return { valid: false, reason: "Signature count mismatch" };
  }
  for (let i = 0; i < tx.signatures.length; i++) {
    const entry = tx.signatures[i];
    const signerAddressBytes = tx.message.accountKeys[i];
    if (!signerAddressBytes) {
      return { valid: false, reason: `Missing signer account key at index ${i}` };
    }
    if (entry.scheme === SIGNATURE_SCHEME_ED25519) {
      let ok = false;
      try {
        ok = ed25519.verify(entry.signature, msgBytes, signerAddressBytes, { zip215: false });
      } catch {
        ok = false;
      }
      if (!ok) return { valid: false, reason: `Ed25519 verification failed at slot ${i}` };
    } else if (entry.scheme === SIGNATURE_SCHEME_ML_DSA_44) {
      const addrCheck = verifyTypedSignerAddress(
        signerAddressBytes,
        SIGNATURE_SCHEME_ML_DSA_44,
        entry.publicKey,
        entry.bump,
      );
      if (!addrCheck.valid) {
        return { valid: false, reason: addrCheck.reason ?? `ML-DSA-44 PDA mismatch at slot ${i}` };
      }
      let ok = false;
      try {
        ok = mlDsa44Verify(entry.publicKey, msgBytes, entry.signature, signerAddressBytes);
      } catch {
        ok = false;
      }
      if (!ok) return { valid: false, reason: `ML-DSA-44 signature verification failed at slot ${i}` };
    } else {
      return { valid: false, reason: `Unsupported signature scheme at slot ${i}` };
    }
  }
  return { valid: true };
}
