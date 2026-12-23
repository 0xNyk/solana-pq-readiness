import { expect, test } from "@playwright/test";

const samplePayload = {
  schema: "ratum-verify/index/v3",
  generatedAt: "2026-12-21T16:47:58.312Z",
  cluster: "mainnet-beta",
  pqcRubric:
    "0-5 Migration Readiness (5/5 PQC-NATIVE reserved for active on-chain PQC verifiers; max today without on-chain PQC is 3/5 ZERO-MIGRATION)",
  autoSyncInterval: "6h",
  summary: {
    totalPrograms: 100,
    immutableCount: 9,
    immutablePct: 9,
    mutableCount: 91,
    mutablePct: 91,
    otterSecVerified: 9,
    otterSecPct: 9,
    sbpfV3Count: 14,
    sbpfV3Pct: 14,
    cleanRiskCount: 1,
    pqcCounts: {
      p0: 9,
      p1: 3,
      p2: 79,
      p3: 9,
      p5: 0,
    },
    totalElfMiB: 93.34,
    totalRentSol: 681.29,
  },
};

test.describe("Ratum Mainnet deployed-ELF strip", () => {
  test("renders live aggregate metrics and cross-links from ratum.xyz/index.json", async ({
    page,
  }) => {
    await page.route("https://ratum.xyz/index.json", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(samplePayload),
      });
    });

    await page.clock.setFixedTime(new Date("2026-12-22T10:00:00Z"));
    await page.goto("/");

    const section = page.locator("#mainnet-elf-layer");
    await expect(section).toBeVisible();
    await expect(section).toContainText("Mainnet Deployed-ELF Readiness");
    await expect(section).toContainText("Live · 2026-12-21 16:47 UTC");
    await expect(section).toContainText("91 / 100");
    await expect(section).toContainText("14 / 9");
    await expect(section).toContainText("93.34 MiB ELF");
    await expect(section).toContainText("681.29 SOL rent");
    await expect(section).toContainText("1 clean-risk program");
    await expect(
      section.locator('a[href="https://ratum.xyz"]').first(),
    ).toBeVisible();
    await expect(
      section.locator('a[href="https://ratum.xyz/index.json"]').first(),
    ).toBeVisible();
    await expect(
      page.locator('footer a[href="https://ratum.xyz"]'),
    ).toContainText("Ratum ELF Index");
  });

  test("does not call an old feed live", async ({ page }) => {
    await page.route("https://ratum.xyz/index.json", (route) =>
      route.fulfill({ json: samplePayload }),
    );
    await page.clock.setFixedTime(new Date("2026-12-23T14:00:00Z"));
    await page.goto("/");
    const section = page.locator("#mainnet-elf-layer");
    await expect(section).toContainText("Last updated · 2026-12-21 16:47 UTC");
    await expect(section).not.toContainText("Live ·");
    await expect(section).not.toContainText("Updated every");
  });

  test("falls back gracefully when ratum.xyz/index.json is unreachable", async ({
    page,
  }) => {
    await page.route("https://ratum.xyz/index.json", async (route) => {
      await route.abort();
    });

    await page.goto("/");

    const section = page.locator("#mainnet-elf-layer");
    await expect(section).toContainText("Live feed unavailable");
    await expect(section).toContainText(
      "Could not fetch live deployed-ELF receipts",
    );
    await expect(
      section.getByRole("button", { name: "Retry live feed" }),
    ).toBeVisible();
  });
});
