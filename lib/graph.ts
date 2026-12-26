import scoreboard from "../data/scoreboard.json";
import type { Repository } from "./audit";
import { canonicalFamilyOf } from "./upstream";

export const dependencies = (scoreboard.repos as unknown as Repository[])
  .flatMap((row) => {
    const test = row.library_test;
    if (
      row.runtime_status !== "UNTESTED" ||
      !test ||
      test.passed !== 0 ||
      test.fixtures < 4
    )
      return [];
    const family = canonicalFamilyOf(test.package);
    return [
      {
        family: family.key,
        upstream: family.upstreamRepo,
        repo: row.repo,
        commit: row.head_sha,
        ...test,
      },
    ];
  })
  .sort((a, b) => a.repo.localeCompare(b.repo));
export type Edge = (typeof dependencies)[number];
