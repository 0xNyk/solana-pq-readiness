import { expect, test } from "@playwright/test";
import type { PullRequest } from "../lib/audit";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";

const snapshots = [
  ["/", pq],
  ["/constellation/", constellation],
] as const;

function delta(pr: PullRequest) {
  return pr.impact ? pr.impact.after - pr.impact.before : null;
}

for (const [path, snapshot] of snapshots) {
  test(`${path} discovers pull requests by text and number`, async ({
    page,
  }) => {
    await page.goto(path + "#open-prs");
    const feed = page.locator("#open-prs");
    const rows = feed.locator(".pr-row");
    const search = feed.getByRole("searchbox", {
      name: "Search pull requests",
    });
    const active = snapshot.open_prs as PullRequest[];
    await expect(rows).toHaveCount(active.length);

    const target = active[0];
    const cases: [string, PullRequest[]][] = [
      [
        target.repo.toUpperCase(),
        active.filter((p) =>
          p.repo.toLowerCase().includes(target.repo.toLowerCase()),
        ),
      ],
      [
        target.title,
        active.filter((p) =>
          p.title.toLowerCase().includes(target.title.toLowerCase()),
        ),
      ],
      [
        `@${target.author}`,
        active.filter((p) =>
          p.author.toLowerCase().startsWith(target.author.toLowerCase()),
        ),
      ],
      [`#${target.number}`, active.filter((p) => p.number === target.number)],
      [`${target.repo}#${target.number}`, [target]],
    ];
    for (const [query, expected] of cases) {
      await search.fill(query);
      await expect(rows).toHaveCount(expected.length);
      expect(
        await rows.evaluateAll((items) =>
          items.map((item) => item.getAttribute("href")).sort(),
        ),
      ).toEqual(expected.map((pr) => pr.url).sort());
    }

    await expect(feed.locator(".pr-jump a")).toHaveAttribute(
      "href",
      "#pr-feed-list",
    );
    await feed.locator(".pr-jump a").click();
    await expect(feed.locator("#pr-feed-list")).toBeFocused();
    await search.fill("no-such-pull-request");
    await expect(rows).toHaveCount(0);
    await expect(feed.locator(".empty")).toBeVisible();
    await feed.getByRole("button", { name: "Reset filters" }).click();
    await expect(search).toHaveValue("");
    await expect(rows).toHaveCount(active.length);
  });

  test(`${path} filters repository point changes and resets the feed`, async ({
    page,
  }) => {
    await page.goto(path + "#open-prs");
    const feed = page.locator("#open-prs");
    const rows = feed.locator(".pr-row");
    const active = snapshot.open_prs as PullRequest[];
    const impact = feed.getByRole("combobox", {
      name: "Repository point change",
    });
    const totals = await feed.locator(".pr-history-stats").innerText();
    const expectedFor = (value: string) =>
      active.filter((pr) => {
        const points = delta(pr);
        if (value === "high") return points !== null && points >= 20;
        if (value === "positive") return points !== null && points > 0;
        if (value === "zero") return points === 0;
        if (value === "unmeasured") return points === null;
        return true;
      });

    for (const value of ["all", "high", "positive", "zero", "unmeasured"]) {
      await impact.selectOption(value);
      await expect(rows).toHaveCount(expectedFor(value).length);
    }

    const high = expectedFor("high");
    await impact.selectOption("high");
    await feed.locator('button[data-response="reviewed"]').click();
    expect(await feed.locator(".pr-history-stats").innerText()).toBe(totals);
    const reviewedHigh = high.filter((pr) => pr.maintainers.reviewed);
    await expect(rows).toHaveCount(reviewedHigh.length);
    expect(
      await rows.evaluateAll((items) =>
        items.map((item) => item.getAttribute("href")).sort(),
      ),
    ).toEqual(reviewedHigh.map((pr) => pr.url).sort());

    await feed.getByRole("button", { name: "Reset filters" }).click();
    await expect(rows).toHaveCount(active.length);
    await expect(
      feed.getByRole("button", { name: /^Active\s/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(feed.locator('button[data-response="all"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(impact).toHaveValue("all");
  });
}
