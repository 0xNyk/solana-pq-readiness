import { shareCard } from "../../../lib/share";
import snapshot from "../../../data/constellation.json";
const counted = snapshot.repos.filter((r) => !("no_client" in r)).length;
export const dynamic = "force-static";
export function GET() {
  return shareCard(
    "Constellation readiness",
    "Proposal v1.0 · " + snapshot.audit_date,
    [
      [String(snapshot.total_repos), "Repositories"],
      [snapshot.avg_score + "/100", `Average over ${counted}`],
      ["5", "Client checks"],
    ],
  );
}
