import { ed25519 } from "@noble/curves/ed25519.js";
import {
  ED25519_PUBLIC_KEY_BYTES,
  ED25519_SIGNATURE_BYTES,
  ML_DSA_44_PUBLIC_KEY_BYTES,
  ML_DSA_44_SIGNATURE_BYTES,
  SIGNATURE_SCHEME_ED25519,
  SIGNATURE_SCHEME_ML_DSA_44,
  isOnEd25519Curve,
  mlDsa44Verify,
  toAddressBytes,
  verifyTypedSignerAddress,
  type ActiveSignatureScheme,
  type SolanaSignInPQInput,
  type SolanaSignInPQOutput,
} from "./wallet";
import {
  createSignInMessagePQ,
  parseSignInMessagePQ,
  type SignInMessagePQFields,
} from "./message";
import { bytesEqual } from "./pda";

// Optional fields checked under SIWS constraint semantics: any field specified
// in input (not undefined) must match the signed message exactly, while omitted
// fields may be populated by the wallet (e.g. domain, address, version, issuedAt).
const REQUEST_FIELDS = [
  ["statement", "Statement"],
  ["uri", "URI"],
  ["version", "Version"],
  ["chainId", "Chain ID"],
  ["nonce", "Nonce"],
  ["issuedAt", "Issued At"],
  ["expirationTime", "Expiration Time"],
  ["notBefore", "Not Before"],
  ["requestId", "Request ID"],
] as const;

/** The message format omits empty values, so treat them as absent. */
function present(value: string | undefined): string | undefined {
  return value ? value : undefined;
}

// RFC 3339 date-time requiring explicit UTC (Z) or numeric timezone offset.
const RFC3339_RE =
  /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(?:[Zz]|([+-])(\d{2}):(\d{2}))$/;

function parseRfc3339Ms(value: string): number | null {
  const m = RFC3339_RE.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = Number(m[6]);
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }
  if (m[8] !== undefined) {
    const tzHour = Number(m[9]);
    const tzMinute = Number(m[10]);
    if (tzHour > 23 || tzMinute > 59) return null;
  }
  // Reject calendar rollovers such as 2026-02-30.
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export interface VerifySignInPQOptions {
  /** Override current timestamp (ms) for expirationTime / notBefore checks. */
  readonly nowMs?: number;
  /**
   * Optional explicit FIPS 204 signing context override for ML-DSA-44.
   * Per SIMD-0759, defaults to the 32-byte signer address.
   */
  readonly contextOverride?: Uint8Array;
}

export interface VerifySignInPQChecks {
  readonly schemeConsistent: boolean;
  readonly addressMatchesPda: boolean;
  readonly offCurveInvariant: boolean;
  readonly messageMatchesInput: boolean;
  readonly timeWindowValid: boolean;
  readonly signatureValid: boolean;
}

export interface VerifySignInPQResult {
  readonly valid: boolean;
  readonly schemeId?: ActiveSignatureScheme;
  readonly signatureType?: "ed25519" | "ml-dsa-44";
  readonly address?: string;
  readonly parsed?: SignInMessagePQFields;
  readonly reason?: string;
  readonly checks: VerifySignInPQChecks;
}

/**
 * Verifies a Post-Quantum Sign-In With Solana (SIWS-PQ) output for both
 * legacy Ed25519 (0x00) and SIMD-0759 ML-DSA-44 (0x01) accounts.
 */
