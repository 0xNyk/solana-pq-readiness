import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { SIGNATURE_SCHEME_ML_DSA_44 } from "../lib/sdk/constants";
import { verifyTypedSignerAddress } from "../lib/sdk/pda";
import {
  deserializeTransactionV2,
  serializeTransactionV2,
  verifyTransactionV2Signatures,
} from "../lib/sdk/txv2";
import { mlDsa44Verify } from "../lib/sdk/mldsa";

const ROOT = resolve(__dirname, "..");
const VECTORS_PATH = resolve(ROOT, "compat/pq-vectors.json");
const GENERATE_SCRIPT = resolve(ROOT, "compat/pq/generate.mjs");
const RUN_SCRIPT = resolve(ROOT, "compat/pq/run.mjs");

interface PqVector {
  vector: string;
  expected: "verify" | "reject";
  scheme: string;
  signers: number;
  bytes: number;
  bump: number;
  signer_address_hex: string;
  public_key_hex: string;
  message_hex: string;
  signature_hex: string;
  wire_hex: string;
}

interface PqVectorsDocument {
  schema_version: number;
  seed_warning: string;
  vectors: PqVector[];
}

interface PqRunReport {
  tested: number;
  passed: number;
  positive_passed: number;
  negative_rejected: number;
  outcomes: Array<{
    vector: string;
    expected: "verify" | "reject";
    result: "verified" | "rejected" | "error";
    bytes: number;
    error?: string;
  }>;
}

function hexToUint8Array(hex: string): Uint8Array {
  return new Uint8Array(Buffer.from(hex, "hex"));
}

