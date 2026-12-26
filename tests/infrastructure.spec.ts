import { expect, test } from "@playwright/test";

test.describe("SolPQ infrastructure sync", () => {
  test("publishes one coherent registry and protocol feed", async ({
    request,
  }) => {
    const response = await request.get("/infrastructure.json");
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body.schemaVersion).toBe(1);
    expect(body.indexedAt).toMatch(/T/);
    expect(body.nodes.length).toBeGreaterThan(100);
    const ids = new Set(body.nodes.map((n: { repo: string }) => n.repo));
    for (const link of [...body.declarations, ...body.tests]) {
      expect(ids.has(link.repo)).toBe(true);
      expect(ids.has(link.upstream)).toBe(true);
    }
    expect(body.declarations.length).toBeGreaterThan(100);
    expect(body.validators.repositories.length).toBeGreaterThan(5);
    expect(body.gates.features.length).toBeGreaterThan(10);
    expect(body.protocol.proposals.length).toBeGreaterThan(1);
    expect(
      body.protocol.proposals.every((p: { id?: string }) =>
        /^SIMD-\d{4}$/.test(p.id ?? ""),
      ),
    ).toBeTruthy();
    expect(Array.isArray(body.validators.missing_release_sources)).toBeTruthy();
  });

  test("explores the project graph and links to report and CI evidence", async ({
    page,
  }) => {
    await page.goto("/sync/#infrastructure");
    const section = page.locator("#infrastructure");
    await expect(section).toBeVisible();
    await expect(
      section.getByRole("link", { name: /Infrastructure JSON/i }),
    ).toBeVisible();
    const projects = section.locator("[aria-pressed]");
    await expect(projects.first()).toBeVisible();
    await section
      .getByRole("button", { name: "anza-xyz/agave", exact: true })
      .click();
    await expect(
      section.getByRole("link", { name: /PQ \d+\/100/ }),
    ).toHaveAttribute("href", /\/repositories\//);
    await expect(
      section.getByRole("link", { name: "Generate CI" }),
    ).toHaveAttribute("href", /\/developers\/\?/);
    await section.getByRole("button", { name: /Used by/ }).click();
    const neighbor = section.getByRole("button", { name: /↗/ }).first();
    const repo = (await neighbor.innerText()).replace(" ↗", "").trim();
    await neighbor.click();
    await expect(section.locator("h3")).toHaveText(repo);
    await page.reload();
    await expect(section.locator("h3")).toHaveText(repo);
    await section.getByRole("button", { name: "Uses", exact: true }).click();
    await expect(
      section.getByRole("button", { name: "anza-xyz/agave ↗", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/#infrastructure/);
  });

  test("filters validator upgrades and preserves a client deep link", async ({
    page,
  }) => {
    await page.goto("/sync/#validator-upgrades");
    const section = page.locator("#validator-upgrades");
    await expect(section).toBeVisible();
    const clients = section.locator("[aria-pressed]");
    await expect(clients.first()).toBeVisible();
    const before = await page.locator("#validator-upgrades h3").innerText();
    await section
      .getByRole("button", { name: /Frankendancer/ })
      .filter({ hasText: /^Frankendancer/ })
      .click();
    await expect(page).toHaveURL(/client=/);
    await expect(page.locator("#validator-upgrades h3")).not.toHaveText(before);
    await expect(
      section.getByRole("link", { name: /Release history/i }),
    ).toHaveAttribute("href", /github\.com/);
    await expect(
      section.getByRole("link", { name: "Generate CI" }),
    ).toHaveAttribute("href", /developers/);
  });

  test("finds the Alpenglow protocol mapping and exposes gate evidence", async ({
    page,
  }) => {
    await page.goto("/sync/#protocol-map");
    const section = page.locator("#protocol-map");
    await expect(section).toBeVisible();
    const search = section.getByPlaceholder("0759, Alpenglow or public key");
    await search.fill("Alpenglow");
    await expect(section).toContainText(/SIMD-\d{4}/);
    const results = section.locator("[aria-pressed]");
    await expect(results.first()).toBeVisible();
    await results.first().click();
    await expect(page).toHaveURL(/simd=/);
    await expect(
      section
        .getByRole("link", { name: /Proposal|Read proposal|Agave|Firedancer/i })
        .first(),
    ).toBeVisible();
    await section.getByLabel("Mainnet gate").selectOption("mapped");
    await expect(section).toContainText(/Mainnet|No mainnet gate mapped/);
  });

  test("keeps all infrastructure sections usable on a narrow viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/sync/");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    for (const id of ["infrastructure", "validator-upgrades", "protocol-map"]) {
      const section = page.locator("#" + id);
      await section.scrollIntoViewIfNeeded();
      await expect(section).toBeInViewport();
    }
  });
});
