import { expect, test } from "@playwright/test";

test.describe("site navigation handoff", () => {
  test("moves from the sections menu to quick search with the keyboard", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sections", exact: true }).click();
    await expect(page.locator("#sections")).toBeVisible();

    await page.keyboard.press("Control+KeyK");

    await expect(page.locator("#sections")).toBeHidden();
    await expect(
      page.getByRole("dialog", { name: "Search SolPQ" }),
    ).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Search SolPQ" }),
    ).toBeFocused();
  });

  test("searches report sections and lands on the simulator", async ({
    page,
  }) => {
    await page.goto("/transactions/?utm_source=guide");
    await page.getByRole("button", { name: "Search SolPQ" }).click();
    const dialog = page.getByRole("dialog", { name: "Search SolPQ" });
    const input = dialog.getByRole("combobox", { name: "Search SolPQ" });
    await input.fill("Size simulator");
    const result = dialog.getByRole("option", { name: /Size simulator/ });
    await expect(result).toBeVisible();
    await input.press("Enter");
    await expect(page).toHaveURL(
      /\/transactions\/\?utm_source=guide#simulator$/,
    );
    await expect(page.locator("#simulator")).toBeInViewport();
  });

  test("marks the active report in the sections menu and closes it explicitly", async ({
    page,
  }) => {
    await page.goto("/transactions/");
    await page.getByRole("button", { name: "Sections", exact: true }).click();
    const menu = page.locator("#sections");
    await expect(
      menu.getByRole("link", { name: "Transactions", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await menu.getByRole("button", { name: "Close sections" }).click();
    await expect(menu).toBeHidden();
  });

  for (const path of ["/demo/", "/transactions/"]) {
    test(`${path} has the shared footer actions on mobile`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      const footer = page.locator("footer.site-footer");
      await expect(
        footer.getByRole("link", { name: "Graph JSON" }),
      ).toHaveAttribute("href", "/infrastructure.json");
      await expect(
        footer.getByRole("link", { name: "Back to top" }),
      ).toHaveAttribute("href", "#content");
      await footer.getByRole("link", { name: "Back to top" }).click();
      await expect(page).toHaveURL(new RegExp(`${path}#content$`));
      await expect(page.locator("#content")).toBeInViewport();
    });
  }
});

test("finds Constellation sections without the infrastructure feed", async ({
  page,
}) => {
  await page.route("**/infrastructure.json", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Search SolPQ" }).click();
  const field = page.getByRole("combobox", { name: "Search SolPQ" });
  await field.fill("Constellation scoring");
  await expect(
    page.getByRole("option", { name: /Constellation scoring rules/ }),
  ).toBeVisible();
  await field.press("Enter");
  await expect(page).toHaveURL(/\/constellation\/#scoring$/);
});
