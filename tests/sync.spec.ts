import { expect, test } from "@playwright/test";

type SyncFeed = {
  dependencies?: Array<{
    family: string;
    repo: string;
    package: string;
    version: string;
  }>;
  changes?: Array<Record<string, unknown>>;
};

test.describe("ecosystem sync and interoperability graph", () => {
  test("publishes a machine-readable feed that backs the visible report", async ({
    page,
    request,
  }) => {
    const response = await request.get("/sync.json");
    expect(response.ok()).toBeTruthy();
    const feed = (await response.json()) as SyncFeed;
    expect(feed.dependencies).toBeDefined();
    expect(feed.changes).toBeDefined();
    expect(Array.isArray(feed.dependencies)).toBeTruthy();
    expect(Array.isArray(feed.changes)).toBeTruthy();

    await page.goto("/sync/");
    await expect(page.locator("#sync-changes")).toBeVisible();
    await expect(page.locator("#dependency-graph")).toBeVisible();
    await expect(page.locator("#payment-replay")).toBeVisible();
    await expect(page.locator('a[href="/sync.json"]')).toBeVisible();
  });

  test("filters the graph by SDK family and release, preserving a deep link", async ({
    page,
    request,
  }) => {
    const response = await request.get("/sync.json");
    const feed = (await response.json()) as SyncFeed;
    expect(feed.dependencies?.length).toBeGreaterThan(0);
    const dependency = feed.dependencies!.find(
      (item) => item.family && item.package && item.version,
    );
    expect(dependency).toBeDefined();

    await page.goto("/sync/#dependency-graph");
    const graph = page.locator("#dependency-graph");
    const family = graph.getByLabel("SDK family");
    const release = graph.getByLabel("Package release");
    await expect(family).toBeVisible();
    await expect(release).toBeVisible();

    await family.selectOption(dependency!.family);
    await release.selectOption(`${dependency!.package}@${dependency!.version}`);
    await expect(graph).toContainText(dependency!.package);
    await expect(graph).toContainText(dependency!.version);

    const reportLink = graph.getByRole("link", {
      name: new RegExp(dependency!.repo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    });
    await expect(reportLink).toHaveAttribute("href", /\/repositories\//);
    await expect(
      graph.getByRole("link", { name: /CI|workflow|developer guide/i }).first(),
    ).toHaveAttribute("href", /\/developers\//);

    await page.reload();
    await expect(family).toHaveValue(dependency!.family);
    await expect(release).toHaveValue(
      `${dependency!.package}@${dependency!.version}`,
    );
  });

  test("runs the payment replay and exposes its successful verification", async ({
    page,
  }) => {
    await page.goto("/sync/#payment-replay");
    const replay = page.locator("#payment-replay");
    const button = replay.getByRole("button", { name: /replay payment/i });
    await expect(button).toBeVisible();
    await button.click();
    await expect(replay).toContainText("Replay passed", { timeout: 15_000 });
    await expect(
      replay.getByRole("link", { name: /evidence|receipt|json/i }),
    ).toBeVisible();
  });

  test("keeps the sync report inside the viewport on mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/sync/");
    await expect(page.locator("#content")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    for (const id of ["sync-changes", "dependency-graph", "payment-replay"]) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      await expect(page.locator(`#${id}`)).toBeInViewport();
    }
  });
});

import payment from "../data/payment.json";
import { verifyPayment } from "../lib/interop";

test("rejects disagreement between the signed transfer, Kit and receipt", () => {
  expect(verifyPayment(payment)).toBe(payment.kit.bytes);
  const changed = Buffer.from(payment.wire, "base64");
  changed[changed.length - 10] ^= 1;
  for (const record of [
    { ...payment, wire: changed.toString("base64") },
    {
      ...payment,
      transfer: {
        ...payment.transfer,
        lamports: payment.transfer.lamports + 1,
      },
    },
    { ...payment, kit: { ...payment.kit, id: "different" } },
    { ...payment, fee: payment.fee + 1 },
    { ...payment, commitment: "processed" },
    { ...payment, postBalances: payment.preBalances },
  ])
    expect(() => verifyPayment(record)).toThrow();
});