export function verifySignInPQ(
  input: SolanaSignInPQInput,
  output: SolanaSignInPQOutput,
  options?: VerifySignInPQOptions,
): VerifySignInPQResult {
  const checks = {
    schemeConsistent: false,
    addressMatchesPda: false,
    offCurveInvariant: false,
    messageMatchesInput: false,
    timeWindowValid: false,
    signatureValid: false,
  };

  const fail = (
    reason: string,
    parsed?: SignInMessagePQFields,
  ): VerifySignInPQResult => ({
    valid: false,
    schemeId: output.schemeId,
    signatureType: output.signatureType,
    address: output.account?.address,
    parsed,
    reason,
    checks,
  });

  // 1. Validate account presence and scheme consistency
  if (!output.account || typeof output.account.address !== "string") {
    return fail("Missing SIWS output account");
  }
  const isEd25519 =
    output.signatureType === "ed25519" &&
    output.schemeId === SIGNATURE_SCHEME_ED25519;
  const isMlDsa44 =
    output.signatureType === "ml-dsa-44" &&
    output.schemeId === SIGNATURE_SCHEME_ML_DSA_44;
  if (!isEd25519 && !isMlDsa44) {
    return fail(
      `Inconsistent or unsupported signatureType/schemeId: ${String(output.signatureType)} / ${String(output.schemeId)}`,
    );
  }
  if (
    output.account.schemeId !== output.schemeId ||
    output.account.signatureType !== output.signatureType ||
    output.account.bump !== output.bump ||
    !output.account.publicKey ||
    !output.publicKey ||
    !bytesEqual(output.account.publicKey, output.publicKey)
  ) {
    return fail(
      "SIWS output account metadata does not match top-level output fields",
    );
  }
  if (isEd25519 && output.bump !== 0) {
    return fail(`Invalid Ed25519 bump: expected 0, got ${output.bump}`);
  }
  checks.schemeConsistent = true;

  // 2. Parse signed message and validate against input expectations
  let parsed: SignInMessagePQFields;
  try {
    parsed = parseSignInMessagePQ(output.signedMessage);
  } catch (err) {
    return fail(
      `Failed to parse signed SIWS message: ${(err as Error).message}`,
    );
  }

  if (parsed.address !== output.account.address) {
    return fail(
      `Signed message address (${parsed.address}) does not match account address (${output.account.address})`,
      parsed,
    );
  }
  if (input.address !== undefined && parsed.address !== input.address) {
    return fail(
      `Address mismatch: expected ${input.address}, got ${parsed.address}`,
      parsed,
    );
  }
  if (input.domain !== undefined && parsed.domain !== input.domain) {
    return fail(
      `Domain mismatch: expected ${input.domain}, got ${parsed.domain}`,
      parsed,
    );
  }
  // Every field constrained by input must match exactly, while omitted fields
  // (undefined) may be populated by the wallet.
  for (const [key, label] of REQUEST_FIELDS) {
    if (input[key] === undefined) continue;
    const expected = present(input[key]);
    const actual = present(parsed[key]);
    if (expected !== actual) {
      return fail(
        `${label} mismatch: expected ${expected ?? "(none)"}, got ${actual ?? "(none)"}`,
        parsed,
      );
    }
  }
  if (input.resources !== undefined) {
    const actualResources = parsed.resources ?? [];
    if (
      input.resources.length !== actualResources.length ||
      input.resources.some((r, i) => r !== actualResources[i])
    ) {
      return fail(
        "Resources mismatch between SIWS input and signed message",
        parsed,
      );
    }
  }
  // The parser skips unknown lines and keeps the last of repeated fields, so
  // require the signed bytes to be exactly the message these fields produce.
  let canonicalBytes: Uint8Array;
  try {
    canonicalBytes = createSignInMessagePQ(parsed).bytes;
  } catch (err) {
    return fail(
      `Signed SIWS message is not in canonical form: ${(err as Error).message}`,
      parsed,
    );
  }
  if (!bytesEqual(canonicalBytes, output.signedMessage)) {
    return fail("Signed SIWS message is not in canonical form", parsed);
  }
  checks.messageMatchesInput = true;

  // 3. Validate time window if timestamps are present
  const now = options?.nowMs ?? Date.now();
  if (!Number.isFinite(now)) {
    return fail("Invalid verification timestamp (nowMs)", parsed);
  }
  if (parsed.expirationTime) {
    const exp = parseRfc3339Ms(parsed.expirationTime);
    if (exp === null) {
      return fail(
        `Invalid expirationTime timestamp: ${parsed.expirationTime}`,
        parsed,
      );
    }
    if (now > exp) {
      return fail(`SIWS message expired at ${parsed.expirationTime}`, parsed);
    }
  }
  if (parsed.notBefore) {
    const nbf = parseRfc3339Ms(parsed.notBefore);
    if (nbf === null) {
      return fail(`Invalid notBefore timestamp: ${parsed.notBefore}`, parsed);
    }
    if (now < nbf) {
      return fail(`SIWS message not valid before ${parsed.notBefore}`, parsed);
    }
  }
  checks.timeWindowValid = true;

  // 4. Decode 32-byte address
  let addressBytes: Uint8Array;
  try {
    addressBytes = toAddressBytes(output.account.address);
  } catch (err) {
    return fail((err as Error).message, parsed);
  }

  // 5. Scheme-specific address binding + cryptographic verification
  if (isEd25519) {
    if (output.publicKey.length !== ED25519_PUBLIC_KEY_BYTES) {
      return fail(
        `Invalid Ed25519 publicKey length: ${output.publicKey.length}`,
        parsed,
      );
    }
    if (output.signature.length !== ED25519_SIGNATURE_BYTES) {
      return fail(
        `Invalid Ed25519 signature length: ${output.signature.length}`,
        parsed,
      );
    }
    const addrCheck = verifyTypedSignerAddress(
      addressBytes,
      SIGNATURE_SCHEME_ED25519,
      output.publicKey,
      0,
    );
    if (!addrCheck.valid) {
      return fail(addrCheck.reason ?? "Ed25519 address mismatch", parsed);
    }
    checks.addressMatchesPda = true;
    checks.offCurveInvariant = true; // N/A for Ed25519 (on-curve by construction)

    if (options?.contextOverride && options.contextOverride.length > 0) {
      return fail(
        "Ed25519 verification does not accept a non-empty contextOverride",
        parsed,
      );
    }

    let sigOk = false;
    try {
      sigOk = ed25519.verify(
        output.signature,
        output.signedMessage,
        output.publicKey,
        {
          zip215: false,
        },
      );
    } catch {
      sigOk = false;
    }
    if (!sigOk) {
      return fail("Ed25519 signature verification failed", parsed);
    }
    checks.signatureValid = true;
    return {
      valid: true,
      schemeId: SIGNATURE_SCHEME_ED25519,
      signatureType: "ed25519",
      address: output.account.address,
      parsed,
      checks,
    };
  }

  // ML-DSA-44 path (SIMD-0759)
  if (output.publicKey.length !== ML_DSA_44_PUBLIC_KEY_BYTES) {
    return fail(
      `Invalid ML-DSA-44 publicKey length: ${output.publicKey.length} (expected ${ML_DSA_44_PUBLIC_KEY_BYTES})`,
      parsed,
    );
  }
  if (output.signature.length !== ML_DSA_44_SIGNATURE_BYTES) {
    return fail(
      `Invalid ML-DSA-44 signature length: ${output.signature.length} (expected ${ML_DSA_44_SIGNATURE_BYTES})`,
      parsed,
    );
  }

  if (isOnEd25519Curve(addressBytes)) {
    return fail(
      "ML-DSA-44 account address must be off-curve (SIMD-0759 PDA invariant)",
      parsed,
    );
  }
  checks.offCurveInvariant = true;

  const addrCheck = verifyTypedSignerAddress(
    addressBytes,
    SIGNATURE_SCHEME_ML_DSA_44,
    output.publicKey,
    output.bump,
  );
  if (!addrCheck.valid) {
    return fail(
      addrCheck.reason ?? "ML-DSA-44 PDA derivation mismatch",
      parsed,
    );
  }
  checks.addressMatchesPda = true;

  // FIPS 204 ML-DSA-44 pure mode with context = 32-byte signer address
  const context = options?.contextOverride ?? addressBytes;
  let sigOk = false;
  try {
    sigOk = mlDsa44Verify(
      output.publicKey,
      output.signedMessage,
      output.signature,
      context,
    );
  } catch {
    sigOk = false;
  }
  if (!sigOk) {
    return fail("FIPS 204 ML-DSA-44 signature verification failed", parsed);
  }
  checks.signatureValid = true;

  return {
    valid: true,
    schemeId: SIGNATURE_SCHEME_ML_DSA_44,
    signatureType: "ml-dsa-44",
    address: output.account.address,
    parsed,
    checks,
  };
}
