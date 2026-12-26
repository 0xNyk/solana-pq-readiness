import { expect, test } from "@playwright/test";

test.describe("SolPQ interoperability evidence", () => {
  test("publishes a versioned replay, matrix, graph, and deployment record", async ({
    request,
  }) => {
    const response = await request.get("/interop.json");
    expect(response.ok()).toBeTruthy();
    const body = await response.json();

    expect(body.schemaVersion).toBe(1);
    expect(body.scenario).toMatchObject({
      schemaVersion: 1,
      scenario: "edgenet.system-transfer.v1",
      mode: "offline-replay",
    });
    expect(body.receipt).toBe("/payment.json");
    expect(body.scenario.readers).toHaveLength(3);
    expect(body.matrix.length).toBeGreaterThanOrEqual(2);
    expect(
      body.matrix.every(
        (row: { controls: { total: number } }) => row.controls.total > 0,
      ),
    ).toBeTruthy();
    expect(body.dependencies.length).toBeGreaterThan(0);
    expect(
      body.dependencies.every((edge: { status: string }) =>
        [
          "single",
          "multiple",
          "go_requirement",
          "unresolved",
          "stale",
        ].includes(edge.status),
      ),
    ).toBeTruthy();
    expect(body.deployment).toMatchObject({ cluster: expect.any(String) });
    expect(body.retests).toMatch(/actions\/workflows\/interop-retest\.yml$/);
  });

  test("replays the saved payment from the interop page", async ({ page }) => {
    await page.goto("/interop/");
    const section = page.locator("#payment-readers");
    await expect(section).toBeVisible();
    await expect(section).toContainText(/Edgenet|900[, ]?880/);
    const replay = section.getByRole("button", { name: /Replay payment/i });
    await expect(replay).toBeVisible();
    await replay.click();
    await expect(section.getByRole("status")).toContainText(/passed/i);
    await expect(
      section.getByRole("link", { name: /saved receipt/i }),
    ).toHaveAttribute("href", "/payment.json");
  });

  test("deep-links to a dependency and filters it by project search", async ({
    page,
  }) => {
    await page.goto("/interop/?repo=lifinance%2Fsdk#resolved-dependencies");
    const section = page.locator("#resolved-dependencies");
    await expect(section).toBeVisible();
    const search = section.getByRole("searchbox", { name: /Search projects/i });
    await expect(section.locator("button[aria-pressed=true]")).toHaveText(
      "lifinance/sdk",
    );
    await expect(
      section.getByRole("link", { name: /pnpm-lock/ }),
    ).toHaveAttribute("href", /^https:.*lifinance.*blob.*pnpm-lock.yaml$/);
    await expect(section).toContainText(/LI\.FI|lifinance\/sdk/i);

    await search.fill("does-not-exist");
    await expect(section).toContainText(/No matching|no projects/i);
    await expect(
      section.getByRole("button", { name: /Reset filters/i }),
    ).toBeVisible();
    await section.getByRole("button", { name: /Reset filters/i }).click();
    await expect(search).toHaveValue("");
    await expect(
      section.locator("button[aria-pressed=true]").first(),
    ).toBeVisible();
  });

  test("keeps the dependency graph inside a phone viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/interop/");
    for (const id of [
      "payment-readers",
      "release-matrix",
      "resolved-dependencies",
      "validators",
      "release-retests",
    ]) {
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
  });
});

test("downstream readers distinguish forwarding from parsing and expand on mobile", async ({
  page,
  request,
}) => {
  const response = await request.get("/interop.json");
  const { downstream } = await response.json();
  expect(downstream).toHaveLength(4);
  const readers = downstream.flatMap(
    (layer: { readers: unknown[] }) => layer.readers,
  );
  expect(new Set(readers.map((r: { probe: string }) => r.probe)).size).toBe(10);
  for (const reader of readers) {
    expect(reader.fixtures.map((f: { format: string }) => f.format)).toEqual([
      "legacy",
      "v0",
      "v1",
      "v2",
      "v2",
      "v2",
      "v2",
    ]);
  }
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/interop/#downstream");
  const panel = page.locator("#downstream");
  const forward = panel
    .locator("details details")
    .filter({ hasText: "@phantom/parsers · forward" });
  await forward.locator("summary").click();
  await expect(forward.locator("time")).toHaveCount(7);
  await expect(
    forward.getByText("unchanged", { exact: true }).first(),
  ).toBeVisible();
  const parsing = panel
    .locator("details details")
    .filter({ hasText: "@phantom/parsers · read" });
  await parsing.locator("summary").click();
  await expect(
    parsing.getByText("returns null", { exact: true }).first(),
  ).toBeVisible();
  await panel
    .locator("summary")
    .filter({ hasText: "Validator parsers" })
    .click();
  await expect(
    panel.locator("summary").filter({ hasText: /^Firedancer/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
