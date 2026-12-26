import { expect, test } from "@playwright/test";

import updates from "../data/project-updates.json";

const project = "0xNyk/solana-pq-readiness";
const pr153 = "https://github.com/0xNyk/solana-pq-readiness/pull/153";
const pr154 = "https://github.com/0xNyk/solana-pq-readiness/pull/154";

test.describe("SolPQ project updates", () => {
  test("includes project PRs in Atom and the JSON feed", async ({
    request,
  }) => {
    const xml = await (await request.get("/pulse.xml")).text();
    const feed = await (await request.get("/pulse.json")).json();
    for (const { pr, mergedAt, href } of updates) {
      const url = "https://github.com/" + project + "/pull/" + pr;
      expect(xml).toContain(`<link rel="related" href="${url}"/>`);
      expect(feed.events).toContainEqual(
        expect.objectContaining({
          at: mergedAt,
          href,
          subject: project,
          category: "project",
          related: expect.objectContaining({ href: url }),
        }),
      );
    }
  });
  test("links a collected merge to the same commit in Pulse, JSON and Atom", async ({
    page,
    request,
  }) => {
    const sha = "bf559b8247791b8cf18eba03fac2ba25d66fba24";
    const mergeUrl = "https://github.com/" + project + "/commit/" + sha;
    const feed = await (await request.get("/pulse.json")).json();
    expect(feed.events).toContainEqual(
      expect.objectContaining({
        mergeUrl,
        related: expect.objectContaining({
          href: "https://github.com/" + project + "/pull/190",
        }),
      }),
    );
    expect(await (await request.get("/pulse.xml")).text()).toContain(
      `<link rel="related" href="${mergeUrl}"/>`,
    );
    await page.goto("/pulse/?category=project&q=" + sha);
    await expect(
      page.getByRole("searchbox", { name: "Search updates" }),
    ).toHaveValue(sha);
    await expect(
      page.getByRole("link", { name: "View commit ↗" }),
    ).toHaveAttribute("href", mergeUrl);
    await expect(page.getByRole("link", { name: "PR #190 ↗" })).toBeVisible();
  });
  test("surfaces the Vardek report and LaserStream harness with provenance", async ({
    page,
  }) => {
    await page.goto("/pulse/?category=project");
    await expect(
      page.getByRole("button", { name: "SolPQ", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");

    const updates = page.locator("#pulse-updates article");
    const sample = updates.filter({ hasText: "Vardek sample report" });
    await expect(
      sample.getByRole("button", { name: "Follow " + project }),
    ).toBeVisible();
    await expect(
      sample.locator('a[href="/#private-repo-sprint"]'),
    ).toBeVisible();
    await expect(sample.locator(`a[href="${pr153}"]`)).toBeVisible();

    const laserstream = updates.filter({ hasText: "LaserStream" });
    await expect(
      laserstream.getByRole("button", { name: "Follow " + project }),
    ).toBeVisible();
    await expect(
      laserstream.locator('a[href="/transactions/#laserstream"]'),
    ).toBeVisible();
    await expect(laserstream.locator(`a[href="${pr154}"]`)).toBeVisible();
    await laserstream.locator('a[href="/transactions/#laserstream"]').click();
    await expect(page.locator("#laserstream")).toBeInViewport();
    await expect(
      page.locator(
        'a[href="https://github.com/0xNyk/solana-pq-readiness/tree/main/replay/laserstream"]',
      ),
    ).toBeVisible();
    await page.goBack();
    await sample.locator('a[href="/#private-repo-sprint"]').click();
    await expect(
      page.locator(
        '#private-repo-sprint a[href="https://vardek.xyz/readiness/sample-report"]',
      ),
    ).toBeVisible();
  });

  test("keeps project updates inside the mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/pulse/?category=project");
    await expect(
      page.locator('#pulse-updates article[data-kind="project"]').first(),
    ).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375);
  });
});

test("archived project updates open the retained source revision", async ({
  page,
  request,
}) => {
  const commit = "a".repeat(40);
  const feed = await (await request.get("/pulse.json")).json();
  const event = feed.events.find(
    (entry: { category: string }) => entry.category === "project",
  );
  const { id, subject, title, at, category, detail, downstream } = event;
  await page.route("**/pulse-history.json", (route) =>
    route.fulfill({
      json: {
        schemaVersion: 1,
        events: [
          { id, subject, title, at, category, detail, downstream, commit },
        ],
      },
    }),
  );
  await page.goto("/pulse/?category=project&archive=1");
  await expect(
    page.getByRole("link", { name: /Source snapshot/ }),
  ).toHaveAttribute(
    "href",
    `https://github.com/${project}/blob/${commit}/data/project-updates.json`,
  );
});

test("copies the offline replay command on mobile", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/transactions/#laserstream");
  const button = page.getByRole("button", {
    name: "Copy: offline TxV2 replay",
    exact: true,
  });
  await expect(button).toBeInViewport();
  await button.click();
  await expect(
    page.getByRole("button", {
      name: "Copied: offline TxV2 replay",
      exact: true,
    }),
  ).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "cd replay/laserstream &&\nnpm ci --ignore-scripts &&\nnpm run bench:offline -- --rows",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
