import { expect, test, type Page } from "@playwright/test";
import rows from "../public/replay-rows.json";

type ReplayRow = (typeof rows)[number];

const first = rows[0] as ReplayRow;

async function blockRpc(page: Page) {
  const calls: string[] = [];
  await page.route(/publicnode|rpc\.example/, (route) => {
    calls.push(route.request().url());
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { jsonrpc: "2.0", id: 1, result: null },
    });
  });
  return calls;
}

test.describe("saved TxV2 replay", () => {
  test("shows the saved rows sorted by the selected signer scenario", async ({
    page,
  }) => {
    await page.goto("/transactions/#saved-replay");

    const section = page.locator("#saved-replay");
    await expect(section).toBeVisible();
    const scenario = section.getByRole("combobox", { name: "Signer scenario" });
    await expect(scenario).toHaveValue("all");
    for (const value of ["payer", "sponsored", "funded", "wallets", "all"]) {
      await expect(scenario.locator(`option[value="${value}"]`)).toHaveCount(1);
    }

    const rowsBySize = section.locator("a[data-signature]");
    await expect(rowsBySize).toHaveCount(rows.length);
    for (const key of [
      "payer",
      "sponsored",
      "funded",
      "wallets",
      "all",
    ] as const) {
      await scenario.selectOption(key);
      const expected = [...rows].sort((a, b) => b.sizes[key] - a.sizes[key]);
      await expect(rowsBySize).toContainText(
        expected.map((r) => r.sizes[key].toLocaleString("en-US") + " B"),
      );
      expect(
        await rowsBySize.evaluateAll((links) =>
          links.map((a) => a.getAttribute("data-signature")),
        ),
      ).toEqual(expected.map((r) => r.signature));
    }

    for (const label of ["Fits 8 KiB", "Needs 12 KiB", "Over 12 KiB"]) {
      await expect(
        section.getByRole("button", { name: new RegExp(label) }),
      ).toBeVisible();
    }
  });

  test("deep-links scenario and fit filters, then clears the fit filter when scenario changes", async ({
    page,
  }) => {
    await page.goto("/transactions/?scenario=wallets&fit=over#saved-replay");
    const section = page.locator("#saved-replay");
    await expect(
      section.getByRole("combobox", { name: "Signer scenario" }),
    ).toHaveValue("wallets");
    await expect(
      section.getByRole("button", { name: /Over 12 KiB/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(section.locator("a[data-signature]")).not.toHaveCount(0);

    await section
      .getByRole("combobox", { name: "Signer scenario" })
      .selectOption("payer");
    await expect
      .poll(() => new URL(page.url()).searchParams.get("scenario"))
      .toBe("payer");
    await expect
      .poll(() => new URL(page.url()).searchParams.get("fit"))
      .toBeNull();
    await expect(
      section.getByRole("button", { name: /Fits 8 KiB/ }),
    ).toHaveAttribute("aria-pressed", "false");
    await page.goBack();
    await expect(section.locator("a[data-signature]")).toHaveCount(
      rows.filter((row) => row.sizes.wallets > 12288).length,
    );
    await page.goForward();
    await page.reload();
    await expect(
      section.getByRole("combobox", { name: "Signer scenario" }),
    ).toHaveValue("payer");
  });

  test("keeps rows usable on mobile and links locally to the inspector", async ({
    page,
  }) => {
    const calls = await blockRpc(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/transactions/#saved-replay");
    const section = page.locator("#saved-replay");
    await expect(section.locator("a[data-signature]").first()).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375);

    const controls = section.getByRole("group", {
      name: "Filter by modeled size",
    });
    expect(
      await controls
        .getByRole("button")
        .evaluateAll((buttons) =>
          buttons.every((b) => b.scrollHeight <= b.clientHeight + 1),
        ),
    ).toBe(true);
    const select = await section.locator("select").boundingBox();
    expect(select!.y + select!.height).toBeLessThanOrEqual(
      (await controls.boundingBox())!.y,
    );
    const link = section.locator(`a[data-signature="${first.signature}"]`);
    await expect(link).toHaveAttribute(
      "href",
      `/transactions/?sig=${first.signature}#inspector`,
    );
    await link.click();
    await expect(page).toHaveURL(
      new RegExp(`/transactions/\\?sig=${first.signature}#inspector$`),
    );
    await expect(
      page.getByRole("table", { name: "ML-DSA-44 signer scenarios" }),
    ).toBeVisible();
    expect(calls).toEqual([]);
  });
});
