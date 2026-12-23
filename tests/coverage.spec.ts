import { expect, test } from "@playwright/test";
import manifest from "../data/benchmarks.json";
import coverage from "../data/clients.json";
import { reportPath } from "../lib/site";

test("every registered validator client is listed with its report or a reason", async ({
  page,
}) => {
  await page.goto("/ecosystem/#validator-clients");
  const rows = page.locator("#validator-clients tbody tr");
  await expect(rows).toHaveCount(coverage.clients.length);
  for (const [i, client] of coverage.clients.entries()) {
    const row = rows.nth(i);
    await expect(row).toContainText(client.name);
    if (!client.index.length) await expect(row).toContainText(client.note);
    for (const repo of client.index)
      await expect(row.locator(`a[href="${reportPath(repo)}"]`)).toHaveCount(1);
  }
});

test("benchmarks link to pinned raw files and name their gaps", async ({
  page,
}) => {
  await page.goto("/research/#benchmark-index");
  const section = page.locator("#benchmark-index");
  await expect(section.locator("tbody")).toHaveCount(
    manifest.benchmarks.length,
  );
  for (const [i, benchmark] of manifest.benchmarks.entries()) {
    const group = section.locator("tbody").nth(i);
    await expect(group.locator("tr")).toHaveCount(benchmark.figures.length + 1);
    for (const raw of benchmark.raw)
      await expect(
        group.locator(
          `a[href="https://github.com/${raw.repo}/blob/${raw.commit}/${raw.file}"]`,
        ),
      ).toHaveCount(1);
    if (benchmark.section)
      for (const figure of benchmark.figures)
        await expect(page.locator("#" + benchmark.section)).toContainText(
          figure.value,
        );
  }
  for (const gap of manifest.gaps)
    await expect(section).toContainText(gap.missing);
});
