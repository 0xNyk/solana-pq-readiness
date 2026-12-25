import { expect, test } from "@playwright/test";
import { ed25519 } from "@noble/curves/ed25519";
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
} from "../lib/sdk/wallet";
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
    });
  }

  // A wallet signature issued for one request must not verify against another.
  const changes: [string, Partial<SolanaSignInPQInput>][] = [
    ["version", { version: "2" }],
    ["issuedAt", { issuedAt: "2026-01-01T00:00:01.000Z" }],
    ["expirationTime", { expirationTime: "2026-01-01T00:05:00.000Z" }],
    ["notBefore", { notBefore: "2025-12-31T23:58:00.000Z" }],
    ["requestId", { requestId: "request-2" }],
    ["resources", { resources: ["https://solpq.xyz/a"] }],
    ["resource order", { resources: [...fields.resources].reverse() }],
    ["statement", { statement: undefined }],
    ["resources omitted", { resources: undefined }],
    ["requestId omitted", { requestId: undefined }],
  ];
  for (const [name, change] of changes) {
    test(`rejects a signed message whose ${name} differs from the request`, async () => {
      const { wallet, pq } = await connect();
      const signed = { ...fields, address: pq.address };
      const [output] = await wallet.features[SolanaSignIn].signIn(signed);
      const expected = { ...signed, ...change };
      const result = verifySignInPQ(expected, output, { nowMs: signedAt });
      expect(result.valid).toBe(false);
      expect(result.checks.messageMatchesInput).toBe(false);
      expect(result.checks.signatureValid).toBe(false);
    });
  }

  test("leaves domain and address to the wallet when the request omits them", async () => {
    const { wallet, pq } = await connect();
    const [output] = await wallet.features[SolanaSignIn].signIn({
      ...fields,
      address: pq.address,
    });
    const { domain, ...rest } = fields;
    expect(domain).toBe("solpq.xyz");
    const result = verifySignInPQ(rest, output, { nowMs: signedAt });
    expect(result.valid).toBe(true);
    expect(result.parsed?.address).toBe(pq.address);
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
    expect(result.checks.messageMatchesInput).toBe(false);
  });

  test("checks the expiration and not-before times against the given clock", async () => {
    const { wallet, pq } = await connect();
    const input = { ...fields, address: pq.address };
    const [output] = await wallet.features[SolanaSignIn].signIn(input);
    const at = (iso: string) =>
      verifySignInPQ(input, output, { nowMs: Date.parse(iso) });
    expect(at("2026-01-01T00:10:00.000Z").valid).toBe(true);
    expect(at("2026-01-01T00:10:00.001Z").reason).toContain("expired");
    expect(at("2025-12-31T23:59:00.000Z").valid).toBe(true);
    expect(at("2025-12-31T23:58:59.999Z").reason).toContain("not valid before");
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
