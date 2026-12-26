import { dependencies } from "../../lib/graph";
import { syncFeed } from "../../lib/sync";
export const dynamic = "force-static";
export function GET() {
  return Response.json({
    schemaVersion: 1,
    ...syncFeed,
    dependencies,
    payment: "/payment.json",
  });
}
