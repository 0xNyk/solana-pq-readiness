import { expect, test } from "@playwright/test";
import snapshot from "../data/scoreboard.json";
import type { Repository } from "../lib/audit";
import { agentPrompt, pathToMax, previews, rescoreUrl } from "../lib/path";
import { reportPath } from "../lib/site";

const repos = snapshot.repos as unknown as Repository[];

test("the steps of every repository add up to its maximum", () => {
  for (const repo of repos) {
    const { steps, max, capped } = pathToMax(repo);
    const total = steps.reduce((sum, step) => sum + step.gain, repo.score);
    expect(total, repo.repo).toBe(max);
    for (const step of steps) {
      expect(step.gain, repo.repo).toBeGreaterThan(0);
      expect(step.detail, repo.repo).toMatch(/\.$/);
    }
    if (capped) expect(steps[0].key).toBe("v2");
    expect(agentPrompt(repo)).toContain(repo.repo.toLowerCase());
  }
});

test("names only preview builds that passed every V2 fixture", () => {
  const passed = repos.flatMap(({ runtime_evidence: t }) =>
    (t?.experimental ?? [])
      .filter((b) => b.passed === t!.fixtures)
      .map((b) => [t!.package, b.version]),
  );
  expect(Object.fromEntries(passed)).toEqual(previews);
});

test("a report shows what is left, what it is worth and how to be rescored", async ({
  page,
}) => {
  const kit = repos.find((r) => r.repo === "anza-xyz/kit")!;
  await page.goto(reportPath(kit.repo));
  const heading = page.getByRole("heading", {
    name: `How to get from ${kit.score} to 100`,
  });
  await expect(heading).toBeVisible();
  const path = heading.locator("..");
  await expect(path.locator("li")).toHaveCount(pathToMax(kit).steps.length);
  await expect(path.locator("li").first()).toContainText("V2");
  await expect(
    path.getByRole("link", { name: "Ask for a new score" }),
  ).toHaveAttribute("href", rescoreUrl(kit));
  await path.getByText("Copy these steps").click();
  await expect(
    path.getByRole("group", { name: "Prompt for your coding agent" }),
  ).toContainText("Never rename, move or hide code");
  await page.setViewportSize({ width: 390, height: 800 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  const full = repos.find((r) => r.score === r.max_score && r.no_reader)!;
  await page.goto(reportPath(full.repo));
  await expect(
    page.getByRole("heading", { name: "70/70 reached" }),
  ).toBeVisible();
});
