import type { Metadata } from "next";

export const siteName = "Solana PQ Readiness Index";
export const officialOrigin = "https://solpq.xyz";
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
export const vardek = "https://vardek.xyz";
export const vardekReadiness = vardek + "/readiness";
export const vardekSampleReport = vardekReadiness + "/sample-report";
export const vardekX = "https://x.com/vardek_xyz";
export const nykX = "https://x.com/nykdotdev";
export const nykTelegram = "https://t.me/nykdotdev";
export function reportPath(repo: string) {
  return "/repositories/" + repo.toLowerCase() + "/";
}

export function guideLink(
  repo: string,
  section: "local-check" | "ci-check" | "agent-setup" | `check-${string}`,
  constellation = false,
) {
  const params = new URLSearchParams({ repo });
  if (constellation) params.set("index", "constellation");
  return `/developers/?${params}#${section}`;
}

export function pageMetadata(
  path: string,
  title: string,
  description: string,
): Metadata {
  const url = origin + path;
  const image = {
    url: url + "og.png?v=" + process.env.SOLPQ_CARD_VERSION,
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
