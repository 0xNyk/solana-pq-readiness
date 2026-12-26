import { reviewedRetests, readerProbe } from "../../lib/reviewed";
import { retestQueue } from "../../lib/retest-queue";
import { retestPlan } from "../../lib/retest";
import { downstream } from "../../lib/downstream";
import { matrix, replay } from "../../lib/interop-report";
import { resolved } from "../../lib/resolved";
import { deployment } from "../../data/validator-deployments.json";
import { source } from "../../lib/site";
export const dynamic = "force-static";
export function GET() {
  return Response.json({
    schemaVersion: 1,
    scenario: replay,
    receipt: "/payment.json",
    matrix,
    reviewedRetests,
    readerProbe,
    retestQueue,
    downstream,
    dependencies: resolved.map((row) => ({ ...row, retest: retestPlan(row) })),
    deployment,
    retests: source + "/actions/workflows/interop-retest.yml",
  });
}
