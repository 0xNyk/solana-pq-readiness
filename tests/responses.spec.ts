import { expect, test } from "@playwright/test";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";

for (const [path, snapshot] of [
  ["/", pq],
  ["/constellation/", constellation],
] as const) {
  test(`${path} filters tracked PRs by response, age and draft status`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path + "#open-prs");
    const feed = page.locator("#open-prs");
    const rows = feed.locator(".pr-row");
    const prs = snapshot.open_prs;
    await expect(feed).toContainText("Open PRs add zero points");
    await expect(rows).toHaveCount(prs.length);
    expect(await feed.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    for (const [label, group] of [
      ["Maintainers", "maintainers"],
      ["All people", "all_respondents"],
    ] as const) {
      await feed.getByRole("button", { name: label, exact: true }).click();
      const reviews = prs.filter((p) => p[group].reviewed);
      const comments = prs.filter(
        (p) => !p[group].reviewed && p[group].last_response_at,
      );
      const silent = prs.filter((p) => !p[group].last_response_at);
      for (const [key, expected] of [
        ["reviewed", reviews],
        ["commented", comments],
        ["silent", silent],
      ] as const) {
        const button = feed.locator(`button[data-response="${key}"]`);
        await expect(button.locator("strong")).toHaveText(
          String(expected.length),
        );
        await button.click();
        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect(rows).toHaveCount(expected.length);
        const keys = await rows.evaluateAll((nodes) =>
          nodes.map((n) => n.getAttribute("href")).sort(),
        );
        expect(keys).toEqual(expected.map((p) => p.url).sort());
        if (!expected.length)
          await expect(feed.locator(".empty")).toBeVisible();
      }
      await expect(feed.locator("#pr-age-label")).toHaveText("Days open");
      await feed.getByRole("button", { name: /^7–29 days/ }).click();
      await expect(rows).toHaveCount(
        silent.filter((p) => p.days_open >= 7 && p.days_open < 30).length,
      );
      await feed.locator('button[data-response="all"]').click();
    }
    await feed.getByRole("button", { name: "Hide drafts" }).click();
    await expect(rows).toHaveCount(
      prs.filter((p) => p.status !== "DRAFT").length,
    );
    await expect(feed.locator(".pr-status.is-draft")).toHaveCount(0);
    await feed.locator("summary").click();
    await expect(feed.locator("details p").first()).toBeVisible();
  });
}

test("measures reviewed PRs from the latest response, including later comments", async ({
  page,
}) => {
  await page.goto("/#open-prs");
  const feed = page.locator("#open-prs");
  await feed.locator('button[data-response="reviewed"]').click();
  await feed.getByRole("button", { name: /^0–1 days/ }).click();
  const recent = pq.open_prs.filter(
    (p) =>
      p.maintainers.reviewed &&
      (p.maintainers.days_since_response ?? Infinity) < 2,
  );
  await expect(feed.locator(".pr-row")).toHaveCount(recent.length);
  for (const p of recent) {
    await expect(feed.locator(`a[href="${p.url}"] time`)).toHaveAttribute(
      "datetime",
      p.maintainers.last_response_at!,
    );
  }
});
