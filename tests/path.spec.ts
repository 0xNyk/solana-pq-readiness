import { expect, test } from "@playwright/test";
import results from "../compat/results.json";
import wires from "../compat/wires.json";
import snapshot from "../data/scoreboard.json";
import { support, type Repository } from "../lib/audit";
import {
  agentPrompt,
  pathToMax,
  previews,
  readOnly,
  rescoreUrl,
} from "../lib/path";
import { reportPath } from "../lib/site";

const repos = snapshot.repos as unknown as Repository[];

test("the steps of every repository add up to its maximum", () => {
  for (const repo of repos) {
    const { steps, max, capped } = pathToMax(repo);
    const total = steps.reduce((sum, step) => sum + step.gain, repo.score);
    expect(total, repo.repo).toBe(max);
    for (const step of steps) {
      if (step.key === "v2-read")
        expect(step.gain, repo.repo).toBeGreaterThanOrEqual(0);
      else expect(step.gain, repo.repo).toBeGreaterThan(0);
      expect(step.detail, repo.repo).toMatch(/\.$/);
    }
    if (capped) expect(steps[0].key).toMatch(/^v2/);
    expect(agentPrompt(repo)).toContain(repo.repo.toLowerCase());
  }
});

test("offers no V2 points for a function that can only read", () => {
  const format = new Map(
    wires.map((w) => [w.transaction, w.format] as [string, string]),
  );
  const found = repos.flatMap(({ runtime_evidence: t }) =>
    t &&
    results.projects.some(
      (r) =>
        r.sdk === t.package &&
        r.version === t.version &&
        format.get(r.transaction) === "legacy" &&
        r.result === "read only",
    )
      ? [t.package]
      : [],
  );
  expect(found.sort()).toEqual([...readOnly].sort());
});

// The home page counts possible blockers among the projects that never read a transaction.
test("only projects without a reader have an open question", () => {
  for (const repo of repos)
    if (support(repo).pq.answer === "BLOCKED")
      expect(repo.no_reader, repo.repo).toBeTruthy();
});

// The developer guide says so in plain text. Change it when this fails.
test("no stable library release reads V2 yet", () => {
  for (const { library_test: library } of repos)
    expect(library?.passed ?? 0).toBe(0);
  for (const repo of ["anza-xyz/kit", "solana-foundation/solana-web3.js"])
    expect(repos.find((r) => r.repo === repo)!.runtime_evidence!.passed).toBe(
      0,
    );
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
    path.getByRole("link", { name: "Ask for a new score on GitHub" }),
  ).toHaveAttribute("href", rescoreUrl(kit));
  await path.getByText("Copy these steps").click();
  await expect(
    path.getByRole("group", { name: "Prompt for your coding agent" }),
  ).toContainText("Never rename, move or hide code");
  await page.setViewportSize({ width: 390, height: 800 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  const sourceFull = repos.find((r) => r.source_points === 50 && r.no_reader)!;
  await page.goto(reportPath(sourceFull.repo));
  await expect(
    page.getByRole("heading", { name: "How to get from 50 to 100" }),
  ).toBeVisible();

  const explorer = repos.find((r) => r.repo === "solana-foundation/explorer")!;
  await page.goto(reportPath(explorer.repo));
  await expect(
    page.getByRole("heading", {
      name: `How to get from ${explorer.score} to 100`,
    }),
  ).toBeVisible();
});
