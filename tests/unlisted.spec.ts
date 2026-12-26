import { expect, test } from "@playwright/test";

import { readFile } from "node:fs/promises";
import { repositorySlug } from "../lib/repository";

const customRepository = "https://github.com/example/pq-reader.git";
const customSlug = "example/pq-reader";

test("the CI generator accepts an unlisted GitHub repository", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/developers/?repo=anza-xyz/kit#ci-check");
  const ci = page.locator("#ci-check");

  await ci.getByRole("button", { name: /unlisted repository/i }).click();
  const input = ci.getByRole("textbox", { name: /owner\/repository/i });
  await expect(input).toBeFocused();
  await expect(input).toBeInViewport();
  await input.fill(customRepository);
  await expect(input).toBeInViewport();
  await expect(page.locator("#local-check")).not.toContainText(
    "solpq.py report",
  );
  await expect(page.locator("#local-check")).toContainText("origin/HEAD");
  await expect(page.locator("#agent-setup")).not.toContainText(
    "Published report",
  );
  await expect(page.locator("#agent-setup")).toContainText(
    "--repo example/pq-reader",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await expect(input).toHaveValue(customRepository);
  await expect(
    ci.getByRole("combobox", { name: "Index", exact: true }),
  ).toHaveValue("pq");
  await expect(ci.getByRole("group", { name: "Workflow file" })).toContainText(
    `REPO: '${customSlug}'`,
  );
  await expect(ci.getByRole("group", { name: "Workflow file" })).toContainText(
    '--repo "$REPO" --index pq',
  );
  await expect(ci).not.toContainText("Published report");
  await expect(ci.getByRole("link", { name: /open report/i })).toHaveCount(0);
  await expect(page).toHaveURL(/developers\/.*#ci-check$/);
  expect(new URL(page.url()).searchParams.get("repo")).not.toBe(customSlug);
});

test("an unlisted repository can switch indexes and download the exact preview", async ({
  page,
}) => {
  await page.goto("/developers/#ci-check");
  const ci = page.locator("#ci-check");
  await ci.getByRole("button", { name: /unlisted repository/i }).click();
  await ci
    .getByRole("textbox", { name: /owner\/repository/i })
    .fill(customSlug);
  await ci
    .getByRole("combobox", { name: "Index", exact: true })
    .selectOption("constellation");

  const workflow = ci.getByRole("group", { name: "Workflow file" });
  await expect(workflow).toContainText("--index constellation");
  await expect(workflow).toContainText(`REPO: '${customSlug}'`);
  const preview = await workflow.textContent();
  expect(preview).toBeTruthy();

  const downloadWait = page.waitForEvent("download");
  await ci.getByRole("link", { name: /download solpq\.yml/i }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("solpq.yml");
  expect(await download.createReadStream()).toBeTruthy();
  const path = await download.path();
  expect(path).toBeTruthy();
  expect(await readFile(path, "utf8")).toBe(preview);
  await page.reload();
  await expect(workflow).toContainText(`REPO: '${customSlug}'`);
  await expect(workflow).toContainText("--index constellation");
});

test("invalid unlisted input clears the previous generated workflow", async ({
  page,
}) => {
  await page.goto("/developers/?repo=anza-xyz/kit#ci-check");
  const ci = page.locator("#ci-check");
  await ci.getByRole("button", { name: /unlisted repository/i }).click();
  const input = ci.getByRole("textbox", { name: /owner\/repository/i });
  await input.fill("example/ok");
  await expect(ci.getByRole("group", { name: "Workflow file" })).toBeVisible();

  await input.fill("not a repository");
  await expect(ci.getByRole("group", { name: "Workflow file" })).toHaveCount(0);
  await expect(
    ci.getByRole("link", { name: /download solpq\.yml/i }),
  ).toHaveCount(0);
  await expect(
    ci.getByRole("button", { name: /copy: workflow file/i }),
  ).toHaveCount(0);
  await expect(ci).toContainText("owner/repository");
});

test("homepage custom repository handoff opens a populated unlisted workflow", async ({
  page,
}) => {
  await page.goto("/#add-to-your-repo");
  const agent = page.locator("#add-to-your-repo");
  await agent.getByLabel("Your repository").fill(customSlug);
  await agent
    .getByRole("link", { name: /generate github actions workflow/i })
    .click();

  const ci = page.locator("#ci-check");
  await expect(
    ci.getByRole("textbox", { name: /owner\/repository/i }),
  ).toHaveValue(customSlug);
  await expect(ci.getByRole("group", { name: "Workflow file" })).toContainText(
    `REPO: '${customSlug}'`,
  );
  await expect(page).toHaveURL(/#ci-check$/);
  expect(decodeURIComponent(page.url())).not.toContain(customSlug);
});

test("custom slugs are safe in generated commands and YAML", () => {
  for (const slug of [
    "a/r",
    "My-team/SDK_1.2",
    "my_org/test",
    "org.dev/.github",
  ]) {
    expect(repositorySlug(slug)).toBe(slug);
  }
  for (const input of [
    "owner/..",
    "./repo",
    "-o/repo",
    "team/repo extra",
    "https://example.com/team/repo",
    "org/repo/issues",
    "user/repo'",
    "user/repo\nnext",
    "org/$NAME",
  ]) {
    expect(repositorySlug(input)).toBe("");
  }
});
