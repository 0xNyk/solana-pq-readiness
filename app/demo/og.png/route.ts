import { shareCard } from "../../../lib/share";
export const dynamic = "force-static";
export function GET() {
  return shareCard(
    "Post-quantum Solana wallet workbench",
    "Browser demo · Local signing",
    [
      ["ML-DSA-44", "Key generation"],
      ["SIWS-PQ", "Sign-in verification"],
      ["TxV2", "Wire inspection"],
    ],
  );
}
