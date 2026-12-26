import { expect, test } from "@playwright/test";
import { lockedReleases, retestQueue } from "../lib/retest-queue";
import { resolved } from "../lib/resolved";

test("exclude stale records, sibling packages and unsafe versions from commands", () => {
  const sample = resolved[0];
  const grouped = lockedReleases(
    ["stale", "single", "multiple", "go_requirement", "unresolved"]
      .map((status) => ({
        ...sample,
        repo: status,
        package: "@solana/kit",
        status,
        versions: ["1.2.3", "1.2.3", "latest", "2.0.0 && cmd"],
      }))
      .concat([
        {
          ...sample,
          repo: "sibling",
          package: "@solana/transactions",
          status: "single",
          versions: ["1.2.3"],
        },
      ]),
  );
  expect(grouped).toHaveLength(1);
  expect(grouped[0].projects.map((p) => p.repo)).toEqual([
    "single",
    "multiple",
  ]);
});

test("rank exact SDK locks and open the correct application on mobile", async ({
  page,
  request,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 320, height: 820 });
  const feed = await (await request.get("/interop.json")).json();
  expect(feed.retestQueue).toEqual(retestQueue);
  let previous = Infinity;
  for (const item of retestQueue) {
    const expected = resolved.filter(
      (r) =>
        r.package === item.sdk &&
        ["single", "multiple"].includes(r.status) &&
        r.versions.includes(item.version),
    );
    expect(item.projects.map((p) => p.repo)).toEqual(
      expected.map((p) => p.repo),
    );
    expect(item.single + item.multiple).toBe(expected.length);
    expect(expected.length).toBeLessThanOrEqual(previous);
    previous = expected.length;
  }
  const row = retestQueue.find((r) => r.inMatrix)!;
  await page.goto("/interop/#release-matrix");
  await page.locator('#release-matrix a[href="' + row.href + '"]').click();
  const target = page.locator('[id="' + row.id + '"]');
  await expect(target).toBeInViewport();
  await page.reload();
  await expect(target).toBeInViewport();
  await target.getByRole("button", { name: /Copy: Retest/ }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(row.command);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await target.getByRole("link", { name: row.projects[0].repo }).click();
  await expect(page.locator("#retest-plan")).toContainText(
    row.projects[0].repo,
  );
});
