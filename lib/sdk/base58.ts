const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_MAP = new Map<string, number>();
for (let i = 0; i < BASE58_ALPHABET.length; i++) {
  BASE58_MAP.set(BASE58_ALPHABET[i]!, i);
}

/**
 * Encodes arbitrary bytes to Base58 (Bitcoin/Solana alphabet).
 */
export function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  let leadingZeros = 0;
  while (leadingZeros < bytes.length && bytes[leadingZeros] === 0) {
    leadingZeros++;
  }
  if (leadingZeros === bytes.length) {
    return "1".repeat(leadingZeros);
  }

  const digits: number[] = [0];
  for (let i = leadingZeros; i < bytes.length; i++) {
    let carry = bytes[i]!;
    for (let j = 0; j < digits.length; j++) {
      const val = digits[j]! * 256 + carry;
      digits[j] = val % 58;
      carry = Math.floor(val / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }

  let out = "1".repeat(leadingZeros);
  for (let i = digits.length - 1; i >= 0; i--) {
    out += BASE58_ALPHABET[digits[i]!];
  }
  return out;
}

/**
 * Decodes a Base58 string to bytes. Throws on invalid characters.
 */
export function decodeBase58(input: string): Uint8Array {
  if (input.length === 0) return new Uint8Array(0);
  let leadingOnes = 0;
  while (leadingOnes < input.length && input[leadingOnes] === "1") {
    leadingOnes++;
  }
  if (leadingOnes === input.length) {
    return new Uint8Array(leadingOnes);
  }

  const bytes: number[] = [0];
  for (let i = leadingOnes; i < input.length; i++) {
    const ch = input[i]!;
    const val = BASE58_MAP.get(ch);
    if (val === undefined) {
      throw new Error(`Invalid Base58 character "${ch}" at index ${i}`);
    }
    let carry = val;
    for (let j = 0; j < bytes.length; j++) {
      const cur = bytes[j]! * 58 + carry;
      bytes[j] = cur & 0xff;
      carry = cur >> 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }

  // Strip trailing zero if input had non-zero characters
  while (
    bytes.length > 0 &&
    bytes[bytes.length - 1] === 0 &&
    leadingOnes < input.length
  ) {
    bytes.pop();
  }

  const result = new Uint8Array(leadingOnes + bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    result[leadingOnes + i] = bytes[bytes.length - 1 - i]!;
  }
  return result;
}
