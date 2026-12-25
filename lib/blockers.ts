import boundaries from "../compat/boundaries.json";
import untested from "../compat/untested.json";
import scoreboard from "../data/scoreboard.json";
import type { Repository } from "./audit";
import { previewCliffs, type BoundaryCliff } from "./path";
import { reportPath } from "./site";

export type BlockedRepoExample = {
  repo: string;
  name: string;
  stars: number;
  href: string;
  hiddenSourcePoints: number;
};

export type UpstreamFamily = {
  key: string;
  label: string;
  packages: string[];
  directFailed: number;
  downstreamBlocked: number;
  totalBlocked: number;
  totalStars: number;
  hiddenSourcePoints: number;
  upstreamRepo: string | null;
  upstreamHref: string | null;
  stableVersion: string | null;
  previewCliff: BoundaryCliff | null;
  examples: BlockedRepoExample[];
};

export type V1LockedRepo = {
  repo: string;
  name: string;
  href: string;
  stars: number;
  label: string;
  reason: string;
  libraryPackage: string | null;
  libraryFamily: string | null;
};

export type UpstreamBlockersSummary = {
  generatedAt: string;
  boundariesTestedAt: string;
  totalBlockedRepos: number;
  totalDirectFailed: number;
  totalDownstreamBlocked: number;
  totalBlockedStars: number;
  totalHiddenSourcePoints: number;
  topUpstreamsBlockedRepos: number;
  topUpstreamsSharePct: number;
  topUpstreamsHiddenSourcePoints: number;
  sharedFamilies: UpstreamFamily[];
  standaloneFamilies: UpstreamFamily[];
  families: UpstreamFamily[];
  previewCliffList: BoundaryCliff[];
  v1LockedRepos: V1LockedRepo[];
};

type UntestedEntry = {
  commit?: string;
  reason?: string;
  label?: string;
  library?: {
    package?: string;
    version?: string;
    uses?: string;
  };
};

type CanonicalDef = {
  key: string;
  label: string;
  upstreamRepo?: string;
};

const CANONICAL_PACKAGE_MAP: Record<string, CanonicalDef> = {
  "@solana/web3.js": {
    key: "@solana/web3.js",
    label: "@solana/web3.js",
    upstreamRepo: "solana-foundation/solana-web3.js",
  },
  "solana-transaction": {
    key: "solana-transaction",
    label: "solana-transaction / solana-sdk",
    upstreamRepo: "anza-xyz/solana-sdk",
  },
  "solana-transaction (wincode)": {
    key: "solana-transaction",
    label: "solana-transaction / solana-sdk",
    upstreamRepo: "anza-xyz/solana-sdk",
  },
  "solana-sdk": {
    key: "solana-transaction",
    label: "solana-transaction / solana-sdk",
    upstreamRepo: "anza-xyz/solana-sdk",
  },
  "@solana/kit": {
    key: "@solana/kit",
    label: "@solana/kit",
    upstreamRepo: "anza-xyz/kit",
  },
  "@solana/transactions": {
    key: "@solana/kit",
    label: "@solana/kit",
    upstreamRepo: "anza-xyz/kit",
  },
  "agave-transaction-view": {
    key: "agave-transaction-view",
    label: "agave-transaction-view",
    upstreamRepo: "anza-xyz/agave",
  },
  "solana-go": {
    key: "solana-go",
    label: "solana-go",
    upstreamRepo: "solana-foundation/solana-go",
  },
  Firedancer: {
    key: "Firedancer",
    label: "Firedancer",
    upstreamRepo: "firedancer-io/firedancer",
  },
  "Harmonic Firedancer": {
    key: "Firedancer",
    label: "Firedancer",
    upstreamRepo: "firedancer-io/firedancer",
  },
  FireBAM: {
    key: "Firedancer",
    label: "Firedancer",
    upstreamRepo: "firedancer-io/firedancer",
  },
};

export function canonicalFamilyOf(pkg: string): CanonicalDef {
  return CANONICAL_PACKAGE_MAP[pkg] ?? { key: pkg, label: pkg };
}

/**
 * Matches blocked repositories whose own RPC requests, packet checks, fee checks,
 * or decoders explicitly cap transaction versions at legacy, v0, or v1.
 */
