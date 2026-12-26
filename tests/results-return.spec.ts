import { expect, test } from "@playwright/test";

const cases = [
  {
    path: "/",
    query: "track=runtime&sort=name",
    label: "runtime results",
  },
  {
    path: "/constellation/",
    query: "sort=name",
    label: "Constellation results",
  },
] as const;

for (const item of cases) {
  test(`${item.label} returns from a report with its selected result visible`, async ({
    page,
  }) => {
    const indexUrl = `${item.path}?${item.query}#repositories`;
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(indexUrl);
    await page.getByRole("button", { name: /^Show all \d+ repos/ }).click();

    const selected = page.locator("#rows .report-link").nth(60);
    await expect(selected).toBeVisible();
    const reportHref = await selected.getAttribute("href");
    expect(reportHref).toMatch(
      /^\/repositories\/[a-z0-9_.-]+\/[a-z0-9_.-]+\/(?:#constellation)?$/,
    );
    await selected.click();
    await expect
      .poll(() => page.evaluate(() => location.pathname + location.hash))
      .toBe(reportHref);

    if (item.path === "/") {
      await page.goBack();
    } else {
      const back = page.getByRole("link", { name: "Back to results" });
      await expect(back).toHaveAttribute(
        "href",
        new RegExp(`^${item.path.replace("/", "\\/")}\\?${item.query}#result=`),
      );
      await back.click();
    }

    await expect(page).toHaveURL(indexUrl);
    await expect(page.locator("#category")).toHaveValue("");
    await expect(page.locator("#rows .report-link").nth(60)).toBeInViewport();
    await expect(page.locator("#rows .report-link").nth(60)).toBeFocused();
  });
}

test("copies a clean results link with only managed filters", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let copied = "";
    Object.defineProperty(window, "__solpqCopied", {
      configurable: true,
      get: () => copied,
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (value: string) => (copied = value) },
    });
  });
  await page.goto(
    "/?utm_source=guide&private=discard&track=runtime&sort=name#repositories",
  );
  await page.getByRole("button", { name: "Copy results link" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Results link copied" }),
  ).toBeVisible();

  const copied = await page.evaluate(
    () => (window as Window & { __solpqCopied?: string }).__solpqCopied,
  );
  expect(copied).toBe(
    new URL(page.url()).origin + "/?track=runtime&sort=name#repositories",
  );
  expect(copied).not.toContain("utm_source");
  expect(copied).not.toContain("private");
});

test("clipboard unavailable offers selected text and clears it on a filter change", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto("/constellation/?sort=name&utm_source=guide#repositories");
  await page.getByRole("button", { name: "Copy results link" }).click();
  const field = page.getByRole("textbox", { name: "Results link" });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(
    new URL(page.url()).origin + "/constellation/?sort=name#repositories",
  );
  expect(
    await field.evaluate(
      (input: HTMLInputElement) =>
        input.selectionStart === 0 && input.selectionEnd === input.value.length,
    ),
  ).toBe(true);
  await page.locator("#sort").selectOption("low");
  await expect(field).toHaveCount(0);
});

test("uses a one-time return link without the Navigation API", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "navigation", { value: undefined }),
  );
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/?utm_source=guide&track=runtime&sort=name#repositories");
  await page.locator(".show-all").click();
  const selected = page.locator("#rows .report-link").nth(60);
  await selected.press("Enter");
  const back = page.getByRole("link", { name: "Back to results" });
  await expect(back).toHaveAttribute(
    "href",
    /^\/\?track=runtime&sort=name#result=/,
  );
  const report = page.url();
  await back.click();
  await expect(page).toHaveURL("/?track=runtime&sort=name#repositories");
  await expect(selected).toBeFocused();
  await expect(selected).toBeInViewport();
  await page.goto(report);
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".report-breadcrumb a").first()).toHaveAttribute(
    "href",
    "/#repositories",
  );
});

test("browser Back restores a result with private history and storage blocked", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new Error("storage disabled");
      },
    }),
  );
  await page.setViewportSize({ width: 375, height: 812 });
  const response = await page.goto("/?sort=name#repositories");
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  await page.locator(".show-all").click();
  const selected = page.locator("#rows .report-link").nth(60);
  await selected.click();
  await expect(page.locator(".report-breadcrumb a").first()).toHaveAttribute(
    "href",
    "/#repositories",
  );
  await page.goBack();
  await expect(selected).toBeFocused();
  await expect(selected).toBeInViewport();
});
