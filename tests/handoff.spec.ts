import { expect, test } from "@playwright/test";

test("agent setup hands the selected repository to the workflow generator", async ({
  page,
}) => {
  await page.goto("/");
  const agent = page.locator("#add-to-your-repo");
  await agent.getByLabel("Your repository").fill("example/private");
  await expect(
    agent.getByRole("link", { name: /generic GitHub Actions workflow/ }),
  ).toHaveAttribute("href", "/solpq.yml");
  await agent.getByLabel("Your repository").fill("ANZA-xyz/kit");

  await agent.getByRole("link", { name: /GitHub Actions workflow/i }).click();
  await expect(page).toHaveURL(
    /\/developers\/\?repo=anza-xyz%2Fkit#ci-check$/i,
  );

  const ci = page.locator("#ci-check");
  await expect(ci.getByRole("combobox", { name: "Repository" })).toHaveValue(
    "anza-xyz/kit",
  );
  await expect(ci).toBeInViewport();
});

test("changing the workflow index updates the agent handoff and keeps the hash", async ({
  page,
}) => {
  await page.goto("/developers/?repo=anza-xyz%2Fkit#local-check");
  const local = page.locator("#local-check");
  await expect(local.getByLabel("Repository")).toHaveValue("anza-xyz/kit");
  await expect(local).toContainText("git merge-base 'origin/main' HEAD");
  await local.getByRole("link", { name: /Generate workflow/ }).click();
  const ci = page.locator("#ci-check");
  const index = ci.getByRole("combobox", { name: "Index", exact: true });
  await index.selectOption("constellation");

  await expect(page).toHaveURL(
    /\/developers\/\?repo=anza-xyz%2Fkit&index=constellation#ci-check$/i,
  );
  const agent = page.locator("#agent-setup");
  await expect(
    agent.getByRole("group", { name: "AGENTS.md block" }),
  ).toContainText(
    "--repo anza-xyz/kit --index constellation --base HEAD --json",
  );
  await expect(agent).toContainText(
    "/repositories/anza-xyz/kit/#constellation",
  );

  await page.goBack();
  await expect(page).toHaveURL(/kit#local-check$/);
  await expect(index).toHaveValue("pq");
  await expect(agent).not.toContainText("--index constellation");
  await page.goForward();
  await expect(index).toHaveValue("constellation");
  await expect(page).toHaveURL(
    /\/developers\/\?repo=anza-xyz%2Fkit&index=constellation#ci-check$/i,
  );
});

test("repository reports offer both workflow indexes with exact deep links", async ({
  page,
}) => {
  await page.goto("/repositories/anza-xyz/kit/");
  await expect(
    page.getByRole("link", { name: "Generate PQ workflow" }),
  ).toHaveAttribute("href", "/developers/?repo=anza-xyz%2Fkit#ci-check");
  await expect(
    page.getByRole("link", { name: "Generate Constellation workflow" }),
  ).toHaveAttribute(
    "href",
    "/developers/?repo=anza-xyz%2Fkit&index=constellation#ci-check",
  );
});

test("branch comparison follows the selected project's base branch", async ({
  page,
}) => {
  await page.goto("/developers/?repo=ANZA-XYZ%2FKIT#local-check");
  const local = page.locator("#local-check");
  await expect(local.getByLabel("Repository")).toHaveValue("anza-xyz/kit");
  await local.getByLabel("Repository").selectOption("anza-xyz/agave");
  await expect(local).toContainText("git merge-base 'origin/master' HEAD");
  await expect(local).toContainText(
    'check . --repo anza-xyz/agave --base "$BASE_SHA" --fail-on-regression',
  );
});
