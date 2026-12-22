import { expect, test } from "@playwright/test";

const figures = [
  "5.01x",
  "150,000",
  "0/100",
  "2,048 B",
  "225.8 ms",
  "231.1 ms",
  "221.9 ms",
  "13.33x",
  "13/13",
  "96.6 us",
];

test("Dec 22 receipts are reachable from the index", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Dec 22 receipts" }).first().click();
  await expect(page).toHaveURL("/#dec22-receipts");
  const section = page.locator("#dec22-receipts");
  await expect(section).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Dec 22, 2026 PQ Research Receipts" }),
  ).toBeVisible();
  for (const figure of figures) {
    await expect(page.locator("body")).toContainText(figure);
  }
  await expect(page.locator("#jito-bundle-receipt")).toContainText("Measured");
  await expect(page.locator("#jito-bundle-receipt")).toContainText("Source");
  await expect(page.locator("#firedancer-quic-receipt")).toContainText(
    "Modeled",
  );
  await expect(page.locator("#quantumglow-stark-receipt")).toContainText(
    "Modeled",
  );
  await expect(page.locator("#quantumglow-stark-receipt")).toContainText(
    "14.5 ms",
  );
  await expect(page.locator("#quantumglow-stark-receipt")).toContainText(
    "240.9 KiB",
  );
  await expect(page.locator("#simd-0772-verifier-receipt")).toContainText(
    "Measured",
  );
  await expect(page.locator("#simd-0772-verifier-receipt")).toContainText(
    "008d6ffe",
  );
  await expect(page.locator("#simd-0772-verifier-receipt")).toContainText(
    "late-proof-across-rotation",
  );
  await expect(page.locator("#community-prototypes")).toContainText(
    "0xNyk/simd-0772-verifier",
  );
});

test("protocol rows link to the matching Dec 22 receipt", async ({ page }) => {
  await page.goto("/repositories/jito-foundation/jito-solana/");
  const jito = page.locator(".receipt-callout");
  await expect(jito).toContainText("5.01x");
  await expect(
    jito.getByRole("link", { name: "Dec 22 Jito bundle receipt" }),
  ).toHaveAttribute("href", "/#jito-bundle-receipt");

  await page.goto("/repositories/firedancer-io/firedancer/");
  await expect(page.locator(".receipt-callout")).toContainText("606260d2");
  await expect(page.locator(".receipt-callout")).toContainText("f37f01eb");

  await page.goto("/repositories/squads-protocol/v4/");
  await expect(page.locator(".receipt-callout")).toContainText("150,000");
  await expect(page.locator(".receipt-callout")).toContainText("0ee114f6");

  await page.goto("/repositories/apfitzge/agave/");
  await expect(page.locator(".receipt-callout")).toContainText("231.1 ms");
  await expect(page.locator(".receipt-callout")).toContainText("6f54b247");

  await page.goto("/repositories/anza-xyz/agave/");
  await expect(page.locator(".receipt-callout")).toContainText("0b6de5d0");
  await expect(page.locator(".receipt-callout")).toContainText("e3869eba");
});
