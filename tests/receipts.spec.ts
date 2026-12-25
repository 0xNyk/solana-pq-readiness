import { expect, test } from "@playwright/test";
import snapshot from "../data/scoreboard.json";

function scan(repo: string) {
  const row = snapshot.repos.find((entry) => entry.repo === repo);
  if (!row) throw new Error(`Missing scan for ${repo}`);
  return row;
}

const receiptChecks: [string, (string | (() => string))[]][] = [
  ["#jito-bundle-receipt", ["5.01x", "Measured", "Source"]],
  [
    "#falcon512-diff-receipt",
    ["150,000", "0/100", "16.8%", "34,034,726", "34,034,727", "Round 3 Falcon"],
  ],
  [
    "#firedancer-quic-receipt",
    [
      () => scan("firedancer-io/firedancer").short_sha,
      "f37f01eb",
      "Modeled",
      "2,048 B",
      "14,208 B",
      "8,036 B",
      "7,200 B",
      "5,283 B",
      "12.5x",
      "225.8 ms",
    ],
  ],
  [
    "#quantumglow-stark-receipt",
    [
      () => scan("apfitzge/agave").short_sha,
      () => scan("anza-xyz/agave").short_sha,
      "These timings do not measure Quantumglow itself.",
      "2,552 B",
      "3,239.8 KiB",
      "252.2 KiB",
      "12.85x",
      "Modeled",
      "231.1 ms",
      "585.0 ms",
      "2.61x",
      "2.10 GiB",
      "681.1 ms",
      "14.5 ms",
      "240.9 KiB",
      "221.9 ms",
      "208.5 ms",
      "2,420 B signature",
      "three 44 B headers",
      "XMSS signatures",
    ],
  ],
  [
    "#simd-0772-verifier-receipt",
    [
      "Measured",
      "13/13",
      "008d6ffe",
      "96.6 us",
      "late-proof-across-rotation",
      "simd-0772-verifier",
    ],
  ],
];

test("Dec 22 receipts are reachable from the index", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sections" }).click();
  await page.getByRole("link", { name: "Dec 22 receipts" }).click();
  await expect(page).toHaveURL("/research/#dec22-receipts");
  await expect(page.locator("#dec22-receipts")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Dec 22, 2026 PQ Research Receipts" }),
  ).toBeVisible();
  for (const [selector, expected] of receiptChecks) {
    const receipt = page.locator(selector);
    for (const item of expected) {
      await expect(receipt).toContainText(
        typeof item === "function" ? item() : item,
      );
    }
  }
  await page.goto("/ecosystem/");
  const community = page.locator("#community-prototypes");
  for (const text of [
    "0xNyk/simd-0772-verifier",
    "13/13 tests",
    "008d6ffe",
    "late-proof-across-rotation",
    "fips204 v0.4.6",
  ]) {
    await expect(community).toContainText(text);
  }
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
