import { expect, test, type Page } from "@playwright/test";
import saved from "../public/replay-examples.json";
import { fromBase64, rebuild } from "../lib/inspect";

const [signature, example] = Object.entries(saved)[0] as [
  string,
  {
    transaction: string;
    preBalances: number[];
    postBalances: number[];
  },
];
const tx = rebuild(fromBase64(example.transaction));
const oneOff = example.preBalances
  .slice(1, tx.signers)
  .filter((value, i) => value === 0 && example.postBalances[i + 1] > 0).length;
const scenarioCounts: Record<string, number> = {
  payer: 1,
  sponsored: Math.max(tx.signers - oneOff - 1, 1),
  funded:
    tx.signers -
    oneOff -
    example.preBalances
      .slice(1, tx.signers)
      .filter(
        (value, index) => value === 0 && example.postBalances[index + 1] === 0,
      ).length,
  wallets: tx.signers - oneOff,
  all: tx.signers,
};
const scenarioNames = [
  "Fee payer only",
  "Sponsored",
  "Funded signers",
  "Wallets",
  "Every signer",
];
const modeledSize = (pq: number) =>
  tx.messageBytes + pq * 3_734 + (tx.signers - pq) * 65;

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

test.describe("ML-DSA-44 signer scenarios", () => {
  test("shows five independently sized signer scenarios for a saved signature", async ({
    page,
  }) => {
    const calls = await blockRpc(page);
    await page.goto(`/transactions/?sig=${signature}#inspector`);

    const table = page.getByRole("table", {
      name: "ML-DSA-44 signer scenarios",
    });
    await expect(table).toBeVisible();
    const rows = table.locator("tbody tr");
    await expect(rows).toHaveCount(5);
    await expect(rows.locator('th[scope="row"]')).toHaveText(scenarioNames);
    for (const [index, count] of Object.values(scenarioCounts).entries()) {
      await expect(rows.nth(index)).toContainText(
        modeledSize(count).toLocaleString("en-US") + " B",
      );
    }
    expect(calls).toEqual([]);
  });

  test("editing the input clears stale results and preserves unrelated query params", async ({
    page,
  }) => {
    const calls = await blockRpc(page);
    await page.goto(
      `/transactions/?sig=${signature}&utm_source=scenario-test#inspector`,
    );
    await expect(
      page.getByRole("table", { name: "ML-DSA-44 signer scenarios" }),
    ).toBeVisible();
    const input = page.getByLabel("Signature or base64 transaction");
    await input.fill(example.transaction);
    await expect(
      page.getByRole("table", { name: "ML-DSA-44 signer scenarios" }),
    ).toBeHidden();
    expect(new URL(page.url()).searchParams.get("sig")).toBeNull();
    expect(new URL(page.url()).searchParams.get("utm_source")).toBe(
      "scenario-test",
    );
    await input.press("Enter");
    await expect(
      page.getByRole("table", { name: "ML-DSA-44 signer scenarios" }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("table", { name: "ML-DSA-44 signer scenarios" })
        .locator("tbody tr"),
    ).toHaveCount(2);
    expect(new URL(page.url()).searchParams.get("sig")).toBeNull();
    expect(calls).toEqual([]);
  });

  test("keeps the scenario table within a narrow viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/transactions/?sig=${signature}#inspector`);
    await expect(
      page.getByRole("table", { name: "ML-DSA-44 signer scenarios" }),
    ).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375);
  });
});

test("editing during sample lookup prevents a stale RPC fallback", async ({
  page,
}) => {
  const calls = await blockRpc(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/replay-examples.json", async (route) => {
    await gate;
    await route.fulfill({ json: {} });
  });
  await page.goto("/transactions/");
  const input = page.getByLabel("Signature or base64 transaction");
  await input.fill(signature);
  const started = page.waitForRequest("**/replay-examples.json");
  await input.press("Enter");
  await started;
  await input.fill(example.transaction);
  await expect(page.getByRole("button", { name: "Check size" })).toBeEnabled();
  const finished = page.waitForResponse("**/replay-examples.json");
  release();
  await finished;
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("inspection")).toHaveCount(0);
  await expect(page.locator("#inspector [role=alert]")).toHaveCount(0);
  expect(calls).toEqual([]);
});

test("a missing saved transaction can be retried without contacting public RPC", async ({
  page,
}) => {
  const calls = await blockRpc(page);
  await page.route(
    "**/replay-examples.json",
    (route) => route.fulfill({ status: 503, body: "Unavailable" }),
    { times: 1 },
  );
  await page.goto(`/transactions/?sig=${signature}#inspector`);
  await expect(page.locator("#inspector [role=alert]")).toContainText(
    "Check size to retry",
  );
  await page.getByRole("button", { name: "Check size" }).click();
  await expect(page.getByTestId("inspection")).toBeVisible();
  expect(calls).toEqual([]);
});

test("late inspection preserves a newer replay filter URL", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/replay-examples.json", async (route) => {
    await gate;
    await route.fulfill({ json: saved });
  });
  const started = page.waitForRequest("**/replay-examples.json");
  await page.goto(`/transactions/?sig=${signature}#inspector`, {
    waitUntil: "domcontentloaded",
  });
  await started;
  await page
    .locator("#saved-replay")
    .getByRole("combobox", { name: "Program" })
    .selectOption("Squads v4");
  const filtered = page.url();
  expect(new URL(filtered).searchParams.has("sig")).toBe(false);
  release();
  await expect(page.getByTestId("inspection")).toBeVisible();
  expect(page.url()).toBe(filtered);
});
