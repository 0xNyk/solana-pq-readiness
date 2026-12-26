import { readFileSync } from "node:fs";
import { cardVersion } from "../next.config";
import { expect, test, type Page } from "@playwright/test";
import { reportPages } from "../lib/sections";
import { origin as siteUrl, reportPath } from "../lib/site";
import snapshot from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import { waitForPageEffects } from "./helpers";

type JsonLdEntry = {
  "@type"?: string;
  name?: string;
  description?: string;
  about?: { name?: string };
  variableMeasured?: unknown;
};

function jsonLd(page: Page): Promise<JsonLdEntry[]> {
  return page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((scripts) =>
      scripts.map(
        (script) => JSON.parse(script.textContent ?? "{}") as JsonLdEntry,
      ),
    );
}

test.describe("technical SEO", () => {
  test("publishes robots and a complete sitemap", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    expect(await robots.text()).toContain(
      "Sitemap: " + siteUrl + "/sitemap.xml",
    );

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    const body = await sitemap.text();
    const urls = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1],
    );
    expect(urls).toHaveLength(
      snapshot.repos.length + 3 + Object.keys(reportPages).length,
    );
    expect(urls).toContain(`${siteUrl}/`);
    expect(urls).toContain(`${siteUrl}/demo/`);
    expect(urls).toContain(`${siteUrl}/constellation/`);
    for (const path of Object.keys(reportPages)) {
      expect(urls).toContain(siteUrl + path);
    }
    for (const repo of snapshot.repos) {
      expect(urls).toContain(`${siteUrl}${reportPath(repo.repo)}`);
    }
  });

  test("has canonical metadata and dataset structured data on the index", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${siteUrl}/`,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /^index\b/,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      /Solana Post-Quantum Readiness/,
    );
    const avgScoreText = `${snapshot.avg_score}/100`;
    const passedText = `${snapshot.runtime_counts.PASSED} passing V2 runtime`;
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      new RegExp(avgScoreText.replace(".", "\\.")),
    );
    await expect(
      page.locator('meta[property="og:description"]'),
    ).toHaveAttribute("content", new RegExp(avgScoreText.replace(".", "\\.")));
    await expect(
      page.locator('meta[name="twitter:description"]'),
    ).toHaveAttribute("content", new RegExp(avgScoreText.replace(".", "\\.")));
    const graph = await jsonLd(page);
    expect(graph.some((entry) => entry["@type"] === "WebSite")).toBeTruthy();
    const datasets = graph.filter((entry) => entry["@type"] === "Dataset");
    const dataset = datasets.find(
      (entry) => !/constellation/i.test(entry.name ?? ""),
    );
    if (!dataset) throw new Error("Dataset JSON-LD is missing");
    expect(dataset.name).toContain("Solana");
    expect(dataset.description).toContain(avgScoreText);
    expect(dataset.description).toContain(passedText);
    expect(dataset.variableMeasured).toEqual(
      expect.arrayContaining([expect.stringMatching(/TxV2|ML-DSA/i)]),
    );
    expect(
      datasets.some((entry) => /Constellation/i.test(entry.name ?? "")),
    ).toBeTruthy();

    await page.goto("/demo/");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${siteUrl}/demo/`,
    );
    await page.goto("/constellation/");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${siteUrl}/constellation/`,
    );
  });

  test("exposes a canonical report and Report structured data for every repository", async ({
    page,
  }) => {
    const repo = snapshot.repos.find((r) =>
      constellation.repos.some((c) => c.repo === r.repo),
    )!;
    await page.goto(reportPath(repo.repo));
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${siteUrl}${reportPath(repo.repo)}`,
    );
    await expect(page.getByRole("heading", { name: repo.name })).toBeVisible();
    await expect(page.locator("#pq-evidence .check")).toHaveCount(5);
    await expect(page.locator("#constellation .check")).toHaveCount(5);
    const graph = await jsonLd(page);
    const report = graph.find((entry) => entry["@type"] === "Report");
    if (!report) throw new Error("Report JSON-LD is missing");
    expect(report.about?.name ?? report.name).toContain(repo.name);
  });

  test("keeps report links in the initial HTML without JavaScript", async ({
    browser,
  }) => {
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.goto("/");
    // The map also links to the selected report. Every table row must
    // independently link to its report in the static export.
    const links = page.locator(`#rows a[href^="/repositories/"]`);
    await expect(links).toHaveCount(snapshot.repos.length);
    const paths = await links.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("href")),
    );
    expect(paths.sort()).toEqual(
      snapshot.repos.map((r) => reportPath(r.repo)).sort(),
    );
    await page.close();
  });

  test("does not load analytics on a local preview", async ({ page }) => {
    const analyticsRequests: string[] = [];
    page.on("request", (request) => {
      if (/vercel|va\.vercel-scripts|analytics/i.test(request.url()))
        analyticsRequests.push(request.url());
    });
    await page.goto("/", { waitUntil: "load" });
    await waitForPageEffects(page);
    expect(analyticsRequests).toEqual([]);
  });
});

test("serves tab and home-screen icons on every page type", async ({
  page,
  request,
}) => {
  for (const path of ["/", "/demo/", reportPath(snapshot.repos[0].repo)]) {
    await page.goto(path);
    await expect(
      page.locator('link[rel="icon"][type="image/svg+xml"]'),
    ).toHaveAttribute("href", /^\/favicon\.svg(\?.*)?$/);
    await expect(
      page.locator('link[rel="icon"][href="/favicon.ico"]'),
    ).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      "href",
      "/apple-touch-icon.png",
    );
  }
  const svg = await request.get("/favicon.svg");
  expect(svg.headers()["content-type"]).toContain("image/svg+xml");
  const touch = await (await request.get("/apple-touch-icon.png")).body();
  expect([touch.readUInt32BE(16), touch.readUInt32BE(20)]).toEqual([180, 180]);
  const icon = await request.get("/favicon.ico");
  expect(icon.headers()["content-type"]).toMatch(
    /^image\/(x-icon|vnd\.microsoft\.icon)/,
  );
  const ico = await icon.body();
  const sizes = Array.from(
    { length: ico.readUInt16LE(4) },
    (_, i) => ico[6 + i * 16],
  );
  expect(sizes).toEqual([16, 32, 48, 64]);
});

test("social crawlers get the same versioned image and a clean canonical URL", async ({
  browser,
  request,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    for (const path of [
      "/",
      "/constellation/",
      "/interop/",
      "/pulse/",
      reportPath(snapshot.repos[0].repo),
    ]) {
      await page.goto(path);
      const canonical = siteUrl + path;
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        canonical,
      );
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
        "content",
        canonical,
      );
      const image = new URL(
        (await page
          .locator('meta[property="og:image"]')
          .getAttribute("content"))!,
      );
      expect(image.origin + image.pathname).toBe(canonical + "og.png");
      expect(image.search).toMatch(/^\?v=[0-9a-f]{16}$/);
      await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
        "content",
        image.href,
      );
      const response = await request.get(image.pathname + image.search);
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain("image/png");
      const png = await response.body();
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    }
  } finally {
    await page.close();
  }
});

test("social card versions track snapshots, templates and computed labels", () => {
  const baseline = cardVersion();
  expect(cardVersion()).toBe(baseline);
  for (const changed of [
    "data/scoreboard.json",
    "lib/share.tsx",
    "lib/audit.ts",
    "app/og.png/route.ts",
  ]) {
    expect(
      cardVersion((path) =>
        path.replaceAll("\\", "/") === changed
          ? Buffer.from("changed")
          : readFileSync(path),
      ),
      changed,
    ).not.toBe(baseline);
  }
});
