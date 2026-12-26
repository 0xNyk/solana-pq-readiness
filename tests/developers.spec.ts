import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { scannerCommit } from "../lib/agents";

test("agent guide and project-specific branch checks stay in sync", async ({
  request,
  page,
}) => {
  const guide = await request.get("/AGENTS.md");
  expect(await guide.text()).toBe(await readFile("AGENTS.md", "utf8"));
  await page.goto("/repositories/anza-xyz/kit/");
  await page.getByRole("link", { name: "Check a local branch" }).click();
  const picker = page.getByRole("combobox", { name: "Repository" });
  await expect(picker).toHaveValue("anza-xyz/kit");
  await expect(page.locator("#local-check")).toContainText(
    "python3 solpq.py check ../kit --repo anza-xyz/kit --base HEAD",
  );
  await picker.selectOption("anza-xyz/agave");
  await expect(
    page.getByRole("link", { name: "Open report ↗" }),
  ).toHaveAttribute("href", "/repositories/anza-xyz/agave/");
  await expect(page.locator("#local-check")).toContainText(
    'python3 solpq.py check ../agave --repo anza-xyz/agave --base "$BASE_SHA" --fail-on-regression --json',
  );
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page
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
  await page
    .getByRole("combobox", { name: "Index", exact: true })
    .selectOption("constellation");
  await expect(page.locator("#local-check")).toContainText(
    "python3 solpq.py report anza-xyz/agave --index constellation",
  );
  await expect(page.locator("#local-check")).toContainText(
    "--index constellation --base HEAD",
  );
  await expect(
    page.getByRole("link", { name: "Open report ↗" }),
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
    page.getByRole("combobox", { name: "Index", exact: true }),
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
  const picker = page.getByRole("combobox", { name: "Repository" });
  const index = page.getByRole("combobox", { name: "Index", exact: true });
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
  await page.getByRole("button", { name: /^Copy: uvx / }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(
      `uvx --from git+https://github.com/0xNyk/solana-pq-readiness@${scannerCommit} solpq check . --repo anza-xyz/kit --index constellation --base HEAD`,
    );
  await index.selectOption("pq");
  expect(new URL(page.url()).searchParams.has("index")).toBe(false);
  await expect(
    page.getByRole("button", { name: /^Copy: uvx / }),
  ).toHaveAccessibleName(/--repo anza-xyz\/kit --base HEAD$/);
});
