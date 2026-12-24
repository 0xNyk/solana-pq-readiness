import { expect, test } from "@playwright/test";
import snapshot from "../data/scoreboard.json";

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

for (const path of ["/", "/constellation/"]) {
  test(`${path} opens with 20 rows and shows the rest on request`, async ({
    page,
  }) => {
    await page.goto(path);
    const rows = page.locator("#rows .row");
    const more = page.getByRole("button", { name: /^Show all \d+ repos/ });
    await expect(rows).toHaveCount(snapshot.repos.length);
    await expect(rows.nth(19)).toBeVisible();
    await expect(rows.nth(20)).toBeHidden();
    await more.click();
    await expect(more).toHaveCount(0);
    await expect(rows.last()).toBeVisible();
    await expect(rows.nth(20)).toBeFocused();
  });
}

test("a wide screen shows every row at once", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(page.locator("#rows .row").last()).toBeVisible();
  await expect(page.locator(".show-all")).toBeHidden();
});

test("answers that do not apply stay readable on a phone", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.locator("#rows .row").filter({ hasText: "codama-idl/codama" }),
  ).toHaveAccessibleName(/Post-quantum: Doesn’t apply/);
  await page.locator("#search-input").fill("address-lookup-table");
  await expect(page.locator("#rows .answer").first()).toBeVisible();
});

for (const path of ["/transactions/", "/ecosystem/", "/research/"]) {
  test(`${path} never squeezes row names or labels`, async ({ page }) => {
    await page.goto(path);
    const narrow = await page
      .locator(".replay-table tr > :first-child")
      .evaluateAll((cells) =>
        cells
          .filter((c) => c.getClientRects().length && c.textContent!.length > 6)
          .filter((c) => c.getBoundingClientRect().width < 75)
          .map((c) => c.textContent),
      );
    expect(narrow).toEqual([]);
  });
}

test("wide tables keep the first column in view", async ({ page }) => {
  await page.goto("/transactions/");
  const box = page.locator('.replay-table-wrap[role="group"]').first();
  const name = box.locator("tbody tr > :first-child").first();
  await name.scrollIntoViewIfNeeded();
  const before = (await name.boundingBox())!.x;
  await box.evaluate((e) => (e.scrollLeft = 100));
  await expect.poll(() => box.evaluate((e) => e.scrollLeft)).toBe(100);
  expect(Math.abs((await name.boundingBox())!.x - before)).toBeLessThan(2);
});