const V1_LOCK_PATTERN =
  /\b(?:up to|above)\s+v[01]\b|\bv1-only\b|\brefuses?\s+(?:v1|any version above v1|versions above v1)\b|\b(?:requests?|accepts?|supports?|reads?|through)\s+(?:only\s+)?(?:legacy|v0|v1)(?:(?:,\s*|\s+and\s+)(?:v0|v1))*\s+(?:only|transactions|swaps|prefix|payloads)\b|\bhelper for v1\b|\bown v1 (?:decoder|payloads)\b|\blegacy transactions only\b|\bmaxSupportedTransactionVersion\b/i;

function hiddenPoints(repo: Repository): number {
  return Math.max(0, (repo.source_points ?? 0) - repo.score);
}

function toExample(repo: Repository): BlockedRepoExample {
  return {
    repo: repo.repo,
    name: repo.name,
    stars: repo.stars,
    href: reportPath(repo.repo),
    hiddenSourcePoints: hiddenPoints(repo),
  };
}

export function computeUpstreamBlockers(
  repos: Repository[] = scoreboard.repos as unknown as Repository[],
  untestedMap: Record<string, UntestedEntry> = untested as Record<
    string,
    UntestedEntry
  >,
): UpstreamBlockersSummary {
  const repoByLower = new Map<string, Repository>();
  for (const r of repos) {
    repoByLower.set(r.repo.toLowerCase(), r);
  }

  type Bucket = {
    def: CanonicalDef;
    packages: Set<string>;
    directRepos: Repository[];
    downstreamRepos: Repository[];
  };

  const buckets = new Map<string, Bucket>();
  const seen = new Set<string>();

  function getBucket(pkg: string): Bucket {
    const def = canonicalFamilyOf(pkg);
    let bucket = buckets.get(def.key);
    if (!bucket) {
      bucket = {
        def,
        packages: new Set<string>(),
        directRepos: [],
        downstreamRepos: [],
      };
      buckets.set(def.key, bucket);
    }
    bucket.packages.add(pkg);
    return bucket;
  }

  let totalDirectFailed = 0;
  let totalDownstreamBlocked = 0;

  for (const repo of repos) {
    if (repo.no_reader) continue;
    const slugKey = repo.repo.toLowerCase();
    if (seen.has(slugKey)) continue;

    if (repo.runtime_status === "FAILED") {
      const pkg = repo.runtime_evidence?.package ?? repo.repo;
      getBucket(pkg).directRepos.push(repo);
      seen.add(slugKey);
      totalDirectFailed += 1;
    } else if (
      repo.library_test?.passed === 0 &&
      (repo.library_test.fixtures ?? 0) >= 4
    ) {
      const pkg = repo.library_test.package;
      getBucket(pkg).downstreamRepos.push(repo);
      seen.add(slugKey);
      totalDownstreamBlocked += 1;
    }
  }

  const families: UpstreamFamily[] = [...buckets.values()]
    .map((bucket) => {
      const allRepos = [...bucket.directRepos, ...bucket.downstreamRepos];
      const directFailed = bucket.directRepos.length;
      const downstreamBlocked = bucket.downstreamRepos.length;
      const totalBlocked = directFailed + downstreamBlocked;
      const totalStars = allRepos.reduce((sum, r) => sum + r.stars, 0);
      const hiddenSourcePoints = allRepos.reduce(
        (sum, r) => sum + hiddenPoints(r),
        0,
      );

      let canonicalRepo: Repository | undefined;
      if (bucket.def.upstreamRepo) {
        canonicalRepo = repoByLower.get(bucket.def.upstreamRepo.toLowerCase());
      } else if (bucket.directRepos.length === 1) {
        canonicalRepo = bucket.directRepos[0];
      }

      const upstreamSlug = canonicalRepo?.repo ?? null;
      const upstreamHref = upstreamSlug ? reportPath(upstreamSlug) : null;
      const stableVersion =
        canonicalRepo?.runtime_evidence?.version ??
        bucket.directRepos[0]?.runtime_evidence?.version ??
        bucket.downstreamRepos[0]?.library_test?.version ??
        null;

      const downstreamCandidates = allRepos.filter(
        (r) =>
          !upstreamSlug || r.repo.toLowerCase() !== upstreamSlug.toLowerCase(),
      );
      const examplePool = downstreamCandidates.length
        ? downstreamCandidates
        : allRepos;
      const examples = [...examplePool]
        .sort((a, b) => b.stars - a.stars || a.repo.localeCompare(b.repo))
        .slice(0, 4)
        .map(toExample);

      return {
        key: bucket.def.key,
        label: bucket.def.label,
        packages: [...bucket.packages].sort(),
        directFailed,
        downstreamBlocked,
        totalBlocked,
        totalStars,
        hiddenSourcePoints,
        upstreamRepo: upstreamSlug,
        upstreamHref,
        stableVersion,
        previewCliff: previewCliffs[bucket.def.key] ?? null,
        examples,
      };
    })
    .sort(
      (a, b) =>
        b.totalBlocked - a.totalBlocked ||
        b.totalStars - a.totalStars ||
        a.label.localeCompare(b.label),
    );

  const sharedFamilies = families.filter((f) => f.totalBlocked > 1);
  const standaloneFamilies = families
    .filter((f) => f.totalBlocked === 1)
    .sort(
      (a, b) => b.totalStars - a.totalStars || a.label.localeCompare(b.label),
    );

  const totalBlockedRepos = totalDirectFailed + totalDownstreamBlocked;
  const totalBlockedStars = families.reduce((sum, f) => sum + f.totalStars, 0);
  const totalHiddenSourcePoints = families.reduce(
    (sum, f) => sum + f.hiddenSourcePoints,
    0,
  );
  const topUpstreamsBlockedRepos = sharedFamilies.reduce(
    (sum, f) => sum + f.totalBlocked,
    0,
  );
  const topUpstreamsHiddenSourcePoints = sharedFamilies.reduce(
    (sum, f) => sum + f.hiddenSourcePoints,
    0,
  );
  const topUpstreamsSharePct = totalBlockedRepos
    ? Math.round((topUpstreamsBlockedRepos / totalBlockedRepos) * 1000) / 10
    : 0;

  const v1LockedRepos: V1LockedRepo[] = [];
  for (const repo of repos) {
    if (
      repo.no_reader ||
      repo.runtime_status === "PASSED" ||
      !seen.has(repo.repo.toLowerCase())
    )
      continue;
    const entry = untestedMap[repo.repo];
    const label = entry?.label ?? "";
    const reason = repo.untested_reason ?? entry?.reason ?? "";
    const uses = repo.library_test?.uses ?? entry?.library?.uses ?? "";
    const reviewNote = repo.review_note ?? "";
    const matched = [label, reason, uses, reviewNote].some(
      (text) => text && V1_LOCK_PATTERN.test(text),
    );
    if (!matched) continue;

    // Pick the most specific explanatory sentence for the lock reason.
    const lockReason =
      reason && V1_LOCK_PATTERN.test(reason)
        ? reason
        : uses && V1_LOCK_PATTERN.test(uses)
          ? uses
          : label && V1_LOCK_PATTERN.test(label)
            ? reason || reviewNote || label
            : reviewNote || reason || label;

    const deriveLockLabel = () => {
      if (label && V1_LOCK_PATTERN.test(label)) return label;
      const lower = lockReason.toLowerCase();
      if (lower.includes("up to v1")) return "requests up to v1 only";
      if (lower.includes("up to v0")) return "requests up to v0 only";
      if (lower.includes("above v1")) return "refuses above v1";
      if (lower.includes("v1 prefix")) return "v1-only decoder";
      if (lower.includes("legacy transactions only")) return "legacy only";
      return "v1 / legacy cap";
    };

    const libraryPackage =
      repo.library_test?.package ?? entry?.library?.package ?? null;
    v1LockedRepos.push({
      repo: repo.repo,
      name: repo.name,
      href: reportPath(repo.repo),
      stars: repo.stars,
      label: deriveLockLabel(),
      reason: lockReason,
      libraryPackage,
      libraryFamily: libraryPackage
        ? canonicalFamilyOf(libraryPackage).label
        : null,
    });
  }
  v1LockedRepos.sort(
    (a, b) => b.stars - a.stars || a.repo.localeCompare(b.repo),
  );

  const previewCliffList = Object.values(previewCliffs).sort((a, b) =>
    a.sdk.localeCompare(b.sdk),
  );

  return {
    generatedAt: scoreboard.generated_at,
    boundariesTestedAt: boundaries.tested_at,
    totalBlockedRepos,
    totalDirectFailed,
    totalDownstreamBlocked,
    totalBlockedStars,
    totalHiddenSourcePoints,
    topUpstreamsBlockedRepos,
    topUpstreamsSharePct,
    topUpstreamsHiddenSourcePoints,
    sharedFamilies,
    standaloneFamilies,
    families,
    previewCliffList,
    v1LockedRepos,
  };
}

export const upstreamBlockers = computeUpstreamBlockers();
