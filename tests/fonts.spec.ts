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
    await expect.poll(() => fonts).toBeGreaterThan(0);
    await page.waitForTimeout(1200); // past the delay, when a swap would move the text
    expect(
      await page.evaluate(() => (window as unknown as { shift: number }).shift),
    ).toBeLessThan(0.02);
  });

test("uses the site fonts on the second page", async ({ page }) => {
  await page.goto("/developers/");
  await page.evaluate(() => document.fonts.ready);
  await page.goto("/research/");
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument");
  for (const [selector, expected] of [
    ["h1", /^Geist$/],
    [".summary-row b", /^Geist Mono$/],
  ] as const) {
    const { nodeId } = await client.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector,
    });
    const { fonts } = await client.send("CSS.getPlatformFontsForNode", {
      nodeId,
    });
    expect(fonts.map((font) => font.familyName).join()).toMatch(expected);
  }
});
