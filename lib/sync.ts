import base from "../data/sync-base.json";
import scoreboard from "../data/scoreboard.json";

export type SyncChangeKind =
  | "retested without change"
  | "repository added"
  | "commit observed"
  | "runtime status changed"
  | "runtime evidence retested"
  | "dependency evidence added"
  | "dependency retested";

export type SyncChange = {
  repo: string;
  kind: SyncChangeKind;
  before: string;
  after: string;
  detail: string;
};

type Evidence = {
  package?: string;
  version?: string;
  fixtures?: number;
  passed?: number;
  tested_at?: string;
} | null;

type Row = {
  repo: string;
  head_sha: string;
  short_sha: string;
  runtime_status: string;
  runtime_evidence?: Evidence;
  library_test?: Evidence;
};

function evidenceFields(evidence: Evidence): Evidence {
  if (!evidence) return null;
  const compact = Object.fromEntries(
    ["package", "version", "fixtures", "passed", "tested_at"].flatMap((key) =>
      evidence[key as keyof NonNullable<Evidence>] === undefined
        ? []
        : [[key, evidence[key as keyof NonNullable<Evidence>]]],
    ),
  );
  return Object.keys(compact).length
    ? (compact as NonNullable<Evidence>)
    : null;
}

function dependencyLabel(evidence: Evidence): string {
  if (!evidence?.package || !evidence.version) return "no dependency result";
  const count = `${evidence.passed ?? 0}/${evidence.fixtures ?? 0} V2 fixtures`;
  return `${evidence.package} ${evidence.version} (${count}) · ${evidence.tested_at?.slice(0, 16).replace("T", " ") ?? "undated"}`;
}

function evidenceChanged(a: Evidence, b: Evidence): boolean {
  return (
    JSON.stringify(evidenceFields(a)) !== JSON.stringify(evidenceFields(b))
  );
}

function changes(): SyncChange[] {
  const older = new Map(
    (base.repositories as Row[]).map((row) => [row.repo, row]),
  );
  const out: SyncChange[] = [];

  for (const current of scoreboard.repos as unknown as Row[]) {
    const previous = older.get(current.repo);
    if (!previous) {
      out.push({
        repo: current.repo,
        kind: "repository added",
        before: "not indexed",
        after: current.runtime_status,
        detail: `Added to the published snapshot at ${current.short_sha}.`,
      });
      continue;
    }
    if (previous.head_sha !== current.head_sha) {
      out.push({
        repo: current.repo,
        kind: "commit observed",
        before: previous.short_sha,
        after: current.short_sha,
        detail: "The published source commit changed.",
      });
    }
    if (previous.runtime_status !== current.runtime_status) {
      out.push({
        repo: current.repo,
        kind: "runtime status changed",
        before: previous.runtime_status,
        after: current.runtime_status,
        detail: "The recorded runtime result changed.",
      });
    }
    for (const key of ["runtime_evidence", "library_test"] as const) {
      const before = previous[key] ?? null;
      const after = current[key] ?? null;
      if (!evidenceChanged(before, after)) continue;
      const unchanged =
        !!before &&
        !!after &&
        !evidenceChanged(
          { ...before, tested_at: undefined },
          { ...after, tested_at: undefined },
        );
      const runtime = key === "runtime_evidence";
      out.push({
        repo: current.repo,
        kind: unchanged
          ? "retested without change"
          : runtime
            ? "runtime evidence retested"
            : before
              ? "dependency retested"
              : "dependency evidence added",
        before: dependencyLabel(before),
        after: dependencyLabel(after),
        detail: unchanged
          ? "The same release returned the same fixture result."
          : runtime
            ? "The recorded runtime evidence changed."
            : "The dependency evidence changed.",
      });
    }
  }
  return out.sort(
    (a, b) =>
      Number(a.kind === "retested without change") -
        Number(b.kind === "retested without change") ||
      a.repo.localeCompare(b.repo) ||
      a.kind.localeCompare(b.kind),
  );
}

export const syncFeed = {
  baseAt: base.base_at,
  baseCommit: base.base_commit,
  generatedAt: scoreboard.generated_at,
  changes: changes(),
};
