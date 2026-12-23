import { expect, test } from "@playwright/test";

for (const path of ["/", "/developers/", "/research/", "/transactions/"])
  test(`${path} keeps its layout when the fonts arrive late`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      const w = window as unknown as { shift: number };
      w.shift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          w.shift += (entry as unknown as { value: number }).value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    let fonts = 0;
    await page.route("**/*.woff2", async (route) => {
      fonts++;
      await new Promise((done) => setTimeout(done, 700));
      await route.continue();
    });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    expect(fonts).toBeGreaterThan(0);
    expect(
      await page.evaluate(() =>
        [...document.fonts].some((font) => font.status === "loaded"),
      ),
    ).toBe(true);
    expect(
      await page.evaluate(() => (window as unknown as { shift: number }).shift),
    ).toBeLessThan(0.05);
  });
