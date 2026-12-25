import { ml_dsa44 } from "@noble/post-quantum/ml-dsa.js";

/**
 * Strongly-typed FIPS 204 ML-DSA-44 wrapper over @noble/post-quantum/ml-dsa.js.
 */
export function mlDsa44Keygen(seed?: Uint8Array): {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
} {
  return ml_dsa44.keygen(seed);
}

export function mlDsa44Sign(
  secretKey: Uint8Array,
  message: Uint8Array,
  context?: Uint8Array,
  random?: Uint8Array | false,
): Uint8Array {
  return ml_dsa44.sign(message, secretKey, {
    context,
    extraEntropy: random,
  });
}

export function mlDsa44Verify(
  publicKey: Uint8Array,
  message: Uint8Array,
  signature: Uint8Array,
  context?: Uint8Array,
): boolean {
  return ml_dsa44.verify(signature, message, publicKey, { context });
}
