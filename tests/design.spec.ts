import { expect, test } from "@playwright/test";
import { reportPages } from "../lib/sections";

test("enlarged type keeps every report reachable through Sections", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/interop/");
  await page.addStyleTag({ content: "html {font-size: 200%}" });
  await expect(
    page.getByRole("navigation", { name: "Reports", exact: true }),
  ).toBeHidden();
  await page.getByRole("button", { name: "Sections", exact: true }).click();
  const menu = page.locator("#sections");
  await expect(menu).toBeVisible();
  for (const path of Object.keys(reportPages))
    await expect(menu.locator('a[href="' + path + '"]').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    1440,
  );
});
test("compact launcher keeps actions readable and keyboard focus visible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  await page.goto("/");
  const start = page.locator("#start");
  await start.locator("input").focus();
  await page.keyboard.press("Tab");
  const link = start.locator("a").first();
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS("outline-style", "solid");
  await expect(link).toHaveCSS("transition-duration", "0s");
  for (const a of await start.locator("a:visible").all()) {
    const box = await a.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  }
});
