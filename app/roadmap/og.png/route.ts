import { reportPages } from "../../../lib/sections";
import { checked } from "../../../lib/roadmap";
import { shareCard } from "../../../lib/share";

export const dynamic = "force-static";
export function GET() {
  return shareCard(reportPages["/roadmap/"].title, "Checked " + checked, [
    ["Feb 2027", "ML-DSA-44 signatures"],
    ["Feb 2027", "Post-quantum finality"],
    ["End of 2027", "Quantumglow"],
  ]);
}
