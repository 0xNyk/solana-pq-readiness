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
  await page.locator('.track-tabs button[data-track="source"]').click();
  await expect(
    page.locator("#rows .row").filter({ hasText: "codama-idl/codama" }),
  ).toHaveAccessibleName(/Post-quantum: Doesn’t apply/);
  await page.locator("#search-input").fill("address-lookup-table");
  await expect(page.locator("#rows .answer").first()).toBeVisible();
});

const reportPaths = [
  "/roadmap/",
  "/transactions/",
  "/ecosystem/",
  "/research/",
];

for (const path of reportPaths) {
  test(`${path} never squeezes row names or labels`, async ({ page }) => {
    await page.goto(path);
    await expect(
      page.locator('.replay-table-wrap[role="group"]').first(),
    ).toBeVisible();
    const narrow = await page
      .locator(".replay-table-wrap tr > :first-child")
      .evaluateAll((cells) =>
        cells
          .filter(
            (c) => c.getClientRects().length && c.textContent!.length > 12,
          )
          .filter(
            (c) =>
              c.getBoundingClientRect().width < 75 ||
              c.scrollWidth > c.clientWidth + 1,
          )
          .map((c) => c.textContent),
      );
    expect(narrow).toEqual([]);
  });
}

for (const path of reportPaths) {
  test(`${path} keeps only the names in view while tables scroll`, async ({
    page,
  }) => {
    await page.goto(path);
    const wide = page.locator('.replay-table-wrap[role="group"]');
    await expect(wide.first()).toBeVisible();
    const problems = await wide.evaluateAll((boxes) =>
      boxes.flatMap((box, i) => {
        const cells = [...box.querySelectorAll("tr > :first-child")].filter(
          (c) => c.getClientRects().length && !c.hasAttribute("colspan"),
        );
        const left = (c: Element) => c.getBoundingClientRect().left;
        const edge = left(box);
        const start = cells.map(left);
        box.scrollLeft = 80;
        const moved = box.scrollLeft;
        return cells.flatMap((c, j) => {
          const name = start[j] - edge < 5;
          const shift = start[j] - left(c);
          const good = name ? Math.abs(shift) < 2 : Math.abs(shift - moved) < 2;
          return good ? [] : [`table ${i}: ${c.textContent}`];
        });
      }),
    );
    expect(problems).toEqual([]);
  });
}