test.describe("PQ ML-DSA-44 runtime verification harness", () => {
  test("compat/pq/generate.mjs --check confirms zero drift", () => {
    const stdout = execFileSync(process.execPath, [GENERATE_SCRIPT, "--check"], {
      cwd: ROOT,
      encoding: "utf8",
    });
    expect(stdout).toContain("OK:");
    expect(stdout).toContain("byte-for-byte");

    const doc = JSON.parse(readFileSync(VECTORS_PATH, "utf8")) as PqVectorsDocument;
    expect(doc.seed_warning).toBe("TEST VECTOR SEED ONLY — NOT FOR PRODUCTION");
    expect(doc.vectors.map((v) => v.vector)).toEqual([
      "mldsa44_single_v2",
      "mldsa44_two_signer_12kib",
      "mixed_ed25519_mldsa44_v2",
      "mldsa44_forged_signature",
      "mldsa44_tampered_message",
      "mldsa44_wrong_pubkey",
    ]);

    const byName = Object.fromEntries(doc.vectors.map((v) => [v.vector, v]));
    expect(byName.mldsa44_single_v2.bytes).toBeLessThanOrEqual(8192);
    expect(byName.mldsa44_two_signer_12kib.bytes).toBeGreaterThan(8192);
    expect(byName.mldsa44_two_signer_12kib.bytes).toBeLessThanOrEqual(12288);
    expect(byName.mixed_ed25519_mldsa44_v2.bytes).toBeLessThanOrEqual(8192);
  });

  test("all 6 vectors cross-verify against lib/sdk/txv2.ts and lib/sdk/mldsa.ts", () => {
    const doc = JSON.parse(readFileSync(VECTORS_PATH, "utf8")) as PqVectorsDocument;

    for (const vec of doc.vectors) {
      const wire = hexToUint8Array(vec.wire_hex);
      expect(wire.length).toBe(vec.bytes);

      const tx = deserializeTransactionV2(wire);
      expect(tx.message.header.numRequiredSignatures).toBe(vec.signers);
      expect(tx.signatures.length).toBe(vec.signers);

      const roundTripped = serializeTransactionV2(tx, { allowOversize: true });
      expect(Buffer.from(roundTripped).equals(Buffer.from(wire))).toBe(true);

      const txVerification = verifyTransactionV2Signatures(tx);
      const directVerification = mlDsa44Verify(
        hexToUint8Array(vec.public_key_hex),
        hexToUint8Array(vec.message_hex),
        hexToUint8Array(vec.signature_hex),
        hexToUint8Array(vec.signer_address_hex),
      );

      if (vec.expected === "verify") {
        expect(txVerification.valid).toBe(true);
        expect(directVerification).toBe(true);
      } else {
        expect(txVerification.valid).toBe(false);
        expect(directVerification).toBe(false);
      }

      if (vec.vector === "mldsa44_wrong_pubkey") {
        // PDA binding must pass cleanly so rejection happens strictly in ML-DSA-44 verification.
        const pdaCheck = verifyTypedSignerAddress(
          tx.message.accountKeys[0]!,
          SIGNATURE_SCHEME_ML_DSA_44,
          tx.signatures[0]!.publicKey,
          tx.signatures[0]!.bump,
        );
        expect(pdaCheck.valid).toBe(true);
        expect(txVerification.results[0]?.reason).toBe(
          "FIPS 204 ML-DSA-44 signature verification failed",
        );
      }
    }
  });

  test("compat/pq/run.mjs --reference passes 6/6 with exact pq_runtime schema", () => {
    const run = spawnSync(process.execPath, [RUN_SCRIPT, "--reference"], {
      cwd: ROOT,
      encoding: "utf8",
    });
    expect(run.status).toBe(0);
    expect(run.stderr).toBe("");

    const report = JSON.parse(run.stdout) as PqRunReport;
    expect(report.tested).toBe(6);
    expect(report.passed).toBe(6);
    expect(report.positive_passed).toBe(3);
    expect(report.negative_rejected).toBe(3);
    expect(report.outcomes).toHaveLength(6);

    for (const outcome of report.outcomes) {
      expect(outcome.bytes).toBeGreaterThan(0);
      expect(outcome.error).toBeUndefined();
      if (outcome.expected === "verify") {
        expect(outcome.result).toBe("verified");
      } else {
        expect(outcome.result).toBe("rejected");
      }
    }
  });

  test("compat/pq/run.mjs fails on always-accept, always-reject, throwing, and malformed verifiers", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "solpq-pq-harness-"));
    try {
      const alwaysAcceptPath = join(tempDir, "always-accept.mjs");
      const alwaysRejectPath = join(tempDir, "always-reject.mjs");
      const throwingOnNegPath = join(tempDir, "throwing-on-neg.mjs");
      const malformedPath = join(tempDir, "malformed.mjs");
      writeFileSync(
        alwaysAcceptPath,
        "export function verifyVector() { return { verified: true }; }\n",
        "utf8",
      );
      writeFileSync(
        alwaysRejectPath,
        "export function verifyVector() { return { verified: false }; }\n",
        "utf8",
      );
      writeFileSync(
        throwingOnNegPath,
        `export function verifyVector(v) {
  if (v.expected === "verify") return { verified: true };
  throw new Error("simulated crash on negative vector");
}\n`,
        "utf8",
      );
      writeFileSync(
        malformedPath,
        "export function verifyVector() { return {}; }\n",
        "utf8",
      );

      const acceptRun = spawnSync(
        process.execPath,
        [RUN_SCRIPT, "--verifier", alwaysAcceptPath],
        { cwd: ROOT, encoding: "utf8" },
      );
      expect(acceptRun.status).toBe(1);
      const acceptReport = JSON.parse(acceptRun.stdout) as PqRunReport;
      expect(acceptReport.tested).toBe(6);
      expect(acceptReport.passed).toBe(3);
      expect(acceptReport.positive_passed).toBe(3);
      expect(acceptReport.negative_rejected).toBe(0);

      const rejectRun = spawnSync(
        process.execPath,
        [RUN_SCRIPT, "--verifier", alwaysRejectPath],
        { cwd: ROOT, encoding: "utf8" },
      );
      expect(rejectRun.status).toBe(1);
      const rejectReport = JSON.parse(rejectRun.stdout) as PqRunReport;
      expect(rejectReport.tested).toBe(6);
      expect(rejectReport.passed).toBe(3);
      expect(rejectReport.positive_passed).toBe(0);
      expect(rejectReport.negative_rejected).toBe(3);

      // A verifier that passes positives and throws on negatives MUST NOT earn negative_rejected credit.
      const throwRun = spawnSync(
        process.execPath,
        [RUN_SCRIPT, "--verifier", throwingOnNegPath],
        { cwd: ROOT, encoding: "utf8" },
      );
      expect(throwRun.status).toBe(1);
      const throwReport = JSON.parse(throwRun.stdout) as PqRunReport;
      expect(throwReport.tested).toBe(6);
      expect(throwReport.passed).toBe(3);
      expect(throwReport.positive_passed).toBe(3);
      expect(throwReport.negative_rejected).toBe(0);
      for (const outcome of throwReport.outcomes.filter((o) => o.expected === "reject")) {
        expect(outcome.result).toBe("error");
        expect(outcome.error).toContain("simulated crash on negative vector");
      }

      // A verifier returning {} MUST be classified as "error", never "rejected".
      const malformedRun = spawnSync(
        process.execPath,
        [RUN_SCRIPT, "--verifier", malformedPath],
        { cwd: ROOT, encoding: "utf8" },
      );
      expect(malformedRun.status).toBe(1);
      const malformedReport = JSON.parse(malformedRun.stdout) as PqRunReport;
      expect(malformedReport.tested).toBe(6);
      expect(malformedReport.passed).toBe(0);
      expect(malformedReport.positive_passed).toBe(0);
      expect(malformedReport.negative_rejected).toBe(0);
      for (const outcome of malformedReport.outcomes) {
        expect(outcome.result).toBe("error");
        expect(outcome.error).toContain("invalid result");
      }

      // Missing flag value or missing vectors file exits 2 cleanly.
      const missingVectorsArg = spawnSync(
        process.execPath,
        [RUN_SCRIPT, "--reference", "--vectors"],
        { cwd: ROOT, encoding: "utf8" },
      );
      expect(missingVectorsArg.status).toBe(2);
      const missingVectorsFile = spawnSync(
        process.execPath,
        [RUN_SCRIPT, "--reference", "--vectors", join(tempDir, "does-not-exist.json")],
        { cwd: ROOT, encoding: "utf8" },
      );
      expect(missingVectorsFile.status).toBe(2);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
