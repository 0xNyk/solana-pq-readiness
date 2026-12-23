import { reportPages } from "../../../lib/sections";
import { auditLabel, shareCard } from "../../../lib/share";

export const dynamic = "force-static";
export function GET() {
  return shareCard(reportPages["/ecosystem/"].title, auditLabel, [
    ["Wallets", "Signing and custody"],
    ["Programs", "Mainnet exposure"],
    ["Tools", "Open source"],
  ]);
}
