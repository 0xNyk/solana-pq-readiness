import { reportPages } from "../../../lib/sections";
import { auditLabel, shareCard } from "../../../lib/share";

export const dynamic = "force-static";
export function GET() {
  return shareCard(reportPages["/research/"].title, auditLabel, [
    ["Receipts", "Dated test records"],
    ["Fees", "Modeled costs"],
    ["Benchmarks", "Signature costs"],
  ]);
}
