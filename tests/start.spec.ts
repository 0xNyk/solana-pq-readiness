import { test, expect } from "@playwright/test";
test("start shares an indexed repository with agent setup and its report", async ({
  page,
}) => {
  await page.goto("/");
  const start = page.locator("#start");
  const field = start.getByLabel("Start with a repository");
  await field.fill("https://github.com/ANZA-xyz/kit.git");
  await expect(page.locator("#agent-repo")).toHaveValue(
    "https://github.com/ANZA-xyz/kit.git",
  );
  await expect(start.getByText("Open report")).toHaveAttribute(
    "href",
    "/repositories/anza-xyz/kit/",
  );
  await expect(start.getByText("Generate CI")).toHaveAttribute(
    "href",
    "/developers/?repo=anza-xyz%2Fkit#ci-check",
  );
  await start.getByText("Set up agent").click();
  await expect(page.locator("#agent-setup")).toContainText(
    "--repo anza-xyz/kit",
  );
  await expect(page.locator("#agent-setup")).toBeInViewport();
});
for (const [action, section] of [
  ["Check locally", "local-check"],
  ["Generate CI", "ci-check"],
  ["Set up agent", "agent-setup"],
]) {
  test(
    "unlisted quick start keeps request URLs private for " + action,
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 780 });
      const leaks: string[] = [];
      page.on("request", (r) => {
        if (
          decodeURIComponent(r.url().split("#")[0]).includes("private-sample")
        )
          leaks.push(r.url());
      });
      await page.goto("/");
      const start = page.locator("#start");
      const field = start.getByLabel("Start with a repository");
      await field.fill("bad input");
      await expect(start.locator("a[href]")).toHaveCount(0);
      await start.getByRole("button", { name: "Clear project" }).click();
      await expect(field).toBeFocused();
      await field.fill("example/private-sample");
      await start.getByText(action).click();
      await expect(page).toHaveURL(
        new RegExp("/developers/\\?custom=1#" + section + "$"),
      );
      await expect(page.locator("#" + section)).toBeInViewport();
      await expect(page.locator("#agent-setup")).toContainText(
        "--repo example/private-sample",
      );
      await page.reload();
      await expect(page.locator("#agent-setup")).toContainText(
        "--repo example/private-sample",
      );
      expect(leaks).toEqual([]);
    },
  );
}

test("the one-time prompt follows the selected repository and index", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(
    "/developers/?repo=anza-xyz%2Fkit&index=constellation#agent-setup",
  );
  const setup = page.locator("#agent-setup");
  await expect(setup).toContainText(
    "--repo anza-xyz/kit --index constellation",
  );
  await setup.getByRole("button", { name: "Copy: Review prompt" }).click();
  const value = await page.evaluate(() => navigator.clipboard.readText());
  expect(value).toContain(
    "--repo anza-xyz/kit --index constellation --base HEAD --json",
  );
  expect(value).toContain("Do not edit files");
});
