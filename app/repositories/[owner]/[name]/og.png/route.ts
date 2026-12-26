import { runtimeLabels, runtimeState } from "../../../../../lib/audit";
import { shareCard, auditLabel } from "../../../../../lib/share";
import { findReport, reportParams } from "../../../../../lib/reports";
export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return reportParams();
}
export async function GET(
  _: Request,
  context: RouteContext<"/repositories/[owner]/[name]/og.png">,
) {
  const repo = findReport(await context.params);
  return shareCard(repo.name, auditLabel, [
    [
      `${repo.score}/${repo.max_score ?? 100}`,
      repo.source_only
        ? "Source-only track"
        : repo.no_reader
          ? "Source checks only"
          : "Readiness score",
    ],
    [
      repo.source_only
        ? "Programs & tools (source-only)"
        : runtimeLabels[runtimeState(repo)],
      "Runtime evidence",
    ],
    [repo.short_sha, "Commit"],
  ]);
}
