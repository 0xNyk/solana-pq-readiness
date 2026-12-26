import { expect, test } from "@playwright/test";

function search(page: import("@playwright/test").Page) {
  return new URL(page.url()).searchParams;
}

test.describe("blocker graph deep links", () => {
  test("project selection is a reloadable permalink and preserves unrelated params", async ({
    page,
  }) => {
    await page.goto("/sync/?utm_source=regression&view=3d#dependency-graph");
    const map = page.getByRole("group", { name: "V2 blocker map" });
    await expect(map).toBeVisible();

    const project = map.getByRole("button", { name: /^Project / }).first();
    const repo = (await project.getAttribute("aria-label"))!.slice(8);
    await project.click();

    await expect.poll(() => search(page).get("downstream")).toBe(repo);
    expect(search(page).get("utm_source")).toBe("regression");
    expect(search(page).get("view")).toBe("3d");
    await expect(
      map.getByRole("link", { name: "View report" }),
    ).toHaveAttribute("href", "/repositories/" + repo.toLowerCase() + "/");

    await page.reload();
    const reloadedMap = page.getByRole("group", { name: "V2 blocker map" });
    await expect(reloadedMap).toBeVisible();
    await expect.poll(() => search(page).get("downstream")).toBe(repo);
    await expect(
      reloadedMap.getByRole("link", { name: "View report" }),
    ).toHaveAttribute("href", "/repositories/" + repo.toLowerCase() + "/");
  });

  test("family selection clears a project permalink and browser history restores it", async ({
    page,
  }) => {
    await page.goto("/sync/?utm_source=history&view=3d#dependency-graph");
    const map = page.getByRole("group", { name: "V2 blocker map" });
    await expect(map).toBeVisible();
    const project = map.getByRole("button", { name: /^Project / }).first();
    const repo = (await project.getAttribute("aria-label"))!.slice(8);
    await project.click();
    await expect.poll(() => search(page).get("downstream")).toBe(repo);

    await page.getByRole("button", { name: /^Family / }).click();
    await expect.poll(() => search(page).get("downstream")).toBeNull();
    expect(search(page).get("utm_source")).toBe("history");

    await page.goBack();
    await expect.poll(() => search(page).get("downstream")).toBe(repo);
    await expect(project).toHaveAttribute("aria-current", "true");
    await expect(page).toHaveURL(/#dependency-graph$/);
    await page.goForward();
    await expect(project).toHaveAttribute("aria-current", "false");
    await expect.poll(() => search(page).get("downstream")).toBeNull();
  });

  test("an unknown downstream target is ignored", async ({ page }) => {
    await page.goto(
      "/sync/?downstream=not-a-real-repository&view=3d#dependency-graph",
    );
    const map = page.getByRole("group", { name: "V2 blocker map" });
    await expect(map).toBeVisible();
    await expect(map.getByRole("link", { name: "View report" })).toHaveCount(0);
    await expect(map.getByText("Select a release")).toBeVisible();
  });
});

test("the retest queue and report link to the same project node", async ({
  page,
}) => {
  await page.goto("/sync/#dependency-graph");
  const link = page.getByRole("link", { name: "Show in graph" }).first();
  const href = await link.getAttribute("href");
  await link.click();
  const map = page.getByRole("group", { name: "V2 blocker map" });
  await expect(map.locator('button[aria-current="true"]')).toBeFocused();
  await map.getByRole("link", { name: "View report" }).click();
  const trace = page.getByRole("link", { name: "View V2 blocker" });
  await expect(trace).toHaveAttribute("href", href!);
  await trace.click();
  await expect(map).toBeVisible();
  await expect(map.locator('button[aria-current="true"]')).toHaveAccessibleName(
    "Project " + search(page).get("downstream"),
  );
});
