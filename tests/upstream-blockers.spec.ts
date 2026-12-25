import { expect, test } from "@playwright/test";
import scoreboard from "../data/scoreboard.json";
import { computeUpstreamBlockers, upstreamBlockers } from "../lib/blockers";
import { reportPath } from "../lib/site";

test("lib/blockers computes exact counts with zero double-counting", () => {
  const directFailed = scoreboard.repos.filter(
    (r) => !("no_reader" in r) && r.runtime_status === "FAILED",
  );
  const downstreamBlocked = scoreboard.repos.filter(
    (r) =>
      !("no_reader" in r) &&
      r.runtime_status !== "FAILED" &&
      "library_test" in r &&
      r.library_test?.passed === 0 &&
      (r.library_test?.fixtures ?? 0) >= 4,
  );

  expect(upstreamBlockers.totalDirectFailed).toBe(directFailed.length);
  expect(upstreamBlockers.totalDownstreamBlocked).toBe(
    downstreamBlocked.length,
  );
  expect(upstreamBlockers.totalBlockedRepos).toBe(
    directFailed.length + downstreamBlocked.length,
  );

  // Sum of every family equals totalBlockedRepos and totalHiddenSourcePoints (zero double-counting).
  const sumBlocked = upstreamBlockers.families.reduce(
    (s, f) => s + f.totalBlocked,
    0,
  );
  const sumHidden = upstreamBlockers.families.reduce(
    (s, f) => s + f.hiddenSourcePoints,
    0,
  );
  expect(sumBlocked).toBe(upstreamBlockers.totalBlockedRepos);
  expect(sumHidden).toBe(upstreamBlockers.totalHiddenSourcePoints);

  // Top shared families include both @solana/web3.js and @solana/kit with their 8,193 B cliffs.
  const web3 = upstreamBlockers.sharedFamilies.find(
    (f) => f.key === "@solana/web3.js",
  );
  const kit = upstreamBlockers.sharedFamilies.find(
    (f) => f.key === "@solana/kit",
  );
  expect(web3).toBeTruthy();
  expect(kit).toBeTruthy();
  expect(web3!.previewCliff?.firstFailBytes).toBe(8193);
  expect(kit!.previewCliff?.firstFailBytes).toBe(8193);
  expect(upstreamBlockers.v1LockedRepos.length).toBeGreaterThan(0);

  // Every v1-locked repo is in the blocked reader set (never no_reader or PASSED).
  const blockedSlugs = new Set([
    ...directFailed.map((r) => r.repo.toLowerCase()),
    ...downstreamBlocked.map((r) => r.repo.toLowerCase()),
  ]);
  for (const locked of upstreamBlockers.v1LockedRepos) {
    expect(blockedSlugs.has(locked.repo.toLowerCase())).toBe(true);
  }

  // Pure function is deterministic.
  expect(computeUpstreamBlockers()).toEqual(upstreamBlockers);
});

test("/ecosystem/#upstream-blockers renders live leaderboard, 8,193 B cliff, links and mobile layout", async ({
  page,
}) => {
  await page.goto("/ecosystem/#upstream-blockers");
  const section = page.locator("#upstream-blockers");
  await expect(section).toBeVisible();
  await expect(section.locator("h2")).toHaveText(
    "Which upstream libraries block the most repositories?",
  );

  // Verify live counts match lib/blockers.ts / scoreboard.json.
  await expect(section).toContainText(
    `${upstreamBlockers.topUpstreamsBlockedRepos} of ${upstreamBlockers.totalBlockedRepos} blocked`,
  );
  await expect(section).toContainText(
    `reveals ${upstreamBlockers.topUpstreamsHiddenSourcePoints} of the ${upstreamBlockers.totalHiddenSourcePoints}`,
  );
  await expect(section).toContainText(
    `+${upstreamBlockers.totalHiddenSourcePoints}`,
  );
  await expect(section).toContainText("@solana/web3.js");
  await expect(section).toContainText("@solana/kit");
  await expect(section).toContainText("8,193 B");

  // Verify cliff builds derived from upstreamBlockers.previewCliffList appear and link to /transactions/#wire-boundaries.
  for (const cliff of upstreamBlockers.previewCliffList) {
    await expect(section).toContainText(cliff.version);
  }
  if (upstreamBlockers.previewCliffList.length > 0) {
    await expect(
      section.locator('a[href="/transactions/#wire-boundaries"]'),
    ).toBeVisible();
  }

  // Verify upstream and downstream repository report links exist.
  await expect(
    section.locator(`a[href="${reportPath("anza-xyz/kit")}"]`).first(),
  ).toBeVisible();
  await expect(
    section
      .locator(`a[href="${reportPath("solana-foundation/solana-web3.js")}"]`)
      .first(),
  ).toBeVisible();

  // Verify explicit v1-locked repos callout renders and expands via <details><summary>.
  await expect(section).toContainText(
    `Explicit v1 / legacy protocol & RPC locks (${upstreamBlockers.v1LockedRepos.length})`,
  );
  if (upstreamBlockers.v1LockedRepos.length > 5) {
    const summary = section.locator("details summary");
    await expect(summary).toBeVisible();
    const extraRepo = upstreamBlockers.v1LockedRepos[5];
    const extraLink = section
      .locator(`details a[href="${extraRepo.href}"]`)
      .first();
    await expect(extraLink).toBeHidden();
    await summary.click();
    await expect(extraLink).toBeVisible();
  }

  // Zero horizontal overflow at 320px and 375px.
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 812 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("home page scoring explainer links to /ecosystem/#upstream-blockers", async ({
  page,
}) => {
  await page.goto("/#scoring");
  const link = page.locator(
    '.pq-scoring-links a[href="/ecosystem/#upstream-blockers"]',
  );
  await expect(link).toBeVisible();
});
