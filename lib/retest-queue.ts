import { resolved, type Resolved } from "./resolved";
import { resolutionHref } from "./retest";
import { matrix } from "./interop-report";

const packages = ["@solana/web3.js", "@solana/kit"];
const exact = /^\d+\.\d+\.\d+(?:-[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)?$/;

export function lockedReleases(rows: Resolved[]) {
  const groups = new Map<
    string,
    {
      sdk: string;
      version: string;
      projects: {
        repo: string;
        commit: string;
        status: string;
        href: string;
      }[];
    }
  >();
  for (const row of rows) {
    if (
      !packages.includes(row.package) ||
      !["single", "multiple"].includes(row.status)
    )
      continue;
    for (const version of new Set(row.versions)) {
      if (!exact.test(version)) continue;
      const key = row.package + "@" + version;
      const entry = groups.get(key) ?? {
        sdk: row.package,
        version,
        projects: [],
      };
      entry.projects.push({
        repo: row.repo,
        commit: row.commit,
        status: row.status,
        href: resolutionHref(row.repo),
      });
      groups.set(key, entry);
    }
  }
  return [...groups.values()]
    .map(({ sdk, version, projects }) => {
      const id = "locked-" + sdk.slice(8) + "-" + version;
      const build = matrix.find((m) => m.sdk === sdk && m.version === version);
      const single = projects.filter((p) => p.status === "single").length;
      return {
        sdk,
        version,
        projects,
        single,
        multiple: projects.length - single,
        id,
        href: "/interop/#" + id,
        inMatrix: Boolean(build),
        command:
          "python3 scripts/interop_retest.py --package " +
          sdk +
          " --version " +
          version +
          " --fail-on-regression",
      };
    })
    .sort(
      (a, b) =>
        b.projects.length - a.projects.length ||
        b.single - a.single ||
        a.sdk.localeCompare(b.sdk) ||
        a.version.localeCompare(b.version),
    );
}
export const retestQueue = lockedReleases(resolved);
