import { expect, test } from "@playwright/test";
import { reportPages } from "../lib/sections";

test.use({ reducedMotion: "reduce" });

const routes = Object.keys(reportPages) as Array<keyof typeof reportPages>;
const viewports = [
  { width: 320, height: 900 },
  { width: 768, height: 900 },
  { width: 1366, height: 900 },
];

function overlaps(
  left: { x: number; y: number; width: number; height: number },
  right: { x: number; y: number; width: number; height: number },
) {
  return (
    left.x < right.x + right.width &&
    left.x + left.width > right.x &&
    left.y < right.y + right.height &&
    left.y + left.height > right.y
  );
}

for (const path of routes) {
  test.describe(path, () => {
    for (const viewport of viewports) {
      test(`summary fits and links to its section at ${viewport.width}px`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);

        const summary = page.locator(".report-summary");
        const title = page.locator(".report-intro h1");
        const rail = page.locator(".report-rail");
        await expect(summary).toBeVisible();
        await expect(title).toBeVisible();

        const actions = page.locator(".task-links a");
        await expect(actions).toHaveCount(3);
        for (const target of await actions.evaluateAll((links) =>
          links.map((a) => a.getAttribute("href")),
        )) {
          if (target?.startsWith("#"))
            await expect(page.locator(target)).toHaveCount(1);
        }
        const href = await summary.getAttribute("href");
        expect(href).toMatch(/^#[a-z0-9-]+$/);
        await expect(page.locator(href!)).toBeAttached();

        const total = Number(
          (
            (await summary.locator(".summary-title > span").innerText()) || ""
          ).replace(/[^0-9]/g, ""),
        );
        const counts = await summary
          .locator(".summary-row b")
          .allTextContents();
        const sum = counts.reduce(
          (value, count) => value + Number(count.replace(/[^0-9]/g, "")),
          0,
        );
        expect(total).toBe(sum);
        expect(counts.length).toBeGreaterThan(0);

        const [summaryBox, titleBox, railBox] = await Promise.all([
          summary.boundingBox(),
          title.boundingBox(),
          rail.boundingBox(),
        ]);
        expect(summaryBox).not.toBeNull();
        expect(titleBox).not.toBeNull();
        expect(railBox).not.toBeNull();
        expect(overlaps(summaryBox!, titleBox!)).toBe(false);
        expect(overlaps(summaryBox!, railBox!)).toBe(false);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(viewport.width);
      });
    }
  });
}
