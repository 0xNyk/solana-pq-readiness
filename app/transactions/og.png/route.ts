import { reportPages } from "../../../lib/sections";
import { auditLabel, shareCard } from "../../../lib/share";
import study from "../../../replay/blocks.json";
import { overall } from "../../reports/Replay";
import { released } from "../../reports/SdkTests";
const fmt = (n: number) => n.toLocaleString("en-US");
export const dynamic = "force-static";
export function GET() {
  return shareCard(reportPages["/transactions/"].title, auditLabel, [
    [fmt(overall.transactions), "Transactions modeled"],
    [fmt(study.blocks.length), "Random blocks"],
    [
      `${released.filter((s) => s.v2).length} of ${released.length}`,
      "SDKs handle V2",
    ],
  ]);
}
