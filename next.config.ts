import type { NextConfig } from "next";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Social crawlers can cache images by URL across deployments. Fingerprint
// public inputs at build time so identical rebuilds keep the same card URLs.
export function cardVersion(read = (path: string) => readFileSync(path)) {
  const inputs = [
    ...["data", "compat", "replay"].flatMap((dir) =>
      readdirSync(dir)
        .filter((name) => name.endsWith(".json"))
        .map((name) => join(dir, name)),
    ),
    ...["app", "lib"].flatMap((dir) =>
      readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter((name) => /\.tsx?$/.test(name))
        .map((name) => join(dir, name)),
    ),
    "pnpm-lock.yaml",
  ];
  const version = createHash("sha256");
  for (const path of inputs.sort()) version.update(read(path)).update("\0");
  return version.digest("hex").slice(0, 16);
}

const config: NextConfig = {
  env: { SOLPQ_CARD_VERSION: cardVersion() },
  output: "export",
  trailingSlash: true,
  devIndicators: false,
};
export default config;
