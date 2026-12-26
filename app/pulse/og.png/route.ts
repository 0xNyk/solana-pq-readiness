import { shareCard, auditLabel } from "../../../lib/share";
import { pulse } from "../../../lib/pulse";
export const dynamic = "force-static";
export function GET() {
  return shareCard("SolPQ Pulse", auditLabel, [
    ["Updates", String(pulse.events.length)],
    [
      "Releases",
      String(pulse.events.filter((e) => e.category === "validators").length),
    ],
    ["Retests unchanged", String(pulse.unchanged)],
  ]);
}
