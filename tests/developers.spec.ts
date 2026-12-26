import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { scannerCommit } from "../lib/agents";
import { upstreamBlockers } from "../lib/blockers";

test("agent guide and project-specific branch checks stay in sync", async ({
  request,
  page,
}) => {
  const guide = await request.get("/AGENTS.md");
  expect(await guide.text()).toBe(await readFile("AGENTS.md", "utf8"));
  await page.goto("/repositories/anza-xyz/kit/");
  await page.getByRole("link", { name: "Check a local branch" }).click();
  const localCheck = page.locator("#local-check");
  const picker = localCheck.getByRole("combobox", { name: "Repository" });
  await expect(picker).toHaveValue("anza-xyz/kit");
  await expect(page.locator("#local-check")).toContainText(
    "python3 solpq.py check ../kit --repo anza-xyz/kit --base HEAD",
  );
  await picker.selectOption("anza-xyz/agave");
  await expect(
    localCheck.getByRole("link", { name: "Open report ↗" }),
  ).toHaveAttribute("href", "/repositories/anza-xyz/agave/");
  await expect(page.locator("#local-check")).toContainText(
    'python3 solpq.py check ../agave --repo anza-xyz/agave --base "$BASE_SHA" --fail-on-regression --json',
  );
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await localCheck
    .getByRole("button", { name: /^Copy: python3 solpq.py report / })
    .first()
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("python3 solpq.py report anza-xyz/agave");
});

test("generates Constellation commands and links to the correct report section", async ({
  page,
}) => {
  await page.goto("/developers/");
  const localCheck = page.locator("#local-check");
  await localCheck
    .getByRole("combobox", { name: "Index", exact: true })
    .selectOption("constellation");
  await expect(page.locator("#local-check")).toContainText(
    "python3 solpq.py report anza-xyz/agave --index constellation",
  );
  await expect(page.locator("#local-check")).toContainText(
    "--index constellation --base HEAD",
  );
  await expect(
    localCheck.getByRole("link", { name: "Open report ↗" }),
  ).toHaveAttribute("href", "/repositories/anza-xyz/agave/#constellation");
});

test("preselects the Constellation command from the repo report", async ({
  page,
}) => {
  await page.goto("/repositories/anza-xyz/kit/#constellation");
  await page
    .getByRole("link", { name: "Check a Constellation branch" })
    .click();
  await expect(
    page
      .locator("#local-check")
      .getByRole("combobox", { name: "Index", exact: true }),
  ).toHaveValue("constellation");
  await expect(page.locator("#local-check")).toContainText(
    "python3 solpq.py report anza-xyz/kit --index constellation",
  );
});

test("shares the selected branch check and copies the pinned uvx command", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/developers/?utm_source=guide#local-check");
  const localCheck = page.locator("#local-check");
  const picker = localCheck.getByRole("combobox", { name: "Repository" });
  const index = localCheck.getByRole("combobox", {
    name: "Index",
    exact: true,
  });
  await picker.selectOption("anza-xyz/kit");
  await index.selectOption("constellation");
  const url = new URL(page.url());
  expect(url.searchParams.get("repo")).toBe("anza-xyz/kit");
  expect(url.searchParams.get("index")).toBe("constellation");
  expect(url.searchParams.get("utm_source")).toBe("guide");
  expect(url.hash).toBe("#local-check");
  await page.reload();
  await expect(picker).toHaveValue("anza-xyz/kit");
  await expect(index).toHaveValue("constellation");
  await localCheck.getByRole("button", { name: /^Copy: uvx / }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(
      `uvx --from git+https://github.com/0xNyk/solana-pq-readiness@${scannerCommit} solpq check . --repo anza-xyz/kit --index constellation --base HEAD`,
    );
  await index.selectOption("pq");
  expect(new URL(page.url()).searchParams.has("index")).toBe(false);
  await expect(
    localCheck.getByRole("button", { name: /^Copy: uvx / }),
  ).toHaveAccessibleName(/--repo anza-xyz\/kit --base HEAD$/);
});

test("generates a repository-specific GitHub workflow", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/developers/#ci-check");
  const ci = page.locator("#ci-check");
  await ci.getByLabel("Repository").selectOption("anza-xyz/kit");
  await ci
    .getByRole("combobox", { name: "Index", exact: true })
    .selectOption("constellation");
  await expect(
    page.locator("#local-check").getByLabel("Repository"),
  ).toHaveValue("anza-xyz/kit");
  await page.reload();
  const workflow = ci.getByRole("group", { name: "Workflow file" });
  await expect(workflow).toContainText("REPO: 'anza-xyz/kit'");
  const expected = (await readFile("public/solpq.yml", "utf8"))
    .replace(/REPO: .+/, "REPO: 'anza-xyz/kit'")
    .replace("--base HEAD^1", "--index constellation --base HEAD^1");
  expect(await workflow.textContent()).toBe(expected);
  const snippet = ci.getByRole("group", {
    name: "Composite GitHub Action snippet",
  });
  await expect(snippet).toContainText("repo: 'anza-xyz/kit'");
  await expect(snippet).toContainText("index: constellation");
  const pending = page.waitForEvent("download");
  await ci.getByRole("link", { name: /Download solpq.yml/ }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("solpq.yml");
  expect(await readFile(await file.path(), "utf8")).toBe(expected);
  await ci.getByRole("button", { name: "Copy: Workflow file" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(expected);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("ranks top unblockers and links each one to its workflow", async ({
  page,
}) => {
  await page.goto("/developers/#top-unblockers");
  const expected = upstreamBlockers.sharedFamilies
    .filter((family) => family.downstreamBlocked > 0)
    .sort(
      (a, b) =>
        b.downstreamBlocked - a.downstreamBlocked ||
        a.label.localeCompare(b.label),
    );
  const rows = page.locator("#top-unblockers > ol > li");
  await expect(rows).toHaveCount(expected.length);
  for (const [index, family] of expected.entries()) {
    const row = rows.nth(index);
    await expect(row).toContainText(family.label);
    await expect(row).toContainText(
      `${family.downstreamBlocked} downstream · ${family.directFailed} direct`,
    );
    await expect(row.getByRole("link", { name: /View all/ })).toHaveAttribute(
      "href",
      `/?track=runtime&upstream=${encodeURIComponent(family.key)}#repositories`,
    );
    if (family.upstreamRepo) {
      await expect(
        row.getByRole("link", { name: /Generate workflow/ }),
      ).toHaveAttribute(
        "href",
        `/developers/?repo=${encodeURIComponent(family.upstreamRepo)}#ci-check`,
      );
    }
  }
  const first = expected.find((f) => f.upstreamRepo);
  if (first) {
    await rows
      .getByRole("link", { name: /Generate workflow/ })
      .first()
      .click();
    await expect(
      page.locator("#ci-check").getByLabel("Repository"),
    ).toHaveValue(first.upstreamRepo!);
  }
});
