import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("agent guide and project-specific branch checks stay in sync", async ({
  request,
  page,
}) => {
  const guide = await request.get("/AGENTS.md");
  expect(guide.ok()).toBeTruthy();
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
  await page.getByRole("button", { name: "Copy", exact: true }).first().click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("python3 solpq.py report anza-xyz/agave");
});
