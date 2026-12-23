import { expect, test } from "@playwright/test";
import type { Repository } from "../lib/audit";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import { readFile } from "node:fs/promises";

const checks = [
  "fee_efficiency",
  "dynamic_compute",
  "expiry_retry",
  "routing",
  "bundle_ordering",
] as const;

function reportPath(repo: string): string {
  const [owner, name] = repo.split("/");
  return `/repositories/${owner.toLowerCase()}/${name.toLowerCase()}/`;
}

test.describe("Constellation readiness dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/constellation/");
  });

  test("publishes a separate proposal-based score for every repository", async ({
    page,
    request,
  }) => {
    await expect(
      page.getByRole("heading", { name: /Constellation Readiness/i }),
    ).toBeVisible();
    await expect(page.locator("#repo-count")).toHaveText(
      String(constellation.repos.length),
    );
    const scored = new Set(pq.repos.map((r) => r.repo));
    expect(constellation.repos.filter((r) => !scored.has(r.repo))).toEqual([]);
    expect(constellation.repos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          repo: "anza-xyz/kit",
          head_sha: expect.any(String),
        }),
      ]),
    );
    for (const repo of constellation.repos) {
      expect(repo.score).toBe(
        checks.reduce((total, key) => total + repo.checks[key].points, 0),
      );
      expect(repo.checks).toEqual(
        expect.objectContaining(
          Object.fromEntries(
            checks.map((key) => [
              key,
              expect.objectContaining({
                status: expect.stringMatching(/^(PASS|PARTIAL|UNOBSERVED)$/),
                points: expect.any(Number),
                evidence: expect.any(Array),
              }),
            ]),
          ),
        ),
      );
    }
    const response = await request.get("/constellation.json");
    expect(response.ok()).toBeTruthy();
    const { open_prs, closed_prs, open_prs_updated_at, ...published } =
      constellation;
    expect(await response.json()).toEqual(published);
  });

  test("filters, sorts, expands evidence, and exports only Constellation rows", async ({
    page,
  }) => {
    await page.locator("#search-input").fill("marginfi TS SDK");
    await expect(page.locator("#repo-count")).toHaveText("1");
    const row = page.locator("#rows button.row").first();
    await row.click();
    await expect(page.locator("#rows .details")).toContainText(
      "marginfi TS SDK",
    );
    await expect(page.locator("#rows .check")).toHaveCount(5);
    await page.locator("#search-input").fill("");
    await page.locator("#sort").selectOption("high");
    await expect(page.locator("#rows .score").first()).toContainText(/\/100/);
    await page.locator("#search-input").fill("marginfi TS SDK");
    await expect(page.locator("#repo-count")).toHaveText("1");
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#export").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(
      "solana-constellation-readiness.csv",
    );
    const csv = await readFile((await download.path())!, "utf8");
    expect(csv.trim().split(/\r?\n/)).toHaveLength(2);
    expect(csv).toContain("Fee efficiency");
    expect(csv).toContain("marginfi TS SDK");
    expect(csv).not.toContain("Off-curve ATA");
  });

  test("switches between the independent indexes", async ({ page }) => {
    await page.goto("/");
    const links = page.getByRole("navigation", { name: "Readiness indexes" });
    await links.getByRole("link", { name: /Constellation/ }).click();
    await expect(page).toHaveURL(/\/constellation\/$/);
    await links.getByRole("link", { name: /Post-quantum/ }).click();
    await expect(page).toHaveURL("/");
  });

  test("keeps proposal-based checks usable on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await expect(page.locator("#rows button.row").first()).toBeVisible();
    await page.locator("#methodology-btn").click();
    await expect(page.locator("#info")).toContainText(
      /proposal-based|New Constellation/i,
    );
  });

  test("links every row to its repository report and keeps evidence pinned", async ({
    page,
  }) => {
    const repo = constellation.repos[0];
    await expect(
      page.locator(
        `a.report-link[href="${reportPath(repo.repo)}#constellation"]`,
      ),
    ).toHaveCount(1);
    await page.locator("#search-input").fill(repo.repo);
    await page.locator("#rows button.row").click();
    for (const check of checks) {
      await expect(
        page.locator("#rows .check").nth(checks.indexOf(check)),
      ).toContainText(new RegExp(check.replaceAll("_", ".*"), "i"));
    }
    const evidence = repo.checks[checks[0]].evidence[0];
    if (evidence) {
      await expect(
        page.locator("#rows .evidence-link").first(),
      ).toHaveAttribute("href", new RegExp(`/blob/${repo.head_sha}/`));
    }
  });
});

test("both dashboards disclose any unavailable upstream revisions", async ({
  page,
}) => {
  for (const [url, snapshot] of [
    ["/", pq],
    ["/constellation/", constellation],
  ] as const) {
    await page.goto(url);
    const repositories: Repository[] = snapshot.repos;
    const notes = repositories.filter((row) => row.source_note);
    await expect(page.locator(".source-note")).toHaveCount(notes.length);
    for (const row of notes) {
      await expect(
        page.locator(".source-note").filter({ hasText: row.name }),
      ).toContainText(row.source_note!);
      await page.locator("#search-input").fill(row.repo);
      await page.locator("#rows button.row").first().click();
      await expect(page.locator("#rows .details")).toContainText(
        row.source_note!,
      );
    }
  }
});

test("filters source evidence by Constellation check and match level", async ({
  page,
}) => {
  await page.goto("/constellation/");
  await page
    .getByLabel("Constellation check", { exact: true })
    .selectOption("dynamic_compute");
  for (const status of ["PARTIAL", "UNOBSERVED", "PASS"]) {
    await page
      .getByLabel("Evidence level", { exact: true })
      .selectOption(status);
    const expected = constellation.repos.filter(
      (r) => r.checks.dynamic_compute.status === status,
    );
    await expect(page.locator("#repo-count")).toHaveText(
      String(expected.length),
    );
    await expect(page.locator("#rows .row")).toHaveCount(expected.length);
  }
  await page.locator("#reset-repositories").click();
  await expect(page.locator("#repo-count")).toHaveText(
    String(constellation.repos.length),
  );
});
