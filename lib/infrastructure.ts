import scoreboard from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import manifests from "../data/infra-manifests.json";
import validators from "../data/validator-releases.json";
import gates from "../data/gates.json";
import { resolved as dependencies } from "./resolved";
import type { Repository } from "./audit";

// Navigation groups are editorial. Only the records below create dependency edges.
function layer({ repo, category }: Repository) {
  if (category === "Validators & Runtime") return "Validators & runtime";
  if (
    /shredstream|gateway$|quic-client|tpu-tools|private-channels|preconfs-client|yellowstone-jet|nozomi-sdk|iris-rs/.test(
      repo,
    )
  )
    return "Networking & delivery";
  if (
    /yellowstone|laserstream|substreams|firehose|accountsdb|geyser|richat|explorer|parser|squid-sdk|carbon$/.test(
      repo,
    )
  )
    return "Indexing & data";
  if (/solana-rpc\/|helius-labs|quicknode|digital-asset-rpc/.test(repo))
    return "RPC & fees";
  if (/LedgerHQ|OneKeyHQ|KeystoneHQ|trezor/.test(repo))
    return "Hardware signers";
  if (
    /x402|\/pay$|pay-kit|payment-channels|kora$|relayer|jito-ts|tip-router|tx-sender|streamflow/.test(
      repo,
    )
  )
    return "Payments & relays";
  if (
    /solana-program\/|program-library|\/mpl-|\/light-protocol|tuktuk|delegation-program/.test(
      repo,
    )
  )
    return "Programs & tokens";
  if (
    /mollusk|litesvm|surfpool|playground|codama|metaboss|crucible|\/cli$|\/txtx/.test(
      repo,
    )
  )
    return "Build & testing";
  if (/wallet|Squads-Protocol|swig-ts|lazor-kit|lazorkit/.test(repo))
    return "Wallets & custody";
  if (
    /chainlink-solana|switchboard|pyth-network|orao-network|\/scope$|chainlink-data-streams/.test(
      repo,
    )
  )
    return "Oracles";
  if (/governance|attestation/.test(repo)) return "Governance & identity";
  if (category === "Multisigs, Oracles & Bridges") return "Bridges & messaging";
  if (/jito-foundation|sanctum|marinade|igneous-labs|solayer/.test(repo))
    return "Staking & restaking";
  if (category === "Wallets, Infra & Core Baseline")
    return "Wallets & services";
  if (category === "Core SDKs & Frameworks") return "SDKs & frameworks";
  return category;
}
type Manifest = {
  commit: string;
  path: string;
  missing?: boolean;
  unavailable?: boolean;
  links: {
    package: string;
    scope: string;
    requirement: string;
    upstream: string;
  }[];
};
const roots: Record<string, Manifest> = manifests;
const con = new Map(constellation.repos.map((r) => [r.repo, r]));
const rows = scoreboard.repos as unknown as Repository[];
const indexed = rows
  .map((row) => {
    const other = con.get(row.repo);
    const manifest = roots[row.repo];
    return {
      repo: row.repo,
      layer: layer(row),
      commit: row.head_sha,
      language: row.language,
      pq: row.score,
      validator: validators.repositories.some((v) => v.repo === row.repo),
      reader: row.no_reader ? "NO_READER" : (row.runtime_status ?? "UNTESTED"),
      constellation: other?.score,
      constellationCommit: other?.head_sha,
      manifest: !manifest
        ? "outside scope"
        : manifest.unavailable
          ? "unavailable"
          : manifest.commit !== row.head_sha
            ? "stale"
            : manifest.missing
              ? "root missing"
              : manifest.path,
    };
  })
  .sort((a, b) => a.repo.localeCompare(b.repo));
const declarations = indexed.flatMap((node) => {
  const m = roots[node.repo];
  if (!m || m.commit !== node.commit || m.missing) return [];
  return m.links.map((link) => ({
    ...link,
    repo: node.repo,
    evidence: `https://github.com/${node.repo}/blob/${node.commit}/${m.path}`,
  }));
});
// Include public upstreams even when there is no scored checkout.
const tests = dependencies.map((t) => ({
  ...t,
  upstream:
    t.upstream ??
    (t.package === "blocto/solana-go-sdk" ? t.package : undefined),
}));
const external = [
  ...new Set([
    ...validators.repositories.map((v) => v.repo),
    ...declarations.map((d) => d.upstream),
    ...tests.flatMap((t) => (t.upstream ? [t.upstream] : [])),
  ]),
]
  .filter((repo) => !indexed.some((n) => n.repo === repo))
  .map((repo) => {
    const validator = validators.repositories.some((v) => v.repo === repo);
    return {
      repo,
      validator,
      layer: validator ? "Validators & runtime" : "SDKs & frameworks",
      manifest: "outside scope",
      language: "Unscored",
      commit: null,
      pq: null,
      constellation: undefined,
    };
  });
const nodes = [...indexed, ...external].sort((a, b) =>
  a.repo.localeCompare(b.repo),
);
export const registry = { nodes, declarations, tests };
export type Registry = typeof registry;
export const overview = {
  projects: nodes.length,
  indexed: indexed.length,
  layers: new Set(nodes.map((n) => n.layer)).size,
  declarations: declarations.length,
  missingManifests: nodes.filter((n) =>
    ["unavailable", "stale"].includes(n.manifest),
  ).length,
  validatorSources: validators.repositories.length,
  featureGates: gates.features.length,
  mainnetActivated: gates.features.filter(
    (f) => f.mainnet.state === "activated",
  ).length,
};

// Keep publication dates separate from the source snapshot comparison.
export const releaseActivity = validators.repositories
  .flatMap(({ repo, release }) =>
    [release.latest, release.previous].flatMap((item) =>
      item
        ? [
            {
              repo,
              tag: item.tag,
              publishedAt: item.published_at,
              prerelease: item.prerelease,
              evidence: item.url,
              href:
                "/sync/?client=" +
                encodeURIComponent(repo) +
                "#validator-upgrades",
            },
          ]
        : [],
    ),
  )
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
