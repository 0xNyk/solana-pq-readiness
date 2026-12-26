import { expect, test } from "@playwright/test";
import { reportPages } from "../lib/sections";

const pages = [
  "/",
  "/constellation/",
  "/demo/",
  "/404.html",
  "/repositories/solana-program/pq-key-registry/",
  ...Object.keys(reportPages),
  "/repositories/anza-xyz/kit/",
];

async function assertReflows(
  page: import("@playwright/test").Page,
  width: number,
  fontSize: string,
) {
  await page.setViewportSize({ width, height: 820 });
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size;
  }, fontSize);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(width);
}

test.describe("large-text responsive reflow", () => {
  for (const path of pages) {
    test(`${path} stays inside a 320px viewport at 200% text`, async ({
      page,
    }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await assertReflows(page, 320, "32px");
    });
  }

  test("the transaction simulator keeps its status control inside the viewport", async ({
    page,
  }) => {
    await page.goto("/transactions/");
    await page.evaluate(() => document.fonts.ready);
    await assertReflows(page, 320, "32px");
    const pill = page.locator("#sim-status-pill");
    await expect(pill).toBeVisible();
    const bounds = await pill.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
    // A table that repeatedly adds/removes its scroll controls shifts the simulator.
    await expect
      .poll(() =>
        pill.evaluate(async (el) => {
          const tops = [];
          for (let i = 0; i < 6; i++) {
            await new Promise(requestAnimationFrame);
            tops.push(el.getBoundingClientRect().top);
          }
          return Math.max(...tops) - Math.min(...tops);
        }),
      )
      .toBeLessThan(1);
  });

  test("report and dashboard content also reflows at 150% on a narrow phone", async ({
    page,
  }) => {
    for (const path of [
      "/",
      "/constellation/",
      "/transactions/",
      "/repositories/anza-xyz/kit/",
    ]) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await assertReflows(page, 390, "24px");
    }
  });
});

for (const path of ["/", "/constellation/"]) {
  test(
    path + " shows the entire score and all filters with doubled text",
    async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await assertReflows(page, 320, "200%");
      await page.locator(".show-all").click();
      const clipped = await page
        .locator("#rows .row,.track-tabs button,.show-all")
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (node) =>
                node.scrollWidth > node.clientWidth + 1 ||
                node.scrollHeight > node.clientHeight + 1,
            )
            .map((node) => node.textContent?.slice(0, 30)),
        );
      expect(clipped).toEqual([]);
      const filter = page.locator(".toolbar select").first();
      expect((await filter.boundingBox())!.width).toBeGreaterThan(260);
    },
  );
}
