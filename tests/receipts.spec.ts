import { expect, test } from "@playwright/test";
import snapshot from "../data/scoreboard.json";

function scan(repo: string) {
  const row = snapshot.repos.find((entry) => entry.repo === repo);
  if (!row) throw new Error(`Missing scan for ${repo}`);
  return row;
}

const figures = [
  "5.01x",
  "150,000",
  "0/100",
  "2,048 B",
  "225.8 ms",
  "231.1 ms",
  "221.9 ms",
  "13/13",
  "96.6 us",
];

test("Dec 22 receipts are reachable from the index", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sections" }).click();
  await page.getByRole("link", { name: "Dec 22 receipts" }).click();
  await expect(page).toHaveURL("/research/#dec22-receipts");
  await expect(page.locator("#firedancer-quic-receipt")).toContainText(
    scan("firedancer-io/firedancer").short_sha,
  );
  await expect(page.locator("#firedancer-quic-receipt")).toContainText(
    "f37f01eb",
  );
  for (const repo of ["apfitzge/agave", "anza-xyz/agave"]) {
    await expect(page.locator("#quantumglow-stark-receipt")).toContainText(
      scan(repo).short_sha,
    );
  }
  const section = page.locator("#dec22-receipts");
  await expect(section).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Dec 22, 2026 PQ Research Receipts" }),
  ).toBeVisible();
  for (const figure of figures) {
    await expect(page.locator("body")).toContainText(figure);
  }
  const comparison = page.locator("#quantumglow-stark-receipt");
  await expect(comparison).toContainText(
    "These timings do not measure Quantumglow itself.",
  );
  for (const figure of ["2,552 B", "3,239.8 KiB", "252.2 KiB", "12.85x"]) {
    await expect(comparison).toContainText(figure);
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
  await page.goto("/ecosystem/");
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
  ).toHaveAttribute("href", "/research/#jito-bundle-receipt");

  await page.goto("/repositories/firedancer-io/firedancer/");
  await expect(
    page.locator(".receipt-callout").filter({ hasText: "Dec 22 QUIC" }),
  ).toContainText(scan("firedancer-io/firedancer").short_sha);
  await expect(
    page.locator(".receipt-callout").filter({ hasText: "Dec 22 QUIC" }),
  ).toContainText("f37f01eb");

  await page.goto("/repositories/squads-protocol/v4/");
  await expect(page.locator(".receipt-callout")).toContainText("150,000");
  await expect(page.locator(".receipt-callout")).toContainText("0ee114f6");

  await page.goto("/repositories/apfitzge/agave/");
  await expect(page.locator(".receipt-callout")).toContainText("231.1 ms");
  await expect(page.locator(".receipt-callout")).toContainText(
    scan("apfitzge/agave").short_sha,
  );

  await page.goto("/repositories/anza-xyz/agave/");
  await expect(page.locator(".receipt-callout")).toContainText(
    scan("anza-xyz/agave").short_sha,
  );
  await expect(page.locator(".receipt-callout")).toContainText("e3869eba");
});

test("source replay identifies the pinned inputs and excludes archived results", async ({
  page,
}) => {
  const repo = "pyth-network/pyth-crosschain";
  await page.goto("/repositories/" + repo + "/");
  const check = page
    .locator("details")
    .filter({ hasText: "Reproduce the source check" })
    .first();
  await check.locator("summary").click();
  await expect(check).toContainText("python3 -m verification.replay " + repo);
  await expect(check).toContainText(scan(repo).source_check!.sha256);
  await page.goto("/repositories/switchboard-xyz/solana-sdk/");
  await expect(page.getByText("Reproduce the source check")).toHaveCount(0);
  await expect(page.locator("body")).toContainText("2121341f");
});
