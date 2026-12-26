import { expect, test, type Page } from "@playwright/test";
import { movedSections, reportPages } from "../lib/sections";

const indexes = [
  {
    path: "/",
    sections: ["#repositories", "#scoring", "/transactions/#simulator"],
  },
  {
    path: "/constellation/",
    sections: ["#repositories", "#scoring"],
  },
] as const;

async function assertNoHorizontalOverflow(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
}

test.describe("dashboard navigation", () => {
  for (const index of indexes) {
    test(`${index.path} keeps the header visible and section targets clear`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(index.path);

      const header = page.locator("header");
      await expect(header).toBeVisible();
      expect(
        await header.evaluate((node) => getComputedStyle(node).position),
      ).toBe("sticky");

      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(header).toBeVisible();
      expect((await header.boundingBox())?.y).toBeGreaterThanOrEqual(0);

      const sectionsButton = page.getByRole("button", { name: "Sections" });
      await expect(sectionsButton).toBeVisible();
      await sectionsButton.click();
      const sections = page.locator("#sections");
      await expect(sections).toBeVisible();
      for (const target of index.sections) {
        await expect(sections.locator(`a[href="${target}"]`)).toHaveCount(1);
      }

      await page.keyboard.press("Escape");
      await expect(sections).toBeHidden();

      await sectionsButton.press("Enter");
      const link = sections.locator('a[href="#repositories"]');
      await link.press("Enter");
      await expect(sections).toBeHidden();
      await expect(page).toHaveURL(index.path + "#repositories");
      const target = page.locator("#repositories");
      await expect(target).toBeFocused();
      await expect(page.locator("#search-input")).toBeInViewport();
      await expect
        .poll(async () => (await target.boundingBox())!.y)
        .toBeGreaterThanOrEqual((await header.boundingBox())!.height);
    });

    test(`${index.path} stays within the viewport on mobile`, async ({
      page,
    }) => {
      await page.goto(index.path);
      await assertNoHorizontalOverflow(page, 320);
      await expect(
        page.getByRole("button", { name: "Sections" }),
      ).toBeVisible();
      await expect(page.locator("#search-input")).toBeVisible();
    });
  }

  for (const [path, destination] of [
    ["/research/", "#falcon512-bench"],
    ["/constellation/", "#scoring"],
  ]) {
    test(
      path + " reaches the lower section links without JavaScript",
      async ({ browser }) => {
        const page = await browser.newPage({
          javaScriptEnabled: false,
          viewport: { width: 320, height: 320 },
        });
        await page.goto(path);
        const button = page.getByRole("button", { name: "Sections" });
        await expect(button).toHaveAttribute("popovertarget", "sections");
        await button.click();
        const menu = page.locator("#sections");
        await expect(menu).toBeVisible();
        const link = menu.locator('a[href="' + destination + '"]');
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeInViewport({ ratio: 1 });
        await link.click();
        await expect(page).toHaveURL(path + destination);
        await page.keyboard.press("Escape");
        await expect(menu).toBeHidden();
        await expect(page.locator(destination)).toBeInViewport();
        await page.close();
      },
    );
  }

  for (const [path, report] of Object.entries(reportPages)) {
    test(`${path} has its own metadata, contents and mobile layout`, async ({
      page,
      request,
    }) => {
      await page.goto(path);
      await expect(page).toHaveTitle(report.title);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        report.title,
      );
      for (const region of [
        'header nav[aria-label="Reports"]',
        "#sections",
        "footer.site-footer",
      ]) {
        const current = page.locator(region + ' a[aria-current="page"]');
        await expect(current).toHaveText(report.name);
        await expect(current).toHaveAttribute("href", path);
      }
      const contents = page.getByRole("navigation", { name: "On this page" });
      for (const [id, label] of Object.entries(report.sections)) {
        await expect(page.locator("#" + id)).toHaveCount(1);
        await expect(contents.getByRole("link", { name: label })).toBeVisible();
      }
      for (const width of [320, 1000])
        await assertNoHorizontalOverflow(page, width);
      const image = await request.get(path + "og.png");
      expect(image.headers()["content-type"]).toBe("image/png");
    });
  }

  for (const [id, path] of Object.entries(movedSections)) {
    test(`old home page link #${id} reaches ${path}`, async ({ page }) => {
      await page.goto("/#" + id);
      await expect(page).toHaveURL(path + "#" + id);
      await expect(page.locator("#" + id)).toBeInViewport();
    });
  }

  test("skips to the main content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByText("Skip to content")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();
  });

  for (const path of ["/", "/constellation/"]) {
    test(`${path} resets repository filters and disables empty exports`, async ({
      page,
    }) => {
      await page.goto(path);
      await page.locator("#search-input").fill("no-such-repository-for-reset");
      await page.locator("#category").selectOption({ index: 1 });
      await page.locator("#sort").selectOption("name");
      await expect(page.locator("#repo-count")).toHaveText("0");
      await expect(page.locator("#export")).toBeDisabled();

      const reset = page.locator("#reset-repositories");
      await expect(reset).toBeVisible();
      await reset.click();
      await expect(page.locator("#search-input")).toHaveValue("");
      await expect(page.locator("#category")).toHaveValue("");
      await expect(page.locator("#sort")).toHaveValue("high");
      await expect(page.locator("#export")).toBeEnabled();
      await expect(page.locator("#search-input")).toBeFocused();
    });
  }
});
