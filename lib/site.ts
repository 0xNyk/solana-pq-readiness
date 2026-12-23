import type { Metadata } from "next";

export const siteName = "Solana PQ Readiness Index";
export const officialOrigin = "https://solpq.xyz";
// The first address of the site. It keeps serving the same pages.
export const officialOrigins = [officialOrigin, "https://pq.vardek.xyz"];
const configured = new URL(process.env.NEXT_PUBLIC_SITE_URL || officialOrigin);
if (
  !["http:", "https:"].includes(configured.protocol) ||
  configured.username ||
  configured.password ||
  configured.pathname !== "/" ||
  configured.search ||
  configured.hash
) {
  throw new Error(
    "NEXT_PUBLIC_SITE_URL must be a public origin without a path, credentials or parameters",
  );
}
export const origin = configured.origin;
export const source = "https://github.com/0xNyk/solana-pq-readiness";
export function reportPath(repo: string) {
  return "/repositories/" + repo.toLowerCase() + "/";
}

export function pageMetadata(
  path: string,
  title: string,
  description: string,
): Metadata {
  const url = origin + path;
  const image = {
    url: url + "og.png",
    width: 1200,
    height: 630,
    alt: title,
  };
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      url,
      siteName,
      title,
      description,
      type: "website",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
      ...(origin === officialOrigin
        ? { site: "@nykdotdev", creator: "@nykdotdev" }
        : {}),
    },
  };
}
