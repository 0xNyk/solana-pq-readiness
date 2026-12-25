import { expect, test } from "@playwright/test";
import pq from "../data/scoreboard.json";
import projects from "../compat/projects.json";
import con from "../data/constellation.json";
import { reportPath } from "../lib/site";
import { reportPages } from "../lib/sections";

test.use({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });

for (const [path, pageInfo] of Object.entries(reportPages)) {
  test(
    path + " tracks every section and keeps the selected link visible",
    async ({ page }) => {
      await page.goto(path);
      const rail = page.getByRole("navigation", { name: "On this page" });
      const ids = Object.keys(pageInfo.sections);
      for (const id of ids) {
        await page.locator("#" + id).evaluate((node) => node.scrollIntoView());
        const link = rail.locator('[href="#' + id + '"]');
        await expect(link).toHaveAttribute("aria-current", "location");
        await expect(link).toBeInViewport({ ratio: 0.98 });
      }
    },
  );
}
test("a direct simulator link survives a mobile reload", async ({ page }) => {
  await page.goto("/transactions/#simulator");
  await expect(page.locator(".sim-mobile-size")).toBeInViewport();
  await page.reload();
  await expect(
    page.locator('.report-rail [aria-current="location"]'),
  ).toHaveAttribute("href", "#simulator");
  await expect
    .poll(() =>
      page
        .locator("#simulator")
        .evaluate(
          (el) =>
            el.getBoundingClientRect().top -
            document.querySelector(".report-rail")!.getBoundingClientRect()
              .bottom,
        ),
    )
    .toBeGreaterThanOrEqual(0);
  await page.locator('[data-preset="target"]').click();
  await expect(page.locator(".sim-mobile-size")).toContainText("exact fit");
  await page.locator(".sim-mobile-size").click();
  await expect(page.locator("#sim-result")).toBeFocused();
});
test("wide tables support both keyboard and pointer scrolling", async ({
  page,
}) => {
  await page.goto("/transactions/#wire-boundaries");
  const section = page.locator("#wire-boundaries");
  const table = section.locator(".replay-table-wrap");
  await expect(table).toHaveAttribute("tabindex", "0");
  await table.focus();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() => table.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  await section.getByRole("button", { name: "Scroll table right" }).click();
  await expect
    .poll(() => table.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(100);
  await section.getByRole("button", { name: "Scroll table left" }).click();
  await expect
    .poll(() => table.evaluate((el) => el.scrollLeft))
    .toBeLessThan(100);
});
test("PQ filters intersect with the selected source check, score and V2 status", async ({
  page,
}) => {
  await page.goto("/#repositories");
  await page.getByLabel("PQ source check").selectOption("wire_limit");
  await page.getByLabel("Evidence level").selectOption("FAIL");
  await page.getByLabel("V2 runtime status").selectOption("UNTESTED");
  const count = pq.repos.filter(
    (r) =>
      r.runtime_status === "UNTESTED" &&
      !("no_reader" in r) &&
      !("library_test" in r) &&
      r.checks.wire_limit.status === "FAIL",
  ).length;
  await expect(page.locator("#rows .row")).toHaveCount(count);
  await page.locator("#reset-repositories").click();
  await expect(page.locator("#rows .row")).toHaveCount(pq.repos.length);
  await expect(page.locator("#search-input")).toBeFocused();
});
test("section menu links to the Constellation evidence of every repository", async ({
  page,
}) => {
  expect(con.repos.map((r) => r.repo).sort()).toEqual(
    pq.repos.map((r) => r.repo).sort(),
  );
  await page.goto(reportPath("coinbase/cdp-sdk"));
  await page.getByRole("button", { name: "Sections" }).click();
  await page.locator('#sections a[href="#constellation"]').click();
  await expect(page.locator("#constellation")).toBeInViewport();
});
test("missing page offers working recovery links", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page).toHaveTitle(/Page not found/);
  await page.getByRole("link", { name: "Find a repository" }).click();
  await expect(page.locator("#search-input")).toBeInViewport();
});

test("returning to filters keeps the current category", async ({ page }) => {
  await page.goto("/#repositories");
  const filter = page.locator("#category");
  await filter.selectOption({ label: "Core SDKs & Frameworks" });
  await page.locator("#rows .row:visible").last().scrollIntoViewIfNeeded();
  const link = page.getByRole("link", { name: "Back to repository filters" });
  await expect(link).toBeInViewport();
  await link.click();
  await expect(filter).toBeInViewport();
  await expect(filter).toHaveValue("Core SDKs & Frameworks");
});

test("copies the exact verification command for each report index", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/repositories/anza-xyz/kit/");
  for (const id of ["pq-evidence", "constellation"]) {
    const area = page
      .locator("#" + id + " details")
      .filter({ hasText: "Reproduce the source check" });
    await area.locator("summary").click();
    await area.getByRole("button", { name: /^Copy: / }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(
        "python3 -m verification.replay anza-xyz/kit" +
          (id === "constellation" ? " --index constellation" : ""),
      );
  }
});

test("the Kit report separates the scored release from preview builds", async ({
  page,
}) => {
  const kit = pq.repos.find((repo) => repo.repo === "anza-xyz/kit")!;
  const proof = kit.runtime_evidence!;
  await page.goto(reportPath(kit.repo));
  const summary = page.locator(".runtime-summary");
  await expect(summary).toContainText(
    `Source ${kit.source_points}/50 · V2 8 KiB ${kit.runtime_points}/20 · 12 KiB ${kit.kib12_points}/10 · PQ runtime ${kit.pq_runtime_points}/20`,
  );
  for (const build of proof.experimental ?? []) {
    await expect(summary).toContainText(
      `Experimental ${build.version} passed ${build.passed} of ${proof.fixtures}`,
    );
  }
  await summary.locator("summary").click();
  await expect(summary.locator("li")).toHaveCount(proof.fixtures);
  for (const item of proof.outcomes) {
    await expect(
      summary.locator("li").filter({ hasText: item.transaction.slice(0, 12) }),
    ).toContainText(item.bytes.toLocaleString("en-US") + " B");
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test("project tests list every result and link from the report", async ({
  page,
}) => {
  await page.goto("/transactions/");
  const section = page.locator("#project-tests");
  const manifest = Object.keys(projects);
  await expect(section.locator("tbody tr")).toHaveCount(manifest.length);
  const passing = pq.repos
    .filter((r) => manifest.includes(r.repo) && r.runtime_status === "PASSED")
    .map((r) => r.repo);
  expect(passing.length).toBeGreaterThan(0);
  await expect(section).toContainText(
    `${passing.length} of ${manifest.length} read every V2 transaction`,
  );
  for (const repo of passing)
    await expect(
      section
        .getByRole("row")
        .filter({ has: page.getByText(repo, { exact: true }) })
        .getByRole("cell")
        .nth(1),
    ).toHaveText("Works");
  await page.goto("/repositories/solana-foundation/explorer/");
  const proof = page.locator(".runtime-summary");
  await expect(proof).toContainText("decodeWireTransaction");
  await expect(
    proof.getByRole("link", { name: "See compatibility tests" }),
  ).toHaveAttribute("href", "/transactions/#project-tests");
});
