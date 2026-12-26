import { expect, test } from "@playwright/test";

test.describe("Pulse watchlist", () => {
  test("follows a SIMD, filters to its updates and marks them read", async ({
    page,
  }) => {
    await page.goto("/pulse/");

    const follow = page
      .getByRole("button", { name: "Follow SIMD-0759", exact: true })
      .first();
    await expect(follow).toBeVisible();
    await follow.click();
    await expect(
      page.getByRole("button", { name: "Unfollow SIMD-0759", exact: true }),
    ).toBeVisible();

    const watchlist = page.getByRole("button", {
      name: "Watchlist",
      exact: true,
    });
    await watchlist.click();
    await expect(watchlist).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/watch=1/);

    const events = page.locator("#pulse-updates article");
    await expect(events).not.toHaveCount(0);
    for (const title of await events.locator("h4").allTextContents()) {
      expect(title).toMatch(/SIMD-0759/);
    }

    const markRead = page.getByRole("button", {
      name: "Mark all read",
      exact: true,
    });
    await expect(markRead).toBeVisible();
    await markRead.click();
    await expect(
      page.getByRole("status").filter({ hasText: /marked read/i }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("button", { name: "Unfollow SIMD-0759", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Watchlist", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("follows a project and explains its upstream watch", async ({
    page,
  }) => {
    await page.goto("/pulse/");

    const project = page.getByRole("combobox", {
      name: "Watch a project or SIMD",
    });
    await expect(project).toBeVisible();
    await project.fill("0dotxyz/marginfi-v2");
    await page
      .getByRole("button", { name: "Add to watchlist", exact: true })
      .click();

    await expect(
      page.getByRole("button", {
        name: "Unfollow 0dotxyz/marginfi-v2",
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Watchlist", exact: true }).click();
    await expect(
      page.getByText("Upstream of 0dotxyz/marginfi-v2").first(),
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: "Unfollow 0dotxyz/marginfi-v2",
        exact: true,
      })
      .click();
    await expect(
      page.getByText("Follow a project or SIMD to start your watchlist"),
    ).toBeVisible();
    await expect(page.locator("#pulse-updates article")).toHaveCount(0);
  });

  test("keeps a session-only watchlist when localStorage is unavailable", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new Error("localStorage disabled");
        },
      });
    });
    await page.goto("/pulse/");

    await expect(page.getByText("Session only")).toBeVisible();
    await page
      .getByRole("button", { name: "Follow SIMD-0759", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: "Unfollow SIMD-0759", exact: true }),
    ).toBeVisible();
  });
});

test("the report preselects a project, and following it enables a homepage notification", async ({
  page,
}) => {
  await page.goto("/repositories/anza-xyz/agave/");
  await page.getByRole("link", { name: "Watch updates" }).click();
  const input = page.getByRole("combobox", { name: "Watch a project or SIMD" });
  await expect(input).toHaveValue("anza-xyz/agave");
  await expect(
    page.getByRole("button", { name: "Unfollow anza-xyz/agave" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Add to watchlist" }).click();
  await expect(input).toHaveValue("");
  await page.goto("/");
  await page.getByRole("link", { name: /unread on your watchlist/ }).click();
  await expect(
    page.getByRole("button", { name: "Watchlist", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(
    page.locator("article").getByText("Unread", { exact: true }),
  ).toHaveCount(0);
});
test("loads saved snapshots only when requested and restores revision links", async ({
  page,
}) => {
  let requests = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/pulse-history.json")) requests++;
  });
  await page.goto("/pulse/");
  const archive = page.getByRole("button", { name: "Archive" });
  await expect(archive).toBeEnabled();
  expect(requests).toBe(0);
  await archive.click();
  const item = page.locator("article").first();
  await expect(
    item.getByRole("link", { name: /Source snapshot/ }),
  ).toHaveAttribute("href", /github\.com\/.+\/blob\/[0-9a-f]{40}\/data\//);
  expect(requests).toBe(1);
  const id = await item.getAttribute("id");
  await item.getByRole("link", { name: /Permalink/ }).click();
  await page.reload();
  await expect(page.locator("#" + id)).toBeInViewport();
  await expect(page.locator("#" + id)).toHaveAttribute("data-target", "true");
});
