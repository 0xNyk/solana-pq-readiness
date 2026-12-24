import { expect, test } from "@playwright/test";
import snapshot from "../data/scoreboard.json";
import { checked, past, planned, upgrades } from "../lib/roadmap";

test("the roadmap separates what happened from what is planned", async ({
  page,
}) => {
  await page.goto("/roadmap/");
  const lists = page.locator("#roadmap-timeline ol");
  await expect(lists.nth(0).locator("li")).toHaveCount(past.length);
  await expect(lists.nth(1).locator("li")).toHaveCount(planned.length);
  await expect(lists.nth(0)).not.toContainText("Planned");
  for (const text of await lists.nth(1).locator("li").allTextContents())
    expect(text).toContain("Planned");
  await expect(page.locator("#roadmap-timeline")).toContainText(checked);
  // The page says that no upgrade is active on mainnet.
  await expect(
    page.locator("#upgrade-progress tbody").first().locator("tr"),
  ).toHaveCount(upgrades.length);
  for (const { name, steps } of upgrades)
    expect(steps.at(-1)!.text, name).toBe("Off");
});

test("the roadmap counts V2 readers from the published index", async ({
  page,
}) => {
  const { PASSED, PARTIAL, FAILED } = snapshot.runtime_counts;
  await page.goto("/roadmap/");
  await expect(page.locator("#pq-roadmap")).toContainText(
    `tested ${PASSED + PARTIAL + FAILED} projects that read transactions, and ${PASSED} of them`,
  );
});

test("old roadmap links in the research page reach the new page", async ({
  page,
}) => {
  await page.goto("/research/#pq-roadmap");
  await expect(page).toHaveURL("/roadmap/#pq-roadmap");
});
