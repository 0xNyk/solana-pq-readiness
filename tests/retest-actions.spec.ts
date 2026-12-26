import { expect, test } from "@playwright/test";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test("open a specific operation and copy its probe on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  const data = await (await page.request.get("/interop.json")).json();
  const readers = data.downstream.flatMap(
    (layer: { readers: Reader[] }) => layer.readers,
  ) as Reader[];
  expect(new Set(readers.map((r) => r.id)).size).toBe(readers.length);
  expect(new Set(readers.map((r) => r.probe)).size).toBe(10);
  const index = await (await page.request.get("/data.json")).json();
  const repos = new Set(index.repos.map((row: { repo: string }) => row.repo));
  for (const r of readers) {
    if (r.repo) expect(repos.has(r.repo), r.repo).toBe(true);
    expect(r.command).toBe("python3 scripts/downstream.py --probe " + r.probe);
  }
  const helius = readers.find((r) => r.probe === "helius")!;
  await page.goto(helius.href);
  const result = page.locator("#" + helius.id);
  await expect(result).toBeInViewport();
  await page.reload();
  await expect(result).toBeInViewport();
  await expect(result.getByText("Set up agent")).toHaveAttribute(
    "href",
    "/developers/?repo=helius-labs%2Fhelius-sdk#agent-setup",
  );
  await result.getByRole("button", { name: /Copy: Replay Helius/ }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(helius.command);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

type Reader =
  (typeof import("../lib/downstream").downstream)[number]["readers"][number];

test("graph, project plan and agent prompt agree", async ({ page }) => {
  const data = await (await page.request.get("/interop.json")).json();
  const { retest } = data.dependencies.find(
    (d: { repo: string }) => d.repo === "lifinance/sdk",
  );
  await page.goto(retest.links.evidence);
  const plan = page.locator("#retest-plan");
  await expect(plan).toContainText("lifinance/sdk");
  await expect(plan).toBeInViewport();
  await plan.getByText("Review and copy the agent prompt").click();
  await plan.getByRole("button", { name: "Copy: Retest prompt" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(retest.prompt);
  await plan.getByText("View in blocker graph").click();
  const map = page.getByRole("group", { name: "V2 blocker map" });
  const back = map.getByText("Retest plan");
  await expect(back).toHaveAttribute("href", retest.links.evidence);
  await back.click();
  await expect(plan).toContainText("lifinance/sdk");
});
