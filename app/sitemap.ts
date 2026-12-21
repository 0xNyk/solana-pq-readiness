import type { MetadataRoute } from "next";
import { origin, reportPath } from "../lib/site";
import snapshot from "../data/scoreboard.json";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: origin + "/" },
    { url: origin + "/demo/" },
    ...snapshot.repos.map((r) => ({
      url: origin + reportPath(r.repo),
      lastModified: snapshot.generated_at,
    })),
  ];
}
