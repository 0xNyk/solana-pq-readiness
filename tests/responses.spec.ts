import { expect, test } from "@playwright/test";
import type { PullRequest } from "../lib/audit";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";

for (const [path, snapshot] of [
  ["/", pq],
  ["/constellation/", constellation],
] as const) {
  test(`${path} shows outcomes, measured changes and repository responses`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path + "#open-prs");
    const feed = page.locator("#open-prs");
    const filters = feed.locator(".pr-state-filters");
    const all: PullRequest[] = [...snapshot.open_prs, ...snapshot.closed_prs];
    const resolved = snapshot.closed_prs;
    const merged = resolved.filter((p) => p.status === "MERGED");
    const stats = feed.locator(".pr-history-stats");
    await expect(stats).toContainText(
      Math.round((100 * merged.length) / resolved.length) + "%",
    );
    const gains = new Map<string, number>();
    const landed = new Map<string, number>();
    for (const p of all) {
      if (!p.impact) continue;
      const delta = p.impact.after - p.impact.before;
      expect(p.impact.result_sha).toBe(p.merge_sha);
      if (p.status === "MERGED")
        landed.set(p.repo + p.impact.result_sha, delta);
      else {
        expect(p.status).not.toBe("CLOSED");
        const baseline = snapshot.repos.find((r) => r.repo === p.repo)!;
        expect(p.impact.base_sha).toBe(baseline.head_sha);
        expect(p.impact.before).toBe(baseline.score);
        gains.set(p.repo, Math.max(gains.get(p.repo) ?? 0, delta));
      }
    }
    const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
    const projected =
      (total(snapshot.repos.map((r) => r.score)) + total([...gains.values()])) /
      snapshot.repos.length;
    if (total([...gains.values()]) > 0) {
      await expect(feed.locator(".pr-measurement-note")).toContainText(
        projected.toFixed(1),
      );
    }
    await expect(stats.locator("strong").nth(3)).toContainText(
      String(total([...gains.values()])),
    );
    await expect(stats.locator("strong").nth(2)).toContainText(
      String(total([...landed.values()])),
    );
    await feed.getByRole("button", { name: "Hide drafts" }).click();
    for (const state of [
      "Draft",
      "Open",
      "Merged",
      "Closed",
      "All",
      "Active",
    ]) {
      const expected = all.filter(
        (p) =>
          state === "All" ||
          (state === "Active"
            ? !p.closed_at
            : p.status === state.toUpperCase()),
      );
      const button = filters.getByRole("button", {
        name: new RegExp("^" + state + "\\s"),
      });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(feed.locator(".pr-row")).toHaveCount(expected.length);
      expect(
        await feed
          .locator(".pr-row")
          .evaluateAll((rows) =>
            rows.map((r) => r.getAttribute("href")).sort(),
          ),
      ).toEqual(expected.map((p) => p.url).sort());
      if (state === "Merged" || state === "Closed") {
        for (const pr of expected) {
          const row = feed.locator(`a[href="${pr.url}"]`);
          await expect(row.locator(".pr-status")).toHaveText(pr.status);
          await expect(row).toContainText(pr.closed_at!.slice(0, 10));
          if (pr.impact)
            await expect(row).toContainText(
              `${pr.impact.before} → ${pr.impact.after}`,
            );
        }
      }
    }
    const repos = feed.locator(".pr-repo-responses");
    await repos.locator("summary").click();
    for (const repo of new Set(all.map((p) => p.repo)))
      await expect(repos).toContainText(repo);
    expect(await feed.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
  });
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
      const split = feed.locator(".pr-response-split");
      await expect(split).toContainText(`${reviews.length} open with review`);
      await expect(split).toContainText(`${comments.length} comments only`);
      await expect(split).toContainText(`${silent.length} open with silence`);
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
      await feed.getByRole("button", { name: /^7-29 days/ }).click();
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
    await feed.getByText("How contribution data is counted").click();
    await expect(feed.locator("details p").first()).toBeVisible();
  });
}

test("measures reviewed PRs from the latest response, including later comments", async ({
  page,
}) => {
  await page.goto("/#open-prs");
  const feed = page.locator("#open-prs");
  await feed.locator('button[data-response="reviewed"]').click();
  await feed.getByRole("button", { name: /^0-1 days/ }).click();
  const recent = pq.open_prs.filter(
    (p) =>
      p.maintainers.reviewed &&
      (p.maintainers.days_since_response ?? Infinity) < 2,
  );
  await expect(feed.locator(".pr-row")).toHaveCount(recent.length);
  for (const p of recent) {
    const row = feed.locator(`a[href="${p.url}"]`);
    await expect(row).toContainText("since last maintainer response");
    await expect(row.locator("time")).toHaveAttribute(
      "datetime",
      p.maintainers.last_response_at!,
    );
  }
  await feed.locator('button[data-response="silent"]').click();
  await expect(feed.locator(".pr-row").first()).toContainText("silent");
});
