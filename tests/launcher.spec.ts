import { expect, test } from "@playwright/test";

test("searches the local index and carries a chosen repository into actions", async ({
  page,
}) => {
  await page.goto("/");
  const start = page.locator("#start");
  const input = start.getByRole("combobox", {
    name: "Start with a repository",
  });
  await input.fill("kit");
  const list = start.getByRole("listbox");
  await expect(list).toBeVisible();
  await expect(list.getByRole("option")).toHaveCount(6);
  await expect(list).toContainText("anza-xyz/kit");
  await input.press("ArrowDown");
  await expect(list.getByRole("option", { selected: true })).toHaveCount(1);
  await input.press("Enter");
  await expect(list).toBeHidden();
  await expect(input).toHaveValue(/\//);
  await expect(start.getByText("Open report")).toHaveAttribute(
    "href",
    /\/repositories\//,
  );
  await expect(start.getByText("Generate CI")).toHaveAttribute(
    "href",
    /\/developers\/\?repo=/,
  );
});

test("keeps exact selections quiet and lets people dismiss suggestions", async ({
  page,
}) => {
  await page.goto("/");
  const start = page.locator("#start");
  const input = start.getByRole("combobox", {
    name: "Start with a repository",
  });
  await input.fill("kit");
  await expect(start.getByRole("listbox")).toBeVisible();
  await input.press("Escape");
  await expect(start.getByRole("listbox")).toBeHidden();
  await input.fill("anza-xyz/kit");
  await expect(start.getByRole("listbox")).toBeHidden();
  await expect(input).toHaveAttribute("aria-expanded", "false");
});

test("keeps typeahead options inside a compact launcher", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/");
  const input = page
    .locator("#start")
    .getByRole("combobox", { name: "Start with a repository" });
  await input.fill("solana");
  await expect(page.locator("#start").getByRole("listbox")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("uses a map selection for checks only when requested", async ({
  page,
}) => {
  await page.goto("/");
  const field = page.locator("#start input");
  await field.fill("kit");
  await field.press("Enter");
  await expect(field).toHaveValue("anza-xyz/kit");
  await expect(
    page.getByRole("button", { name: "Use anza-xyz/kit for checks" }),
  ).toBeVisible();
  const map = page.getByRole("slider", { name: "Repository", exact: true });
  await map.press("Home");
  await map.press("ArrowRight");
  const use = page.getByRole("button", { name: /^Use .* for checks$/ });
  const repo = (await use.getAttribute("aria-label"))!.split(" ")[1];
  expect(repo).not.toBe("anza-xyz/kit");
  await expect(field).toHaveValue("anza-xyz/kit");
  await use.click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(repo);
  await expect(page.locator("#agent-repo")).toHaveValue(repo);
  await expect(page.locator("#start").getByText("Generate CI")).toHaveAttribute(
    "href",
    "/developers/?repo=" + encodeURIComponent(repo) + "#ci-check",
  );
});

test("pressing Enter preserves a valid unlisted prefix even under the pointer", async ({
  page,
}) => {
  await page.goto("/");
  const field = page.locator("#start input");
  await field.fill("anza-xyz/ki");
  await page.locator("#start").getByRole("option").first().hover();
  await field.press("Enter");
  await expect(page).toHaveURL(/custom=1#local-check$/);
  await expect(page.locator("#agent-setup")).toContainText(
    /--repo anza-xyz\/ki\s/,
  );
});

test("the homepage opens the featured Pulse evidence", async ({ page }) => {
  await page.goto("/");
  const link = page
    .getByLabel("Latest published update")
    .locator("a:has(time)");
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^\/pulse\/#.+/);
  await link.click();
  await expect(
    page.locator('[id="' + href!.split("#")[1] + '"]'),
  ).toBeVisible();
});
