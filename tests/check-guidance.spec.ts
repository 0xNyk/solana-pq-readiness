import { expect, test } from "@playwright/test";
import { checks, constellationChecks } from "../lib/audit";

const pqKey = "wire_limit";
const constellationKey = "dynamic_compute";
const allKeys = [
  ...checks.map((check) => check.key),
  ...constellationChecks.map((check) => check.key),
];
const constellationKeys = new Set<string>(
  constellationChecks.map((check) => check.key),
);

test("the developer guide publishes one actionable card for every source check", async ({
  page,
}) => {
  await page.goto("/developers/#check-guidance");
  const guidance = page.locator("#check-guidance");
  await expect(guidance.locator("details")).toHaveCount(allKeys.length);

  for (const key of allKeys) {
    const card = guidance.locator(`#check-${key}`);
    await expect(card).toHaveCount(1);
    await expect(card.locator("summary")).toBeVisible();
    await card.locator("summary").click();
    await expect(card.locator("code").last()).toContainText(key);
    await expect(
      card.getByRole("link", { name: /Compare repositories/ }),
    ).toHaveAttribute(
      "href",
      new RegExp(
        constellationKeys.has(key)
          ? `/constellation/\\?signal=${key}#repositories$`
          : `^/\\?signal=${key}#repositories$`,
      ),
    );
  }
});

test("PQ guidance opens the selected card and copies a read-only review prompt", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/developers/#check-${pqKey}`);

  const card = page.locator(`#check-${pqKey}`);
  await expect(card).toBeInViewport();
  await expect(card).toHaveJSProperty("open", true);
  await expect(card.locator("summary")).toBeInViewport();
  const copy = card.getByRole("button", { name: `Copy: Review ${pqKey}` });
  await copy.click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain(pqKey);
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Do not edit");
});

test("Constellation guidance deep-links and copies its prompt on mobile", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/developers/#check-${constellationKey}`);

  const card = page.locator(`#check-${constellationKey}`);
  await expect(card).toBeInViewport();
  await expect(card).toHaveJSProperty("open", true);
  await card
    .getByRole("button", { name: `Copy: Review ${constellationKey}` })
    .click();
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain(constellationKey);
  expect(prompt).toContain("Do not edit");
  expect(
    await card
      .getByRole("link", { name: /Compare repositories/ })
      .getAttribute("href"),
  ).toBe(`/constellation/?signal=${constellationKey}#repositories`);
});

test("switches between check links on the same guide page", async ({
  page,
}) => {
  await page.goto("/developers/#check-wire_limit");
  await expect(page.locator("#check-wire_limit")).toHaveJSProperty(
    "open",
    true,
  );
  await page.evaluate(() => {
    location.hash = "check-bundle_ordering";
  });
  await expect(page.locator("#check-bundle_ordering")).toHaveJSProperty(
    "open",
    true,
  );
  await expect(page.locator("#check-bundle_ordering summary")).toBeInViewport();
});

test("repository evidence opens guidance and filters the matching index", async ({
  page,
}) => {
  await page.goto("/repositories/anza-xyz/kit/");
  const link = page.locator(".check-guide").first();
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^\/developers\/#check-[a-z_]+$/);
  const key = href!.split("#check-")[1];
  await link.click();
  const card = page.locator("#check-" + key);
  await expect(card).toHaveJSProperty("open", true);
  await card.getByRole("link", { name: /Compare repositories/ }).click();
  const label = constellationChecks.some((c) => c.key === key)
    ? "Constellation check"
    : "PQ source check";
  await expect(page.getByRole("combobox", { name: label })).toHaveValue(key);
});
