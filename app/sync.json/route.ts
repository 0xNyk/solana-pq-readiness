import { overview, releaseActivity } from "../../lib/infrastructure";
import { dependencies } from "../../lib/graph";
import { syncFeed } from "../../lib/sync";
export const dynamic = "force-static";
export function GET() {
  return Response.json({
    schemaVersion: 1,
    ...syncFeed,
    dependencies,
    infrastructure: {
      url: "/infrastructure.json",
      ...overview,
      releaseActivity,
    },
    interop: "/interop.json",
    payment: "/payment.json",
  });
}
