import { reviewedRetests, readerProbe } from "./reviewed";
import { createHash } from "node:crypto";
import { syncFeed } from "./sync";
import { registry, releaseActivity } from "./infrastructure";
import validators from "../data/validator-releases.json";
import protocol from "../data/protocol-map.json";
import { dependencies } from "./graph";
import { blockerHref } from "./blockerLinks";
import projectUpdates from "../data/project-updates.json";
import { source, reportPath, guideLink, officialOrigin } from "./site";

export type PulseEvent = {
  id: string;
  subject: string;
  downstream: string[];
  category: "readiness" | "validators" | "protocol" | "project" | "interop";
  at: string;
  title: string;
  detail: string;
  href: string;
  action: string;
  evidenceFile?: "reviewed-retests" | "allbridge-reader";
  mergeUrl?: string;
  related?: { label: string; href: string };
};

const events = new Map<string, PulseEvent>();
function add(
  key: string,
  event: Omit<PulseEvent, "id" | "downstream">,
  matches?: string[],
) {
  const id =
    officialOrigin +
    "/pulse/#" +
    "update-" +
    createHash("sha256").update(key).digest("hex").slice(0, 20);
  const downstream =
    matches ??
    [
      ...new Set(
        registry.declarations
          .filter(
            (link) =>
              link.upstream === event.subject && link.repo !== event.subject,
          )
          .map((link) => link.repo),
      ),
    ].sort();
  events.set(id, { ...event, id, downstream });
}
const unchanged = syncFeed.changes.filter(
  (c) => c.kind === "retested without change",
);
for (const c of syncFeed.changes) {
  if (c.kind === "retested without change") continue;
  const edge = dependencies.find((e) => e.repo === c.repo);
  add([syncFeed.generatedAt, c.repo, c.kind].join("/"), {
    category: "readiness",
    subject: c.repo,
    at: syncFeed.generatedAt,
    title: c.repo + " · " + c.kind,
    detail:
      c.kind === "repository added"
        ? "First recorded runtime status · " + c.after
        : c.before + " → " + c.after,
    href: reportPath(c.repo),
    action: "View report",
    related: edge
      ? { label: "Trace blocker", href: blockerHref(edge) }
      : { label: "Generate CI", href: guideLink(c.repo, "ci-check") },
  });
}
for (const r of releaseActivity) {
  add(r.evidence, {
    category: "validators",
    subject: r.repo,
    at: r.publishedAt,
    title: r.repo + " · " + r.tag,
    detail: r.prerelease
      ? "Prerelease published. Check the target cluster before testing."
      : "Release published. Check the release notes for the intended cluster.",
    href: r.href,
    action: "Validator history",
    related: { label: "Release notes ↗", href: r.evidence },
  });
}
for (const p of protocol.proposals) {
  const href = "/sync/?simd=" + p.id.slice(5) + "#protocol-map";
  const pr = p.proposal;
  add(pr.url, {
    category: "protocol",
    subject: p.id,
    at: pr.updatedAt,
    title: p.id + " · " + p.title,
    detail:
      (pr.mergedAt
        ? "Proposal merged"
        : pr.draft
          ? "Draft proposal updated"
          : "Proposal PR updated (" + pr.state + ")") +
      ". " +
      p.scope +
      ".",
    href,
    action: "Protocol map",
    related: { label: "Proposal PR ↗", href: pr.url },
  });
  for (const client of p.implementations) {
    const evidence = client.evidence;
    if (!evidence || !("updatedAt" in evidence) || !evidence.updatedAt)
      continue;
    add(p.id + "/" + evidence.url, {
      category: "protocol",
      subject: p.id,
      at: evidence.updatedAt,
      title: p.id + " · " + client.client + " implementation",
      detail: p.title + " · Pull request " + client.status,
      href,
      action: "Check gates",
      related: { label: "Client PR ↗", href: evidence.url },
    });
  }
}
for (const entry of projectUpdates) {
  const { pr, mergedAt, title, detail, href, action } = entry;
  const { commit } = entry as { commit?: string };
  const url = source + "/pull/" + pr;
  add(url, {
    category: "project",
    subject: "0xNyk/solana-pq-readiness",
    at: mergedAt,
    title,
    detail,
    href,
    action,
    ...(commit ? { mergeUrl: source + "/commit/" + commit } : {}),
    related: { label: "PR #" + pr + " ↗", href: url },
  });
}
for (const r of reviewedRetests) {
  add(
    "retest/" + r.sdk + "/" + r.version,
    {
      category: "interop",
      subject: r.sdk,
      evidenceFile: "reviewed-retests",
      at: r.testedAt,
      title: r.sdk + " " + r.version + " · SDK retest",
      detail:
        r.controls +
        " control passes and " +
        r.v2 +
        " V2 passes on saved transactions. Check the application separately.",
      href: r.href,
      action: "Inspect outcomes",
      related: { label: "Workflow run ↗", href: r.run },
    },
    r.projects,
  );
}
add(
  "reader/" + readerProbe.repo + "/" + readerProbe.method,
  {
    category: "interop",
    subject: readerProbe.repo,
    evidenceFile: "allbridge-reader",
    at: readerProbe.testedAt,
    title: "Allbridge · Jupiter response reader",
    detail:
      readerProbe.outcomes.filter((r) => r.result === "roundtrip").length +
      " of " +
      readerProbe.outcomes.length +
      " saved transactions returned identical bytes in a local replay. Full application untested.",
    href: readerProbe.href,
    action: "Inspect reader replay",
    related: { label: "Pinned source ↗", href: readerProbe.source },
  },
  [],
);
export const pulse = {
  schemaVersion: 1,
  baseCommit: syncFeed.baseCommit,
  snapshots: {
    readiness: syncFeed.generatedAt,
    interop: [
      readerProbe.testedAt,
      ...reviewedRetests.map((r) => r.testedAt),
    ].sort((a, b) => Date.parse(b) - Date.parse(a))[0],
    validators: validators.generated_at,
    protocol: protocol.generatedAt,
    project: projectUpdates
      .map((entry) => entry.mergedAt)
      .sort()
      .at(-1)!,
  },
  baseAt: syncFeed.baseAt,
  unchanged: unchanged.length,
  events: [...events.values()].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at),
  ),
};
export const retestGroups = [...new Set(dependencies.map((e) => e.family))]
  .map((family) => ({
    family,
    count: dependencies.filter((e) => e.family === family).length,
    href:
      "/sync/?view=3d&family=" +
      encodeURIComponent(family) +
      "#dependency-graph",
  }))
  .sort((a, b) => b.count - a.count);

export const watchSubjects = [
  ...new Set([
    ...registry.nodes.map((n) => n.repo),
    ...pulse.events.map((e) => e.subject),
  ]),
].sort();
