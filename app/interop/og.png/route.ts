import { shareCard, auditLabel } from "../../../lib/share";
import { reportPages } from "../../../lib/sections";
import { resolved } from "../../../lib/resolved";
import { matrix, replay } from "../../../lib/interop-report";
export const dynamic = "force-static";
export function GET() {
  return shareCard(reportPages["/interop/"].title, auditLabel, [
    ["Readers", String(replay.readers.length)],
    ["SDK builds", String(matrix.length)],
    ["Retest candidates", String(resolved.length)],
  ]);
}
