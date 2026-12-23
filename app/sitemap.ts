import type { MetadataRoute } from "next";
import { origin, reportPath } from "../lib/site";
import { reportPages } from "../lib/sections";
import constellation from "../data/constellation.json";
import snapshot from "../data/scoreboard.json";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: origin + "/" },
    ...Object.keys(reportPages).map((path) => ({ url: origin + path })),
    { url: origin + "/demo/" },
    {
      url: origin + "/constellation/",
      lastModified: constellation.generated_at,
    },
    ...snapshot.repos.map((r) => ({
      url: origin + reportPath(r.repo),
      lastModified: [
        snapshot.generated_at,
        constellation.generated_at,
      ].sort()[1],
    })),
  ];
}
