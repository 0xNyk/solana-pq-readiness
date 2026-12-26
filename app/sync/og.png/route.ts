import { shareCard, auditLabel } from "../../../lib/share";
import { reportPages } from "../../../lib/sections";
import { dependencies } from "../../../lib/graph";
import { syncFeed } from "../../../lib/sync";
export const dynamic = "force-static";
export function GET() {
  return shareCard(reportPages["/sync/"].title, auditLabel, [
    ["Changes", String(syncFeed.changes.length)],
    ["Downstream", String(dependencies.length)],
    ["Payment", "Edgenet"],
  ]);
}
