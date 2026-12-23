// Transaction readers in the SDK tests that apps do not build on.
export const validatorParsers: Record<string, string> = {
  Firedancer: "Validator",
  "Harmonic Firedancer": "Validator",
  FireBAM: "Validator",
  "agave-transaction-view": "Agave validator parser",
};
export const sourceBuilt = [
  "Firedancer",
  "Harmonic Firedancer",
  "FireBAM",
  "Ledger Solana app",
];
