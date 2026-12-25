import { expect, test } from "@playwright/test";
import { ed25519 } from "@noble/curves/ed25519.js";
import {
  SIGNATURE_SCHEME_ED25519,
  SIGNATURE_SCHEME_ML_DSA_44,
  SYSTEM_PROGRAM_ID_BYTES,
  SolanaSignIn,
  SolanaSignTypedMessage,
  SolanaSignTypedTransaction,
  StandardConnect,
  ReferencePqWallet,
  mlDsa44Verify,
  type SolanaSignInPQInput,
  type SolanaSignInPQOutput,
} from "../lib/sdk/wallet";
import {
  createSignInMessagePQ,
  parseSignInMessagePQ,
} from "../lib/sdk/message";
import { verifySignInPQ } from "../lib/sdk/verify";
import { buildV2Transaction } from "../lib/sdk/v2";
import { serializeMessageV2 } from "../lib/sdk/txv2";

// Fixed seeds keep the keys and signatures the same on every run.
async function connect() {
  const wallet = ReferencePqWallet.create({
    mlDsa44Seed: new Uint8Array(32).fill(7),
    ed25519Seed: new Uint8Array(32).fill(9),
  });
  const { accounts } = await wallet.features[StandardConnect].connect();
  const pq = accounts.find((a) => a.schemeId === SIGNATURE_SCHEME_ML_DSA_44)!;
  const ed = accounts.find((a) => a.schemeId === SIGNATURE_SCHEME_ED25519)!;
  return { wallet, pq, ed };
}

const signedAt = Date.parse("2026-01-01T00:00:00.000Z");
const fields = {
  domain: "solpq.xyz",
  uri: "https://solpq.xyz/login",
  statement: "Sign in to SolPQ",
  version: "1",
  chainId: "solana:edgenet",
  nonce: "abc123def456",
  issuedAt: "2026-01-01T00:00:00.000Z",
  expirationTime: "2026-01-01T00:10:00.000Z",
  notBefore: "2025-12-31T23:59:00.000Z",
  requestId: "request-1",
  resources: ["https://solpq.xyz/a", "https://solpq.xyz/b"],
} satisfies SolanaSignInPQInput;

