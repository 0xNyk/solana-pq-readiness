import reader from "../data/allbridge-reader.json";
import type { Resolved } from "./resolved";
import { officialOrigin, source, guideLink, reportPath } from "./site";
import { blockerHref, releaseOf } from "./blockerLinks";
import { evidenceLabels } from "./evidence-labels";

export const wireSource =
  source + "/blob/6f93001b00cf3540e218a9d0ab0bcc897613c295/compat/wires.json";
export const resolutionHref = (repo: string) =>
  "/interop/?repo=" + encodeURIComponent(repo) + "#retest-plan";
export function retestPlan(row: Resolved) {
  const next = (
    {
      single: "Confirm the locked version reaches the transaction reader.",
      multiple: "Identify which locked version the transaction reader imports.",
      go_requirement:
        "Check the selected Go module version against the declared requirement.",
      unresolved:
        "Resolve the reader dependency in the application checkout first.",
      stale:
        "Refresh the dependency evidence for this revision before testing.",
    } as Record<string, string>
  )[row.status];
  const prompt = [
    "Review " +
      row.repo +
      " at " +
      row.commit +
      ". Record any difference from the local checkout.",
    "SolPQ tested " +
      releaseOf(row) +
      " on " +
      row.tested_at.slice(0, 10) +
      " and recorded " +
      row.passed +
      "/" +
      row.fixtures +
      " V2 passes. The application is untested. Dependency evidence: " +
      evidenceLabels[row.status] +
      ". " +
      next,
    ...(row.repo === reader.repo && row.commit === reader.commit
      ? [
          "The isolated Jupiter response reader has a separate replay at " +
            officialOrigin +
            "/interop/#allbridge-reader. Reproduce it and check the full caller path separately.",
        ]
      : []),
    "Use the saved public fixtures from " +
      wireSource +
      " in a local test of the actual application reader. Keep legacy, V0 and V1 controls separate from V2. For writers, also compare serialized bytes. Do not send transactions or use wallet keys.",
    "Report the resolved version, command, fixture sizes, first failing step and any untested cases. If a failure reproduces, propose a minimal fix and a regression test. Keep library and application results separate.",
    "Evidence: " + officialOrigin + resolutionHref(row.repo),
  ].join("\n\n");
  return {
    next,
    prompt,
    links: {
      evidence: resolutionHref(row.repo),
      report: reportPath(row.repo),
      agent: guideLink(row.repo, "agent-setup"),
      ci: guideLink(row.repo, "ci-check"),
      local: guideLink(row.repo, "local-check"),
      graph: blockerHref(row),
      fixtures: wireSource,
    },
  };
}
