import { shareCard, auditLabel } from "../../lib/share";
import { audit } from "../../lib/reports";
export const dynamic = "force-static";
export function GET() {
  return shareCard("Solana post-quantum readiness", auditLabel, [
    [String(audit.repos.length), "Repositories"],
    [
      audit.avg_score + "/100",
      `Avg. over ${audit.repos.length - audit.grade_counts.SOURCE} readers`,
    ],
    [String(audit.runtime_counts.PASSED), "Repos passing V2"],
  ]);
}
