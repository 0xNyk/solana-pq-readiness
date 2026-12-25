import type { SolanaSignInPQInput } from "./wallet";

export interface SignInMessagePQFields extends SolanaSignInPQInput {
  readonly domain: string;
  readonly address: string;
}

export interface CreatedSignInMessagePQ {
  readonly fields: SignInMessagePQFields;
  readonly text: string;
  readonly bytes: Uint8Array;
}

const HEADER_SUFFIX = " wants you to sign in with your Solana account:";

const FIELD_PREFIXES = [
  "URI: ",
  "Version: ",
  "Chain ID: ",
  "Nonce: ",
  "Issued At: ",
  "Expiration Time: ",
  "Not Before: ",
  "Request ID: ",
  "Resources:",
] as const;

function assertSingleLine(name: string, value: string): void {
  if (value.includes("\n") || value.includes("\r")) {
    throw new Error(`SIWS ${name} must not contain CR or LF`);
  }
}

/**
 * Constructs a canonical Sign-In With Solana (SIWS) message suitable for both
 * Ed25519 and SIMD-0759 ML-DSA-44 accounts.
 */
export function createSignInMessagePQ(
  fields: SignInMessagePQFields,
): CreatedSignInMessagePQ {
  if (
    !fields.domain ||
    fields.domain.trim().length === 0 ||
    fields.domain !== fields.domain.trim()
  ) {
    throw new Error("SIWS domain is required and must not be padded");
  }
  assertSingleLine("domain", fields.domain);
  if (
    !fields.address ||
    fields.address.trim().length === 0 ||
    fields.address !== fields.address.trim()
  ) {
    throw new Error("SIWS address is required and must not be padded");
  }
  assertSingleLine("address", fields.address);

  const lines: string[] = [`${fields.domain}${HEADER_SUFFIX}`, fields.address];

  if (fields.statement !== undefined && fields.statement.length > 0) {
    assertSingleLine("statement", fields.statement);
    if (FIELD_PREFIXES.some((p) => fields.statement!.startsWith(p))) {
      throw new Error(
        "SIWS statement must not start with a reserved field prefix",
      );
    }
    lines.push("", fields.statement);
  }

  const bodyFields: string[] = [];
  const pushField = (
    name: string,
    label: string,
    value: string | undefined,
  ) => {
    if (!value) return;
    assertSingleLine(name, value);
    bodyFields.push(`${label}: ${value}`);
  };
  pushField("uri", "URI", fields.uri);
  pushField("version", "Version", fields.version);
  pushField("chainId", "Chain ID", fields.chainId);
  pushField("nonce", "Nonce", fields.nonce);
  pushField("issuedAt", "Issued At", fields.issuedAt);
  pushField("expirationTime", "Expiration Time", fields.expirationTime);
  pushField("notBefore", "Not Before", fields.notBefore);
  pushField("requestId", "Request ID", fields.requestId);
  if (fields.resources && fields.resources.length > 0) {
    bodyFields.push("Resources:");
    for (const resource of fields.resources) {
      assertSingleLine("resource", resource);
      bodyFields.push(`- ${resource}`);
    }
  }

  if (bodyFields.length > 0) {
    lines.push("", ...bodyFields);
  }

  const text = lines.join("\n");
  const bytes = new TextEncoder().encode(text);
  return { fields, text, bytes };
}

/**
 * Parses a canonical SIWS message back into structured fields.
 */
export function parseSignInMessagePQ(
  input: string | Uint8Array,
): SignInMessagePQFields {
  const text =
    typeof input === "string" ? input : new TextDecoder().decode(input);
  if (text.includes("\r")) {
    throw new Error("Invalid SIWS message: CR characters are not allowed");
  }
  const lines = text.split("\n");
  if (lines.length < 2) {
    throw new Error("Invalid SIWS message: missing header or address line");
  }

  const headerLine = lines[0]!;
  if (!headerLine.endsWith(HEADER_SUFFIX)) {
    throw new Error("Invalid SIWS message header");
  }
  const domain = headerLine.slice(0, headerLine.length - HEADER_SUFFIX.length);
  const rawAddress = lines[1]!;
  if (!domain.trim() || domain !== domain.trim()) {
    throw new Error("Invalid SIWS message: empty or padded domain");
  }
  if (!rawAddress.trim() || rawAddress !== rawAddress.trim()) {
    throw new Error("Invalid SIWS message: empty or padded address");
  }
  const address = rawAddress;

  let statement: string | undefined;
  let uri: string | undefined;
  let version: string | undefined;
  let chainId: string | undefined;
  let nonce: string | undefined;
  let issuedAt: string | undefined;
  let expirationTime: string | undefined;
  let notBefore: string | undefined;
  let requestId: string | undefined;
  const resources: string[] = [];

  let idx = 2;
  if (idx < lines.length && lines[idx] === "") idx++;

  // Optional single-line statement before structured fields (EIP-4361 / SIWS ABNF)
  if (
    idx < lines.length &&
    lines[idx] !== "" &&
    !FIELD_PREFIXES.some((p) => lines[idx]!.startsWith(p))
  ) {
    statement = lines[idx]!;
    idx++;
    if (idx < lines.length) {
      if (lines[idx] !== "") {
        throw new Error(
          "Invalid SIWS message: statement must be a single line",
        );
      }
      idx++;
    }
  }

  let inResources = false;
  for (; idx < lines.length; idx++) {
    const line = lines[idx]!;
    if (inResources) {
      if (line.startsWith("- ")) {
        resources.push(line.slice(2));
        continue;
      }
      inResources = false;
    }
    if (line.startsWith("URI: ")) uri = line.slice(5);
    else if (line.startsWith("Version: ")) version = line.slice(9);
    else if (line.startsWith("Chain ID: ")) chainId = line.slice(10);
    else if (line.startsWith("Nonce: ")) nonce = line.slice(7);
    else if (line.startsWith("Issued At: ")) issuedAt = line.slice(11);
    else if (line.startsWith("Expiration Time: "))
      expirationTime = line.slice(17);
    else if (line.startsWith("Not Before: ")) notBefore = line.slice(12);
    else if (line.startsWith("Request ID: ")) requestId = line.slice(12);
    else if (line === "Resources:") inResources = true;
  }

  return {
    domain,
    address,
    statement,
    uri,
    version,
    chainId,
    nonce,
    issuedAt,
    expirationTime,
    notBefore,
    requestId,
    resources: resources.length > 0 ? resources : undefined,
  };
}
