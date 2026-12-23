import { shareCard, auditLabel } from "../../../lib/share";
import { reportPages } from "../../../lib/sections";
export const dynamic = "force-static";
export function GET() {
  return shareCard(reportPages["/developers/"].title, auditLabel, [
    ["Report", "Pinned evidence"],
    ["Check", "Local changes"],
    ["CI", "Regressions"],
  ]);
}
