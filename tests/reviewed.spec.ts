import { test, expect } from "@playwright/test";
import { reviewedBuild, reviewedRetests, readerProbe } from "../lib/reviewed";
import { retestQueue } from "../lib/retest-queue";
import { pulse } from "../lib/pulse";
import { follows } from "../app/pulse/watch";

test("reject incomplete, duplicated or mislabeled retest outcomes", () => {
  const r = reviewedRetests[0];
  for (const outcomes of [
    r.outcomes.slice(1),
    [r.outcomes[0], ...r.outcomes.slice(0, -1)],
    r.outcomes.map((x) => ({ ...x, result: "unknown" })),
  ])
    expect(() => reviewedBuild({ ...r, outcomes })).toThrow();
});
test("reviewed builds reach only exact lockfile followers in Pulse", async ({
  request,
}) => {
  const report = await (await request.get("/interop.json")).json();
  expect(report.reviewedRetests).toEqual(reviewedRetests);
  expect(report.readerProbe).toEqual(readerProbe);
  for (const r of reviewedRetests) {
    const event = pulse.events.find((e) => e.href === r.href)!;
    expect(event.category).toBe("interop");
    expect(event.related?.href).toBe(r.run);
    const group = retestQueue.find(
      (g) => g.sdk === r.sdk && g.version === r.version,
    );
    expect(event.downstream).toEqual(group?.projects.map((p) => p.repo) ?? []);
    for (const p of group?.projects ?? [])
      expect(follows(event, [p.repo])).toBe(true);
    expect(follows(event, ["unlisted/repo"])).toBe(false);
  }
});
test("mobile Pulse leads to exact reader and SDK evidence", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  for (const row of [readerProbe, reviewedRetests[0]]) {
    await page.goto("/pulse/?category=interop");
    await expect(
      page.getByRole("button", { name: "Interop", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    const stream = page.locator("#pulse-updates");
    await expect(stream.locator('article[data-kind="project"]')).toHaveCount(0);
    await stream
      .locator('article[data-kind="interop"] a[href="' + row.href + '"]')
      .click();
    const target = page.locator('[id="' + row.href.split("#")[1] + '"]');
    await expect(target).toBeInViewport();
    await expect(target.getByText("v2 · 8,192 B")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
  }
});

test("the offline replay guide uses the reviewed source and exposes a copyable JSON command", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/interop/#allbridge-reader");
  const reader = page.locator("#allbridge-reader");
  await reader.getByText("Replay offline and export JSON").click();
  await expect(
    reader.getByRole("link", { name: "pinned TypeScript file" }),
  ).toHaveAttribute(
    "href",
    `https://raw.githubusercontent.com/${readerProbe.repo}/${readerProbe.commit}/${readerProbe.path}`,
  );
  await expect(
    reader.getByRole("group", { name: "Offline replay · JSON" }),
  ).toHaveText(
    "node compat/apps/allbridge.mjs --source ./jupiter-service.ts --json",
  );
  await expect(
    reader.getByRole("button", { name: "Copy: Offline replay · JSON" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