test.describe("SIWS-PQ verification", () => {
  for (const scheme of ["ml-dsa-44", "ed25519"] as const) {
    test(`accepts a ${scheme} sign-in that matches every requested field`, async () => {
      const { wallet, pq, ed } = await connect();
      const input = {
        ...fields,
        address: (scheme === "ed25519" ? ed : pq).address,
      };
      const [output] = await wallet.features[SolanaSignIn].signIn(input);
      const result = verifySignInPQ(input, output, { nowMs: signedAt });
      expect(result.reason).toBeUndefined();
      expect(result.valid).toBe(true);
      expect(result.signatureType).toBe(scheme);
      expect(result.checks).toEqual({
        schemeConsistent: true,
        addressMatchesPda: true,
        offCurveInvariant: true,
        messageMatchesInput: true,
        timeWindowValid: true,
        signatureValid: true,
      });
    });
  }

  // Any field requested by the dApp must match the signed message exactly.
  const changes: [string, Partial<SolanaSignInPQInput>, string][] = [
    ["version", { version: "2" }, "Version mismatch"],
    [
      "issuedAt",
      { issuedAt: "2026-01-01T00:00:01.000Z" },
      "Issued At mismatch",
    ],
    [
      "expirationTime",
      { expirationTime: "2026-01-01T00:05:00.000Z" },
      "Expiration Time mismatch",
    ],
    [
      "notBefore",
      { notBefore: "2025-12-31T23:58:00.000Z" },
      "Not Before mismatch",
    ],
    ["requestId", { requestId: "request-2" }, "Request ID mismatch"],
    ["resources", { resources: ["https://solpq.xyz/a"] }, "Resources mismatch"],
    [
      "resource order",
      { resources: [...fields.resources].reverse() },
      "Resources mismatch",
    ],
    ["explicit empty statement", { statement: "" }, "Statement mismatch"],
    ["explicit empty resources", { resources: [] }, "Resources mismatch"],
  ];
  for (const [name, change, expectedReason] of changes) {
    test(`rejects a signed message whose ${name} differs from the request`, async () => {
      const { wallet, pq } = await connect();
      const signed = { ...fields, address: pq.address };
      const [output] = await wallet.features[SolanaSignIn].signIn(signed);
      const expected = { ...signed, ...change };
      const result = verifySignInPQ(expected, output, { nowMs: signedAt });
      expect(result.valid).toBe(false);
      expect(result.reason).toContain(expectedReason);
      expect(result.checks.schemeConsistent).toBe(true);
      expect(result.checks.messageMatchesInput).toBe(false);
      expect(result.checks.signatureValid).toBe(false);
    });
  }

  test("accepts wallet-populated domain, address, version, and issuedAt when omitted from input", async () => {
    const { wallet, pq } = await connect();
    const [output] = await wallet.features[SolanaSignIn].signIn({
      ...fields,
      address: pq.address,
    });
    const { domain, version, issuedAt, ...rest } = fields;
    expect(domain).toBe("solpq.xyz");
    expect(version).toBe("1");
    expect(issuedAt).toBe("2026-01-01T00:00:00.000Z");
    const result = verifySignInPQ(rest, output, { nowMs: signedAt });
    expect(result.reason).toBeUndefined();
    expect(result.valid).toBe(true);
    expect(result.parsed?.address).toBe(pq.address);
    expect(result.parsed?.version).toBe("1");
    expect(result.parsed?.issuedAt).toBe("2026-01-01T00:00:00.000Z");
  });

  test("signs in with default domain and account when signIn omits domain and address", async () => {
    const { wallet, pq } = await connect();
    const input: SolanaSignInPQInput = { nonce: fields.nonce };
    const [output] = await wallet.features[SolanaSignIn].signIn(input);
    expect(output.account.address).toBe(pq.address);
    const result = verifySignInPQ(input, output, { nowMs: signedAt });
    expect(result.reason).toBeUndefined();
    expect(result.valid).toBe(true);
    expect(result.parsed?.domain).toBe("solpq.xyz");
    expect(result.parsed?.address).toBe(pq.address);
    expect(result.parsed?.nonce).toBe(fields.nonce);
  });

  test("rejects a signed message that does not reserialize to the same bytes", async () => {
    const { wallet, pq } = await connect();
    // Sign a non-canonical SIWS text with the same context the wallet uses for
    // sign-in. The parser keeps the last Nonce, so the first one would be shown.
    const text = [
      `${fields.domain} wants you to sign in with your Solana account:`,
      pq.address,
      "",
      `Nonce: other-nonce`,
      `Nonce: ${fields.nonce}`,
    ].join("\n");
    const message = new TextEncoder().encode(text);
    const [typed] = await wallet.features[
      SolanaSignTypedMessage
    ].signTypedMessage({ message, account: pq });
    const result = verifySignInPQ(
      { domain: fields.domain, address: pq.address, nonce: fields.nonce },
      { ...typed, account: pq },
      { nowMs: signedAt },
    );
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("canonical form");
    expect(result.checks.schemeConsistent).toBe(true);
    expect(result.checks.messageMatchesInput).toBe(false);
    expect(result.checks.signatureValid).toBe(false);
  });

  test("rejects a whitespace-only domain without throwing", async () => {
    const { wallet, pq } = await connect();
    const [output] = await wallet.features[SolanaSignIn].signIn({
      ...fields,
      address: pq.address,
    });
    const text = `   wants you to sign in with your Solana account:\n${pq.address}`;
    const result = verifySignInPQ(
      {},
      { ...output, signedMessage: new TextEncoder().encode(text) },
      { nowMs: signedAt },
    );
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("Failed to parse signed SIWS message");
    expect(result.reason).toContain("domain");
    expect(result.checks.schemeConsistent).toBe(true);
    expect(result.checks.messageMatchesInput).toBe(false);
    expect(result.checks.signatureValid).toBe(false);
  });

  test("rejects CR/LF injection in SIWS fields and multi-line or spoofed statements", async () => {
    const { wallet, pq } = await connect();
    const base = { domain: fields.domain, address: pq.address };

    expect(() =>
      createSignInMessagePQ({ ...base, statement: "Line 1\nNonce: spoofed" }),
    ).toThrow(/CR or LF/);
    expect(() =>
      createSignInMessagePQ({ ...base, statement: "Line 1\rLine 2" }),
    ).toThrow(/CR or LF/);
    expect(() =>
      createSignInMessagePQ({ ...base, statement: "Nonce: spoofed" }),
    ).toThrow(/reserved field prefix/);
    expect(() =>
      createSignInMessagePQ({ ...base, nonce: "abc\nRequest ID: injected" }),
    ).toThrow(/CR or LF/);
    expect(() =>
      createSignInMessagePQ({ ...base, resources: ["https://a\n- https://b"] }),
    ).toThrow(/CR or LF/);

    const multilineText = [
      `${fields.domain} wants you to sign in with your Solana account:`,
      pq.address,
      "",
      "Line 1",
      "Line 2",
      "",
      `Nonce: ${fields.nonce}`,
    ].join("\n");
    expect(() => parseSignInMessagePQ(multilineText)).toThrow(/single line/);

    const [typed] = await wallet.features[
      SolanaSignTypedMessage
    ].signTypedMessage({
      message: new TextEncoder().encode(multilineText),
      account: pq,
    });
    const result = verifySignInPQ(
      { domain: fields.domain, address: pq.address, nonce: fields.nonce },
      { ...typed, account: pq },
      { nowMs: signedAt },
    );
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("single line");
    expect(result.checks.messageMatchesInput).toBe(false);
  });

  test("rejects a signed message that strips a requested expirationTime", async () => {
    const { wallet, pq } = await connect();
    const { expirationTime, ...unsignedFields } = fields;
    const [output] = await wallet.features[SolanaSignIn].signIn({
      ...unsignedFields,
      address: pq.address,
    });
    const result = verifySignInPQ({ ...fields, address: pq.address }, output, {
      nowMs: Date.parse(expirationTime) + 60_000,
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("Expiration Time mismatch");
    expect(result.checks.schemeConsistent).toBe(true);
    expect(result.checks.messageMatchesInput).toBe(false);
    expect(result.checks.signatureValid).toBe(false);
  });

  test("checks the expiration and not-before times against the given clock", async () => {
    const { wallet, pq } = await connect();
    const input = { ...fields, address: pq.address };
    const [output] = await wallet.features[SolanaSignIn].signIn(input);
    const at = (iso: string) =>
      verifySignInPQ(input, output, { nowMs: Date.parse(iso) });
    expect(at("2026-01-01T00:10:00.000Z").valid).toBe(true);
    const expired = at("2026-01-01T00:10:00.001Z");
    expect(expired.valid).toBe(false);
    expect(expired.reason).toContain("expired");
    expect(expired.checks.messageMatchesInput).toBe(true);
    expect(expired.checks.timeWindowValid).toBe(false);
    expect(expired.checks.signatureValid).toBe(false);

    expect(at("2025-12-31T23:59:00.000Z").valid).toBe(true);
    const early = at("2025-12-31T23:58:59.999Z");
    expect(early.valid).toBe(false);
    expect(early.reason).toContain("not valid before");
    expect(early.checks.messageMatchesInput).toBe(true);
    expect(early.checks.timeWindowValid).toBe(false);
    expect(early.checks.signatureValid).toBe(false);
  });

  test("fails closed when nowMs is NaN or non-finite", async () => {
    const { wallet, pq } = await connect();
    const input = { ...fields, address: pq.address };
    const [output] = await wallet.features[SolanaSignIn].signIn(input);
    for (const nowMs of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = verifySignInPQ(input, output, { nowMs });
      expect(result.valid).toBe(false);
      expect(result.reason).toContain("Invalid verification timestamp");
      expect(result.checks.messageMatchesInput).toBe(true);
      expect(result.checks.timeWindowValid).toBe(false);
      expect(result.checks.signatureValid).toBe(false);
    }
  });

  test("rejects non-RFC-3339 or invalid expirationTime and notBefore timestamps", async () => {
    const { wallet, pq } = await connect();
    const invalidTimestamps = [
      "2026-01-01T00:10:00", // missing timezone offset
      "not-a-date",
      "2026-02-30T00:00:00Z", // calendar rollover
    ];
    for (const bad of invalidTimestamps) {
      const expInput = {
        ...fields,
        address: pq.address,
        expirationTime: bad,
      };
      const [expOut] = await wallet.features[SolanaSignIn].signIn(expInput);
      const expRes = verifySignInPQ(expInput, expOut, { nowMs: signedAt });
      expect(expRes.valid).toBe(false);
      expect(expRes.reason).toContain("Invalid expirationTime");
      expect(expRes.checks.timeWindowValid).toBe(false);

      const nbfInput = {
        ...fields,
        address: pq.address,
        notBefore: bad,
      };
      const [nbfOut] = await wallet.features[SolanaSignIn].signIn(nbfInput);
      const nbfRes = verifySignInPQ(nbfInput, nbfOut, { nowMs: signedAt });
      expect(nbfRes.valid).toBe(false);
      expect(nbfRes.reason).toContain("Invalid notBefore");
      expect(nbfRes.checks.timeWindowValid).toBe(false);
    }
  });

  test("rejects missing or inconsistent output.account metadata", async () => {
    const { wallet, pq } = await connect();
    const input = { ...fields, address: pq.address };
    const [output] = await wallet.features[SolanaSignIn].signIn(input);

    const missingAccount = verifySignInPQ(
      input,
      {
        ...output,
        account: undefined as unknown as SolanaSignInPQOutput["account"],
      },
      { nowMs: signedAt },
    );
    expect(missingAccount.valid).toBe(false);
    expect(missingAccount.reason).toContain("Missing SIWS output account");
    expect(missingAccount.checks.schemeConsistent).toBe(false);

    const flippedPk = new Uint8Array(output.account.publicKey);
    flippedPk[0] ^= 0xff;
    const mismatches: Partial<SolanaSignInPQOutput["account"]>[] = [
      { publicKey: flippedPk },
      { schemeId: SIGNATURE_SCHEME_ED25519 },
      { signatureType: "ed25519" },
      { bump: (output.bump + 1) & 0xff },
    ];
    for (const patch of mismatches) {
      const res = verifySignInPQ(
        input,
        { ...output, account: { ...output.account, ...patch } },
        { nowMs: signedAt },
      );
      expect(res.valid).toBe(false);
      expect(res.reason).toContain("account metadata");
      expect(res.checks.schemeConsistent).toBe(false);
    }
  });

  test("rejects Ed25519 sign-in with non-zero bump or non-empty contextOverride", async () => {
    const { wallet, ed } = await connect();
    const input = { ...fields, address: ed.address };
    const [output] = await wallet.features[SolanaSignIn].signIn(input);

    const badBump = verifySignInPQ(
      input,
      { ...output, bump: 1, account: { ...output.account, bump: 1 } },
      { nowMs: signedAt },
    );
    expect(badBump.valid).toBe(false);
    expect(badBump.reason).toContain("Invalid Ed25519 bump");
    expect(badBump.checks.schemeConsistent).toBe(false);

    const badContext = verifySignInPQ(input, output, {
      nowMs: signedAt,
      contextOverride: new Uint8Array([1, 2, 3]),
    });
    expect(badContext.valid).toBe(false);
    expect(badContext.reason).toContain("contextOverride");
    expect(badContext.checks.signatureValid).toBe(false);

    const emptyContext = verifySignInPQ(input, output, {
      nowMs: signedAt,
      contextOverride: new Uint8Array(0),
    });
    expect(emptyContext.valid).toBe(true);
  });
});

test.describe("reference wallet", () => {
  test("advertises only the transaction versions it signs", async () => {
    const { wallet, pq } = await connect();
    const feature = wallet.features[SolanaSignTypedTransaction];
    expect(feature.supportedTransactionVersions).toEqual([2]);

    const { message } = buildV2Transaction({
      feePayer: pq.address,
      lifetimeSpecifier: new Uint8Array(32),
      instructions: [
        {
          programId: SYSTEM_PROGRAM_ID_BYTES,
          keys: [],
          data: new Uint8Array(4),
        },
      ],
    });
    const v2 = serializeMessageV2(message);
    const [signed] = await feature.signTypedTransaction({
      transaction: v2,
      account: pq,
    });
    expect(signed.signature.signatureType).toBe("ml-dsa-44");

    // Legacy, v0, and v1 messages start with something other than the 0x82 prefix.
    for (const first of [0x01, 0x80, 0x81]) {
      const other = v2.slice();
      other[0] = first;
      await expect(
        feature.signTypedTransaction({ transaction: other, account: pq }),
      ).rejects.toThrow("0x82 prefix");
    }
  });

  test("returns the signing context each scheme actually used", async () => {
    const { wallet, pq, ed } = await connect();
    const sign = wallet.features[SolanaSignTypedMessage].signTypedMessage;
    const message = new TextEncoder().encode("typed message");
    const context = new Uint8Array(8).fill(3);
    const pqRecord = wallet.getKeypairRecord(pq.address)!;

    const [pqDefault] = await sign({ message, account: pq });
    expect(pqDefault.context).toEqual(pqRecord.addressBytes);
    expect(
      mlDsa44Verify(
        pq.publicKey,
        message,
        pqDefault.signature,
        pqDefault.context,
      ),
    ).toBe(true);

    const [pqExplicit] = await sign({ message, account: pq, context });
    expect(pqExplicit.context).toEqual(context);
    expect(
      mlDsa44Verify(pq.publicKey, message, pqExplicit.signature, context),
    ).toBe(true);

    const [pqEmpty] = await sign({
      message,
      account: pq,
      context: new Uint8Array(0),
    });
    expect(pqEmpty.context).toEqual(new Uint8Array(0));
    expect(
      mlDsa44Verify(
        pq.publicKey,
        message,
        pqEmpty.signature,
        new Uint8Array(0),
      ),
    ).toBe(true);
    expect(
      mlDsa44Verify(
        pq.publicKey,
        message,
        pqEmpty.signature,
        pqRecord.addressBytes,
      ),
    ).toBe(false);

    // Ed25519 signing has no context, so an output must not claim one.
    const [edDefault] = await sign({ message, account: ed });
    expect(edDefault.context).toEqual(new Uint8Array(0));
    expect(ed25519.verify(edDefault.signature, message, ed.publicKey)).toBe(
      true,
    );

    const [edEmptyCtx] = await sign({
      message,
      account: ed,
      context: new Uint8Array(0),
    });
    expect(edEmptyCtx.context).toEqual(new Uint8Array(0));

    await expect(sign({ message, account: ed, context })).rejects.toThrow(
      "Ed25519",
    );
  });
});
