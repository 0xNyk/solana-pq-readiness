import { registry, overview } from "../../lib/infrastructure";
import gates from "../../data/gates.json";
import validators from "../../data/validator-releases.json";
import protocol from "../../data/protocol-map.json";
import { syncFeed } from "../../lib/sync";
export const dynamic = "force-static";
export function GET() {
  return Response.json({
    schemaVersion: 1,
    indexedAt: syncFeed.generatedAt,
    overview,
    ...registry,
    validators,
    gates,
    protocol,
  });
}
