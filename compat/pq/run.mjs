#!/usr/bin/env node
/**
 * Post-Quantum (FIPS 204 ML-DSA-44 + SIMD-0759 TxV2) runtime verification probe runner.
 *
 * Reads compat/pq-vectors.json and executes a verifier against every positive ("verify")
 * and negative ("reject") vector, outputting clean JSON matching the pq_runtime evidence schema.
 *
 * Usage:
 *   node compat/pq/run.mjs --reference
 *   node compat/pq/run.mjs --verifier path/to/verifier.mjs
 *   node compat/pq/run.mjs --reference --vectors path/to/pq-vectors.json
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  MAX_TX_V2_12KIB_BYTES,
  SIGNATURE_SCHEME_ML_DSA_44,
  bytesEqual,
  deserializeTransactionV2,
  hexToBytes,
  mlDsa44Verify,
  serializeTransactionV2,
  verifyTransactionV2Signatures,
} from "./codec.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_VECTORS_PATH = resolve(HERE, "..", "pq-vectors.json");

/**
 * Built-in reference verifier over @noble/post-quantum ML-DSA-44 + SIMD-0759 TxV2.
 * Returns { verified: boolean, reason?: string }.
 */
export function referenceVerifyVector(vector) {
  try {
    const wireBytes = hexToBytes(vector.wire_hex);
    if (wireBytes.length !== vector.bytes) {
      return { verified: false, reason: "Wire byte length mismatch" };
    }
    const expectedMsg = hexToBytes(vector.message_hex);
    const expectedPk = hexToBytes(vector.public_key_hex);
    const expectedSig = hexToBytes(vector.signature_hex);
    const expectedSignerAddr = hexToBytes(vector.signer_address_hex);

    const parsed = deserializeTransactionV2(wireBytes);
    if (parsed.message.header.numRequiredSignatures !== vector.signers) {
      return { verified: false, reason: "Signer count mismatch" };
    }
    if (!bytesEqual(parsed.messageBytes, expectedMsg)) {
      return { verified: false, reason: "Deserialized message bytes differ from vector" };
    }
    const reserialized = serializeTransactionV2(parsed, {
      maxBytes: MAX_TX_V2_12KIB_BYTES,
    });
    if (!bytesEqual(reserialized, wireBytes)) {
      return { verified: false, reason: "Wire round-trip bytes differ" };
    }

    const txCheck = verifyTransactionV2Signatures(parsed);
    if (!txCheck.valid) {
      return { verified: false, reason: txCheck.reason };
    }

    const hasMatchingMlDsaSlot = parsed.signatures.some(
      (slot) =>
        slot.scheme === SIGNATURE_SCHEME_ML_DSA_44 &&
        bytesEqual(slot.publicKey, expectedPk) &&
        bytesEqual(slot.signature, expectedSig),
    );
    if (!hasMatchingMlDsaSlot) {
      return { verified: false, reason: "Primary ML-DSA-44 slot does not match vector metadata" };
    }

    const directOk = mlDsa44Verify(
      expectedPk,
      expectedMsg,
      expectedSig,
      expectedSignerAddr,
    );
    if (!directOk) {
      return { verified: false, reason: "Direct FIPS 204 ML-DSA-44 verification failed" };
    }

    return { verified: true };
  } catch (err) {
    return { verified: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

export async function runSuite(verifierFn, vectors) {
  if (!Array.isArray(vectors) || vectors.length === 0) {
    throw new Error("Vector list must be a non-empty array");
  }
  const outcomes = [];
  let passed = 0;
  let positivePassed = 0;
  let negativeRejected = 0;

  for (const vector of vectors) {
    let result;
    let error;
    try {
      const res = await verifierFn(vector);
      if (typeof res === "boolean") {
        result = res ? "verified" : "rejected";
      } else if (
        res !== null &&
        typeof res === "object" &&
        typeof res.verified === "boolean"
      ) {
        result = res.verified ? "verified" : "rejected";
      } else {
        result = "error";
        error =
          "Verifier returned invalid result (expected boolean or { verified: boolean })";
      }
    } catch (err) {
      result = "error";
      error = err instanceof Error ? err.message : String(err);
    }

    const ok =
      (vector.expected === "verify" && result === "verified") ||
      (vector.expected === "reject" && result === "rejected");
    if (ok) {
      passed += 1;
      if (vector.expected === "verify") positivePassed += 1;
      else negativeRejected += 1;
    }
    const outcome = {
      vector: vector.vector,
      expected: vector.expected,
      result,
      bytes: vector.bytes,
    };
    if (error !== undefined) {
      outcome.error = error;
    }
    outcomes.push(outcome);
  }

  return {
    tested: outcomes.length,
    passed,
    positive_passed: positivePassed,
    negative_rejected: negativeRejected,
    outcomes,
  };
}

function parseArgs(argv) {
  const opts = {
    reference: false,
    verifierPath: null,
    vectorsPath: DEFAULT_VECTORS_PATH,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--reference") {
      opts.reference = true;
    } else if (arg === "--verifier") {
      const next = argv[++i];
      if (!next || next.startsWith("-")) {
        throw new Error("--verifier requires a module path argument");
      }
      opts.verifierPath = next;
    } else if (arg === "--vectors") {
      const next = argv[++i];
      if (!next || next.startsWith("-")) {
        throw new Error("--vectors requires a file path argument");
      }
      opts.vectorsPath = next;
    } else if (arg === "-h" || arg === "--help") {
      console.error(
        "Usage: node compat/pq/run.mjs (--reference | --verifier <module.mjs>) [--vectors <file.json>]",
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!opts.reference && !opts.verifierPath) {
    throw new Error("Specify --reference or --verifier <module.mjs>");
  }
  if (opts.reference && opts.verifierPath) {
    throw new Error("Pass only one of --reference or --verifier");
  }
  return opts;
}

async function loadVerifier(opts) {
  if (opts.reference) return referenceVerifyVector;
  const resolved = resolve(opts.verifierPath);
  const mod = await import(pathToFileURL(resolved).href);
  const fn = mod.verifyVector ?? mod.default;
  if (typeof fn !== "function") {
    throw new Error(`Verifier module ${resolved} must export verifyVector(vector) or default function`);
  }
  return fn;
}

async function main() {
  let opts;
  let doc;
  let verifierFn;
  try {
    opts = parseArgs(process.argv.slice(2));
    doc = JSON.parse(readFileSync(opts.vectorsPath, "utf8"));
    if (!doc || !Array.isArray(doc.vectors) || doc.vectors.length === 0) {
      throw new Error(`Invalid vectors document at ${opts.vectorsPath}`);
    }
    verifierFn = await loadVerifier(opts);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(2);
  }
  const report = await runSuite(verifierFn, doc.vectors);
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  const allPassed =
    report.tested >= 4 &&
    report.passed === report.tested &&
    report.positive_passed > 0 &&
    report.negative_rejected > 0;
  process.exit(allPassed ? 0 : 1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
