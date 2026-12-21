import {
  TOKEN_2022_PROGRAM_ID,
  getAssociatedTokenAddressPQ,
} from "../../lib/sdk/ata";
import {
  MAX_TX_V2_SIZE,
  SIGNATURE_SCHEME_ED25519,
  SIGNATURE_SCHEME_ML_DSA_44,
  SYSTEM_PROGRAM_ID_BYTES,
  SolanaSignIn,
  StandardConnect,
  ReferencePqWallet,
  bytesToHex,
  deserializeTransactionV2,
  inspectTransactionV2Bytes,
  isOnEd25519Curve,
  verifyTransactionV2Signatures,
} from "../../lib/sdk/wallet";
import { verifySignInPQ } from "../../lib/sdk/verify";
import {
  Ed25519Signer,
  MlDsa44Signer,
  buildV2Transaction,
  signV2Transaction,
} from "../../lib/sdk/v2";

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export async function generate() {
  const t0 = performance.now();
  const wallet = ReferencePqWallet.create({ name: "Vardek Browser PQ Wallet" });
  const { accounts } = await wallet.features[StandardConnect].connect();
  const elapsed = performance.now() - t0;

  const pqAccount =
    accounts.find((a) => a.schemeId === SIGNATURE_SCHEME_ML_DSA_44) ?? null;
  const edAccount =
    accounts.find((a) => a.schemeId === SIGNATURE_SCHEME_ED25519) ?? null;
  if (!pqAccount || !edAccount) throw Error("Wallet accounts unavailable");

  const offCurve = !isOnEd25519Curve(
    wallet.getKeypairRecord(pqAccount.address)!.addressBytes,
  );
  const splAta = getAssociatedTokenAddressPQ(USDC_MINT, pqAccount.address, {
    pqSigner: {
      schemeId: SIGNATURE_SCHEME_ML_DSA_44,
      publicKey: pqAccount.publicKey,
      bump: pqAccount.bump,
    },
  });
  const t22Ata = getAssociatedTokenAddressPQ(USDC_MINT, pqAccount.address, {
    tokenProgramId: TOKEN_2022_PROGRAM_ID,
  });

  return { wallet, pqAccount, edAccount, elapsed, offCurve, splAta, t22Ata };
}
type Session = Awaited<ReturnType<typeof generate>>;
export function testLegacy({ pqAccount }: Session) {
  getAssociatedTokenAddressPQ(USDC_MINT, pqAccount.address, {
    allowOwnerOffCurve: false,
  });
}
export async function signIn({ wallet, pqAccount }: Session) {
  const input = {
    domain: location.host,
    uri: location.origin,
    statement: "Authenticate Post-Quantum ML-DSA-44 Solana Wallet",
    version: "1",
    chainId: "edgenet",
    nonce: crypto.randomUUID().replaceAll("-", ""),
    issuedAt: new Date().toISOString(),
    address: pqAccount.address,
  };
  const start = performance.now();
  const [output] = await wallet.features[SolanaSignIn].signIn(input);
  const signed = performance.now();
  const result = verifySignInPQ(input, output);
  const verified = performance.now();
  const message = new TextDecoder().decode(output.signedMessage);
  const meta = `scheme=0x01 (ml-dsa-44) | sig=${output.signature.length} B | pk=${output.publicKey.length} B | bump=${output.bump} | sign=${(signed - start).toFixed(2)} ms | verify=${(verified - signed).toFixed(2)} ms`;
  // Keep the altered statement consistent with the parsed message so
  // verification reaches the signature check with the original signature.
  const statement = input.statement.replace("Authenticate", "Changed");
  const altered = new TextEncoder().encode(
    message.replace(input.statement, statement),
  );
  return {
    result,
    message,
    meta,
    testTamper: () =>
      verifySignInPQ(
        { ...input, statement },
        { ...output, signedMessage: altered },
      ),
  };
}
export async function inspect(
  { wallet, pqAccount, edAccount }: Session,
  includeEd: boolean,
) {
  const pqRecord = wallet.getKeypairRecord(pqAccount.address)!;
  const edRecord = wallet.getKeypairRecord(edAccount.address)!;

  const pqSigner = new MlDsa44Signer(pqRecord);
  const edSigner = new Ed25519Signer(edRecord);
  const recipient = new Uint8Array(32).fill(0x55);
  const blockhash = new Uint8Array(32);
  crypto.getRandomValues(blockhash);

  const keys = [
    { pubkey: pqSigner.address, isSigner: true, isWritable: true },
    { pubkey: recipient, isSigner: false, isWritable: true },
  ];
  if (includeEd) {
    keys.push({ pubkey: edSigner.address, isSigner: true, isWritable: false });
  }

  const built = buildV2Transaction({
    feePayer: pqSigner.address,
    lifetimeSpecifier: blockhash,
    config: { priorityFee: 5000n, computeUnitLimit: 200_000 },
    instructions: [
      {
        programId: SYSTEM_PROGRAM_ID_BYTES,
        keys,
        data: new Uint8Array([2, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0]),
      },
    ],
  });

  const t0 = performance.now();
  const signed = await signV2Transaction(
    built.message,
    includeEd ? [pqSigner, edSigner] : [pqSigner],
  );
  const signMs = performance.now() - t0;

  const t1 = performance.now();
  const parsed = deserializeTransactionV2(signed.wireBytes);
  const verified = verifyTransactionV2Signatures(parsed);
  const verifyMs = performance.now() - t1;

  const breakdown = inspectTransactionV2Bytes(signed.wireBytes);

  const pqBytes = breakdown.signatureSlots
    .filter((s) => s.scheme === SIGNATURE_SCHEME_ML_DSA_44)
    .reduce((a, b) => a + b.bytes, 0);
  const edBytes = breakdown.signatureSlots
    .filter((s) => s.scheme === SIGNATURE_SCHEME_ED25519)
    .reduce((a, b) => a + b.bytes, 0);

  const {
    sections,
    signatureSlots,
    messageBytes,
    remainingUnder8KB: free,
  } = breakdown;
  const segments = [
    ["msg", messageBytes, "Message"],
    ["pq", pqBytes, "ML-DSA-44"],
    ["ed", edBytes, "Ed25519"],
    ["free", free, "Free"],
  ] as const;
  const rows = [
    [
      "V2 prefix, header, config mask, blockhash and counts",
      42,
      "1 + 3 + 4 + 32 + 2 bytes",
    ],
    [
      "Account keys",
      sections.accountKeysBytes,
      parsed.message.accountKeys.length + " static addresses",
    ],
    [
      "Config values",
      sections.configValuesBytes,
      "Priority fee and compute unit limit",
    ],
    [
      "Instructions",
      sections.instructionHeadersBytes + sections.instructionBodiesBytes,
      parsed.message.instructions.length + " instruction(s)",
    ],
    ...signatureSlots.map((s) => [
      `Typed signature #${s.index} (${s.schemeName})`,
      s.bytes,
      `offset ${s.offset}, bump=${s.bump}, pk=${s.inlinePublicKeyBytes} B, sig=${s.signatureBytes} B`,
    ]),
    [
      "Total TxV2 wire payload",
      breakdown.totalBytes,
      free + " B under the " + MAX_TX_V2_SIZE + " B cap",
    ],
  ];
  return {
    rows,
    segments,
    txid: breakdown.txidHex,
    preview:
      bytesToHex(signed.wireBytes.subarray(0, 96)) +
      " … (" +
      signed.wireBytes.length +
      " bytes total)",
    valid: verified.valid,
    status: verified.valid
      ? `VERIFIED TxV2: ${signatureSlots.length} typed signature(s) valid | sign=${signMs.toFixed(2)} ms | verify=${verifyMs.toFixed(2)} ms`
      : "VERIFICATION FAILED",
  };
}
