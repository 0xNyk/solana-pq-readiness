import { shareCard, auditLabel } from "../../lib/share";
import { audit } from "../../lib/reports";
export const dynamic = "force-static";
export function GET() {
  return shareCard("Solana post-quantum readiness", auditLabel, [
    [String(audit.repos.length), "Repositories"],
    [
      audit.avg_score + "/100",
      `Average of ${audit.repos.length - audit.grade_counts.SOURCE}`,
    ],
    [String(audit.runtime_counts.PASSED), "V2 tests passed"],
  ]);
}
