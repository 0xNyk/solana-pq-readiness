import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import rows from "../public/replay-rows.json";

type ReplayRow = (typeof rows)[number];

const first = rows[0] as ReplayRow;
const squadsRows = rows.filter((row) =>
  row.programs.some((name) => name === "Squads v4"),
);
const squadsOverWallets = squadsRows.filter((row) => row.sizes.wallets > 12288);
const squadsOverWalletsRow = squadsOverWallets[0] as ReplayRow;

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
    const program = section.getByRole("combobox", { name: "Program" });
    await expect(program).toHaveValue("");
    await expect(
      program.getByRole("option", { name: "Squads v4", exact: true }),
    ).toHaveJSProperty("value", "Squads v4");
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

  test("preserves the signer scenario and clears fit when the program changes", async ({
    page,
  }) => {
    await page.goto("/transactions/?scenario=wallets&fit=over#saved-replay");
    const section = page.locator("#saved-replay");
    await section
      .getByRole("combobox", { name: "Program" })
      .selectOption("Squads v4");

    await expect(
      section.getByRole("combobox", { name: "Signer scenario" }),
    ).toHaveValue("wallets");
    await expect(
      section.getByRole("combobox", { name: "Program" }),
    ).toHaveValue("Squads v4");
    await expect
      .poll(() => new URL(page.url()).searchParams.get("scenario"))
      .toBe("wallets");
    await expect
      .poll(() => new URL(page.url()).searchParams.get("program"))
      .toBe("Squads v4");
    await expect
      .poll(() => new URL(page.url()).searchParams.get("fit"))
      .toBeNull();
    await expect(
      section.getByRole("button", { name: /Over 12 KiB/ }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  test("keeps program filters in the inspector and returns to the same replay context", async ({
    page,
  }) => {
    await page.goto(
      "/transactions/?scenario=wallets&program=Squads+v4&fit=over#saved-replay",
    );

    const section = page.locator("#saved-replay");
    await expect(
      section.getByRole("combobox", { name: "Signer scenario" }),
    ).toHaveValue("wallets");
    await expect(
      section.getByRole("combobox", { name: "Program" }),
    ).toHaveValue("Squads v4");
    await expect(
      section.getByRole("button", { name: /Over 12 KiB/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(section.locator("a[data-signature]")).toHaveCount(
      squadsOverWallets.length,
    );

    await section
      .locator(`a[data-signature="${squadsOverWalletsRow.signature}"]`)
      .click();
    const inspectorUrl = new URL(page.url());
    expect(inspectorUrl.searchParams.get("scenario")).toBe("wallets");
    expect(inspectorUrl.searchParams.get("program")).toBe("Squads v4");
    expect(inspectorUrl.searchParams.get("fit")).toBe("over");
    expect(inspectorUrl.searchParams.get("sig")).toBe(
      squadsOverWalletsRow.signature,
    );
    expect(inspectorUrl.hash).toBe("#inspector");
    await expect(
      page.getByRole("table", { name: "ML-DSA-44 signer scenarios" }),
    ).toBeVisible();
    await expect(page.getByRole("row", { name: /Wallets/ })).toHaveAttribute(
      "aria-current",
      "true",
    );

    await page.getByRole("link", { name: "Back to saved replay" }).click();
    const replayUrl = new URL(page.url());
    expect(replayUrl.searchParams.get("scenario")).toBe("wallets");
    expect(replayUrl.searchParams.get("program")).toBe("Squads v4");
    expect(replayUrl.searchParams.get("fit")).toBe("over");
    expect(replayUrl.searchParams.has("sig")).toBe(false);
    expect(replayUrl.hash).toBe("#saved-replay");
  });

  test("copies the replay context without external tracking parameters", async ({
    page,
  }) => {
    await page
      .context()
      .grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(
      `/transactions/?scenario=wallets&program=Squads+v4&fit=over&sig=${squadsOverWalletsRow.signature}&utm_source=test#inspector`,
    );

    await expect(
      page.getByRole("table", { name: "ML-DSA-44 signer scenarios" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Copy link" }).click();
    const copied = new URL(
      await page.evaluate(() => navigator.clipboard.readText()),
    );
    expect(copied.pathname).toBe("/transactions/");
    expect(copied.searchParams.get("scenario")).toBe("wallets");
    expect(copied.searchParams.get("program")).toBe("Squads v4");
    expect(copied.searchParams.get("fit")).toBe("over");
    expect(copied.searchParams.get("sig")).toBe(squadsOverWalletsRow.signature);
    expect(copied.searchParams.has("utm_source")).toBe(false);
    expect(copied.hash).toBe("#inspector");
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
    const select = await section
      .getByRole("combobox", { name: "Signer scenario" })
      .boundingBox();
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

test("offers the exact inspection URL when clipboard access fails after a filter change", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("Denied");
        },
      },
    });
  });
  await page.goto(
    `/transactions/?sig=${squadsOverWalletsRow.signature}&utm_source=test#inspector`,
  );
  const copy = page.getByRole("button", { name: "Copy link" });
  await expect(copy).toBeVisible();
  const section = page.locator("#saved-replay");
  await section
    .getByRole("combobox", { name: "Program" })
    .selectOption("Squads v4");
  expect(new URL(page.url()).searchParams.has("sig")).toBe(false);
  await copy.click();
  const manual = page.getByRole("textbox", { name: "Transaction link" });
  await expect(manual).toBeVisible();
  const url = new URL(await manual.inputValue());
  expect(url.origin).toBe(new URL(page.url()).origin);
  expect(url.pathname).toBe("/transactions/");
  expect(url.hash).toBe("#inspector");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    sig: squadsOverWalletsRow.signature,
    program: "Squads v4",
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await section
    .getByRole("combobox", { name: "Signer scenario" })
    .selectOption("wallets");
  await expect(manual).toHaveCount(0);
  await copy.click();
  await expect(manual).toHaveValue(/scenario=wallets/);
});

test("keeps every program and signer scenario ordering exact", async ({
  page,
}) => {
  await page.goto(
    "/transactions/?program=unknown&scenario=invalid&fit=invalid&utm_source=matrix#saved-replay",
  );
  const section = page.locator("#saved-replay");
  const program = section.getByRole("combobox", { name: "Program" });
  const scenario = section.getByRole("combobox", { name: "Signer scenario" });
  await expect(program).toBeEnabled();
  await expect(program).toHaveValue("");
  await expect(scenario).toHaveValue("all");
  await expect(section.locator("a[data-signature]")).toHaveCount(rows.length);

  const programs = [...new Set(rows.flatMap((row) => row.programs))];
  for (const name of programs) {
    await program.selectOption(name);
    for (const key of [
      "payer",
      "sponsored",
      "funded",
      "wallets",
      "all",
    ] as const) {
      await scenario.selectOption(key);
      const expected = rows
        .filter((row) =>
          row.programs.some((programName) => programName === name),
        )
        .sort((a, b) => b.sizes[key] - a.sizes[key]);
      await expect
        .poll(() =>
          section
            .locator("a[data-signature]")
            .evaluateAll((links) =>
              links.map((link) =>
                Object.fromEntries(
                  new URL((link as HTMLAnchorElement).href).searchParams,
                ),
              ),
            ),
        )
        .toEqual(
          expected.map((row) => ({
            sig: row.signature,
            program: name,
            ...(key === "all" ? {} : { scenario: key }),
          })),
        );
      expect(new URL(page.url()).searchParams.get("utm_source")).toBe("matrix");
    }
  }
});

test("exports the filtered replay view with canonical share links", async ({
  page,
}) => {
  await page.goto(
    "/transactions/?scenario=wallets&program=Squads+v4&fit=over&utm_source=export-test#saved-replay",
  );
  const section = page.locator("#saved-replay");
  const exportButton = section.getByRole("button", {
    name: "Export view (JSON)",
  });
  await expect(exportButton).toBeEnabled();

  const downloadWait = page.waitForEvent("download");
  await exportButton.click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("solpq-replay-wallets.json");
  const payload = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(payload.filters).toEqual({
    scenario: "wallets",
    program: "Squads v4",
    fit: "over",
  });
  expect(payload.replayUrl).toBe(
    "https://solpq.xyz/transactions/?scenario=wallets&program=Squads+v4&fit=over#saved-replay",
  );

  const expected = rows
    .filter(
      (row) =>
        row.programs.some((name) => name === "Squads v4") &&
        row.sizes.wallets > 12288,
    )
    .sort((a, b) => b.sizes.wallets - a.sizes.wallets);
  expect(payload.rows).toHaveLength(expected.length);
  expect(payload.rows).toEqual(
    expected.map((row) => ({
      ...row,
      modeledBytes: row.sizes.wallets,
      sizeBand: "over",
      inspectorUrl:
        "https://solpq.xyz/transactions/?sig=" +
        row.signature +
        "&scenario=wallets&program=Squads+v4&fit=over#inspector",
    })),
  );
  expect(JSON.stringify(payload)).not.toContain("utm_source");

  await page.goto(
    "/transactions/?scenario=wallets&program=Squads+v4&fit=fits#saved-replay",
  );
  await expect(section.locator("a[data-signature]")).toHaveCount(0);
  await expect(exportButton).toBeDisabled();
});
