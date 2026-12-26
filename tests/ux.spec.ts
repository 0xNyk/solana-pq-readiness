import { expect, test } from "@playwright/test";
import pq from "../data/scoreboard.json";
import projects from "../compat/projects.json";
import con from "../data/constellation.json";
import { upstreamBlockers } from "../lib/blockers";
import { reportPath } from "../lib/site";
import { reportPages } from "../lib/sections";

test.use({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });

for (const [path, pageInfo] of Object.entries(reportPages)) {
  test(
    path + " tracks every section and keeps the selected link visible",
    async ({ page }) => {
      await page.goto(path);
      const rail = page.getByRole("navigation", { name: "On this page" });
      const ids = Object.keys(pageInfo.sections);
      for (const id of ids) {
        await page.locator("#" + id).evaluate((node) => node.scrollIntoView());
        const link = rail.locator('[href="#' + id + '"]');
        await expect(link).toHaveAttribute("aria-current", "location");
        await expect(link).toBeInViewport({ ratio: 0.98 });
      }
    },
  );
}
test("a direct simulator link survives a mobile reload", async ({ page }) => {
  await page.goto("/transactions/#simulator");
  await expect(page.locator(".sim-mobile-size")).toBeInViewport();
  await page.reload();
  await expect(
    page.locator('.report-rail [aria-current="location"]'),
  ).toHaveAttribute("href", "#simulator");
  await expect
    .poll(() =>
      page
        .locator("#simulator")
        .evaluate(
          (el) =>
            el.getBoundingClientRect().top -
            document.querySelector(".report-rail")!.getBoundingClientRect()
              .bottom,
        ),
    )
    .toBeGreaterThanOrEqual(0);
  await page.locator('[data-preset="target"]').click();
  await expect(page.locator(".sim-mobile-size")).toContainText("exact fit");
  await page.locator(".sim-mobile-size").click();
  await expect(page.locator("#sim-result")).toBeFocused();
});
test("wide tables support both keyboard and pointer scrolling", async ({
  page,
}) => {
  await page.goto("/transactions/#wire-boundaries");
  const section = page.locator("#wire-boundaries");
  const table = section.locator(".replay-table-wrap");
  await expect(table).toHaveAttribute("tabindex", "0");
  await table.focus();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() => table.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  await section.getByRole("button", { name: "Scroll table right" }).click();
  await expect
    .poll(() => table.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(100);
  await section.getByRole("button", { name: "Scroll table left" }).click();
  await expect
    .poll(() => table.evaluate((el) => el.scrollLeft))
    .toBeLessThan(100);
});
test("PQ filters intersect with the selected source check, score and V2 status", async ({
  page,
}) => {
  await page.goto("/#repositories");
  await page.getByLabel("PQ source check").selectOption("wire_limit");
  await page.getByLabel("Evidence level").selectOption("FAIL");
  await page.getByLabel("V2 runtime status").selectOption("UNTESTED");
  const count = pq.repos.filter(
    (r) =>
      r.runtime_status === "UNTESTED" &&
      !("no_reader" in r) &&
      !("library_test" in r) &&
      r.checks.wire_limit.status === "FAIL",
  ).length;
  await expect(page.locator("#rows .row")).toHaveCount(count);
  await page.locator("#reset-repositories").click();
  await expect(page.locator("#rows .row")).toHaveCount(pq.repos.length);
  await expect(page.locator("#search-input")).toBeFocused();
});
test("section menu links to the Constellation evidence of every repository", async ({
  page,
}) => {
  expect(con.repos.map((r) => r.repo).sort()).toEqual(
    pq.repos.map((r) => r.repo).sort(),
  );
  await page.goto(reportPath("coinbase/cdp-sdk"));
  await page.getByRole("button", { name: "Sections" }).click();
  await page.locator('#sections a[href="#constellation"]').click();
  await expect(page.locator("#constellation")).toBeInViewport();
});
test("missing page offers working recovery links", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page).toHaveTitle(/Page not found/);
  await page.getByRole("link", { name: "Find a repository" }).click();
  await expect(page.locator("#search-input")).toBeInViewport();
});

test("returning to filters keeps the current category", async ({ page }) => {
  await page.goto("/#repositories");
  const filter = page.locator("#category");
  await filter.selectOption({ label: "Core SDKs & Frameworks" });
  await page.locator("#rows .row:visible").last().scrollIntoViewIfNeeded();
  const link = page.getByRole("link", { name: "Back to repository filters" });
  await expect(link).toBeInViewport();
  await link.click();
  await expect(filter).toBeInViewport();
  await expect(filter).toHaveValue("Core SDKs & Frameworks");
});

test("copies the exact verification command for each report index", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/repositories/anza-xyz/kit/");
  for (const id of ["pq-evidence", "constellation"]) {
    const area = page
      .locator("#" + id + " details")
      .filter({ hasText: "Reproduce the source check" });
    await area.locator("summary").click();
    await area.getByRole("button", { name: /^Copy: / }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(
        "python3 -m verification.replay anza-xyz/kit" +
          (id === "constellation" ? " --index constellation" : ""),
      );
  }
});

test("the Kit report separates the scored release from preview builds", async ({
  page,
}) => {
  const kit = pq.repos.find((repo) => repo.repo === "anza-xyz/kit")!;
  const proof = kit.runtime_evidence!;
  await page.goto(reportPath(kit.repo));
  const summary = page.locator(".runtime-summary");
  await expect(summary).toContainText(
    `Source ${kit.source_points}/50 · V2 8 KiB ${kit.runtime_points}/20 · 12 KiB ${kit.kib12_points}/10 · PQ runtime ${kit.pq_runtime_points}/20`,
  );
  for (const build of proof.experimental ?? []) {
    await expect(summary).toContainText(
      `Experimental ${build.version} passed ${build.passed} of ${proof.fixtures}`,
    );
  }
  await summary.locator("summary").click();
  await expect(summary.locator("li")).toHaveCount(proof.fixtures);
  for (const item of proof.outcomes) {
    await expect(
      summary.locator("li").filter({ hasText: item.transaction.slice(0, 12) }),
    ).toContainText(item.bytes.toLocaleString("en-US") + " B");
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test("project tests list every result and link from the report", async ({
  page,
}) => {
  await page.goto("/transactions/");
  const section = page.locator("#project-tests");
  const manifest = Object.keys(projects);
  await expect(section.locator("tbody tr")).toHaveCount(manifest.length);
  const passing = pq.repos
    .filter((r) => manifest.includes(r.repo) && r.runtime_status === "PASSED")
    .map((r) => r.repo);
  expect(passing.length).toBeGreaterThan(0);
  await expect(section).toContainText(
    `${passing.length} of ${manifest.length} read every V2 transaction`,
  );
  for (const repo of passing)
    await expect(
      section
        .getByRole("row")
        .filter({ has: page.getByText(repo, { exact: true }) })
        .getByRole("cell")
        .nth(1),
    ).toHaveText("Works");
  for (const repo of ["solana-foundation/explorer", "apfitzge/agave"]) {
    const evidence = pq.repos.find(
      (row) => row.repo === repo,
    )!.runtime_evidence!;
    const date = section
      .getByRole("row")
      .filter({ has: page.getByText(repo, { exact: true }) })
      .locator("time");
    await expect(date).toHaveAttribute("datetime", evidence.tested_at);
    await expect(date).toHaveText(evidence.tested_at.slice(0, 10));
  }
  await page.goto("/repositories/solana-foundation/explorer/");
  const proof = page.locator(".runtime-summary");
  await expect(proof).toContainText("decodeWireTransaction");
  await expect(
    proof.getByRole("link", { name: "See compatibility tests" }),
  ).toHaveAttribute("href", "/transactions/#project-tests");
});

test.describe("two-track UX, URL deep-linking, filter recovery and report breadcrumbs", () => {
  test("renders Track 2 divider between separate ARIA lists in All view and respects mobile short-list rules", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/#repositories");
    const divider = page.locator("#rows .track-divider");
    await expect(divider).toHaveCount(1);
    await expect(divider).not.toHaveAttribute("role", "separator");
    await expect(divider).toContainText("Track 2");
    await expect(divider.locator('a[href="#scoring"]')).toBeVisible();

    // WAI-ARIA 1.2: every role="list" inside #rows has ONLY role="listitem" direct children,
    // and .track-divider sits between the Track 1 list and Track 2 list.
    const ariaCheck = await page.locator("#rows").evaluate((el) => {
      const lists = [...el.querySelectorAll('[role="list"]')];
      const allChildrenAreListitems = lists.every((listEl) =>
        [...listEl.children].every(
          (child) => child.getAttribute("role") === "listitem",
        ),
      );
      const dividerInsideList = Boolean(
        el.querySelector('[role="list"] .track-divider'),
      );
      const t1Rows = lists[0]
        ? [...lists[0].children].map(
            (c) =>
              c.querySelector(".runtime-state")?.textContent ===
              "Source-only track",
          )
        : [];
      const t2Rows = lists[1]
        ? [...lists[1].children].map(
            (c) =>
              c.querySelector(".runtime-state")?.textContent ===
              "Source-only track",
          )
        : [];
      return {
        listCount: lists.length,
        allChildrenAreListitems,
        dividerInsideList,
        t1AllTrack1: t1Rows.length > 0 && t1Rows.every((s) => !s),
        t2AllTrack2: t2Rows.length > 0 && t2Rows.every((s) => s),
      };
    });
    expect(ariaCheck).toEqual({
      listCount: 2,
      allChildrenAreListitems: true,
      dividerInsideList: false,
      t1AllTrack1: true,
      t2AllTrack2: true,
    });

    // Switching to Name A-Z or a single track hides the Track 2 divider and renders a single list.
    await page.locator("#sort").selectOption("name");
    await expect(divider).toHaveCount(0);
    await expect(page.locator('#rows [role="list"]')).toHaveCount(1);
    await page.locator("#sort").selectOption("high");
    await expect(divider).toHaveCount(1);

    await page.locator('.track-tabs button[data-track="tx"]').click();
    await expect(divider).toHaveCount(0);
    await page.locator('.track-tabs button[data-track="source"]').click();
    await expect(divider).toHaveCount(0);

    // Mobile <= 900px: divider is hidden when Track 2 starts >= 20, visible when < 20.
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/#repositories");
    await expect(divider).toBeHidden();
    await page.getByRole("button", { name: /^Show all \d+ repos/ }).click();
    await expect(divider).toBeVisible();

    await page.goto(
      "/?category=" +
        encodeURIComponent("DEXs & Aggregators") +
        "#repositories",
    );
    await expect(page.locator("#category")).toHaveValue("DEXs & Aggregators");
    await expect(divider).toBeVisible();
    await expect(page.locator("#rows .row").nth(19)).toBeVisible();
    await expect(page.locator("#rows .row").nth(20)).toBeHidden();
  });

  test("switching from a runtime or upstream filter to Programs & tools clears incompatible state", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/#repositories");
    const runtimeSelect = page.getByLabel("V2 runtime status");
    await runtimeSelect.selectOption("PASSED");
    await expect(runtimeSelect).toHaveValue("PASSED");

    const sourceCount = pq.repos.filter(
      (r) => "source_only" in r && r.source_only,
    ).length;
    await page.locator('.track-tabs button[data-track="source"]').click();
    await expect(runtimeSelect).toBeDisabled();
    await expect(runtimeSelect).toHaveValue("");
    await expect(page.locator("#repo-count")).toHaveText(String(sourceCount));
    await expect(page.locator("#rows button.row")).toHaveCount(sourceCount);
    await expect(page).toHaveURL(/\/\?track=source#repositories$/);
  });

  test("restores filters from URL query params, preserves external params, handles /constellation/, and recovers from empty state", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    // 1. Track 2 deep link + external query param preservation
    const sourceCount = pq.repos.filter(
      (r) => "source_only" in r && r.source_only,
    ).length;
    await page.goto("/?utm_source=test&track=source#repositories");
    await expect(
      page.locator('.track-tabs button[data-track="source"]'),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#repo-count")).toHaveText(String(sourceCount));
    await expect(page.locator(".active-filters .filter-chip")).toContainText([
      "Track: Programs & tools",
    ]);
    await expect(page).toHaveURL(/utm_source=test/);

    // Clearing the managed filter chip keeps utm_source intact.
    await page.locator(".active-filters .filter-chip").first().click();
    await expect(page.locator("#repo-count")).toHaveText(
      String(pq.repos.length),
    );
    await expect(page).toHaveURL(/\/\?utm_source=test#repositories$/);

    // 2. Failing source check deep link
    const offCurveFails = pq.repos.filter(
      (r) => r.checks.off_curve.status === "FAIL",
    ).length;
    await page.goto("/?signal=off_curve&coverage=FAIL#repositories");
    await expect(page.getByLabel("PQ source check")).toHaveValue("off_curve");
    await expect(page.getByLabel("Evidence level")).toHaveValue("FAIL");
    await expect(page.locator("#repo-count")).toHaveText(String(offCurveFails));
    await expect(page.locator(".active-filters .filter-chip")).toContainText([
      "Check: Off-curve ATA (Failed)",
    ]);

    // Removing chip resets filter and cleans URL query string.
    await page.locator(".active-filters .filter-chip").first().click();
    await expect(page.locator("#repo-count")).toHaveText(
      String(pq.repos.length),
    );
    await expect(page).toHaveURL(/\/#repositories$/);

    // 3. Track 1 + search deep link
    await page.goto("/?track=runtime&search=agave#repositories");
    await expect(
      page.locator('.track-tabs button[data-track="tx"]'),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#search-input")).toHaveValue("agave");
    await expect(page.locator(".active-filters .filter-chip")).toHaveCount(2);
    await expect(page.locator("#rows button.row").first()).toContainText(
      /agave/i,
    );

    // 4. Invalid params degrade safely to clean default state
    await page.goto(
      "/?track=bogus&upstream=nope&category=Nope&runtime=INVALID&signal=unknown&coverage=NOPE&sort=bad#repositories",
    );
    await expect(page.locator("#repo-count")).toHaveText(
      String(pq.repos.length),
    );
    await expect(page.locator(".active-filters")).toHaveCount(0);

    await expect(page).toHaveURL(/\/#repositories$/);

    // 5. Empty-state Reset all filters button (44px+ touch target)
    await page.locator("#search-input").fill("definitely-no-repo-match-999");
    await expect(page.locator("#repo-count")).toHaveText("0");
    const emptyReset = page.locator(".empty-reset-btn");
    await expect(emptyReset).toBeVisible();
    expect((await emptyReset.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await emptyReset.click();
    await expect(page.locator("#repo-count")).toHaveText(
      String(pq.repos.length),
    );
    await expect(page.locator("#search-input")).toBeFocused();

    // 6. /constellation/ ignores PQ-only params safely while honoring its own checks
    const conDynamicPass = con.repos.filter(
      (r) => r.checks.dynamic_compute.status === "PASS",
    ).length;
    await page.goto(
      "/constellation/?signal=dynamic_compute&coverage=PASS&track=source&upstream=all&runtime=PASSED&utm_source=con#repositories",
    );
    await expect(page.getByLabel("Constellation check")).toHaveValue(
      "dynamic_compute",
    );
    await expect(page.getByLabel("Evidence level")).toHaveValue("PASS");
    await expect(page.locator("#repo-count")).toHaveText(
      String(conDynamicPass),
    );
    await expect(page).toHaveURL(/utm_source=con/);
    await expect(page).not.toHaveURL(/track=|upstream=|runtime=/);
  });

  test("KPI strip and every Upstream Blockers filter link match exact dashboard counts", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const offCurveFails = pq.repos.filter(
      (r) => r.checks.off_curve.status === "FAIL",
    ).length;
    const kpiLink = page.locator(
      '#kpi-strip a[href="/?signal=off_curve&coverage=FAIL#repositories"]',
    );
    await expect(kpiLink).toHaveText(`Filter ${offCurveFails} failed →`);
    await kpiLink.click();
    await expect(page).toHaveURL(
      /\/\?signal=off_curve&coverage=FAIL#repositories$/,
    );
    await expect(page.getByLabel("PQ source check")).toHaveValue("off_curve");
    await expect(page.getByLabel("Evidence level")).toHaveValue("FAIL");
    await expect(page.locator("#repo-count")).toHaveText(String(offCurveFails));

    // Verify header CTA (all blocked readers), all 6 shared upstream families, and standalone row.
    const expectedLinks: Array<{
      href: string;
      count: number;
      chipText: string;
    }> = [
      {
        href: "/?track=runtime&upstream=all#repositories",
        count: upstreamBlockers.totalBlockedRepos,
        chipText: "Upstream: All blocked readers",
      },
      ...upstreamBlockers.sharedFamilies.map((family) => ({
        href: `/?track=runtime&upstream=${encodeURIComponent(family.key)}#repositories`,
        count: family.totalBlocked,
        chipText: `Upstream: ${family.label}`,
      })),
      {
        href: "/?track=runtime&upstream=standalone#repositories",
        count: upstreamBlockers.standaloneFamilies.length,
        chipText: "Upstream: Individually tested",
      },
    ];

    await page.goto("/ecosystem/#upstream-blockers");
    for (const item of expectedLinks) {
      await expect(
        page.locator(`#upstream-blockers a[href="${item.href}"]`).first(),
      ).toBeVisible();
    }

    for (const item of expectedLinks) {
      await page.goto(item.href);
      await expect(page.locator(".active-filters .filter-chip")).toContainText([
        "Track: Transaction-handling",
        item.chipText,
      ]);
      await expect(page.locator("#repo-count")).toHaveText(String(item.count));
      await expect(page.locator("#rows button.row")).toHaveCount(item.count);
    }
  });

  test("repository reports show track-aware breadcrumbs and anchor jumps without mobile overflow", async ({
    page,
  }) => {
    // Track 2 repo report -> breadcrumb links back to ?track=source#repositories
    await page.goto("/repositories/solana-program/pq-key-registry/");
    const nav = page.getByRole("navigation", { name: "Repository navigation" });
    await expect(nav).toBeVisible();
    const t2Link = nav.getByRole("link", { name: "Track 2: Programs & tools" });
    await expect(t2Link).toHaveAttribute("href", "/?track=source#repositories");
    const jumpHrefs = await nav
      .locator(".report-jumps a")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    expect(jumpHrefs.slice(0, 2)).toEqual(["#pq-evidence", "#next-steps"]);
    await expect(page.locator("#next-steps")).toBeVisible();
    for (const link of await nav.locator("a").all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await t2Link.click();
    await expect(page).toHaveURL(/\/\?track=source#repositories$/);
    await expect(
      page.locator('.track-tabs button[data-track="source"]'),
    ).toHaveAttribute("aria-pressed", "true");

    // Track 1 repo report -> breadcrumb links back to ?track=runtime#repositories
    await page.goto("/repositories/solana-foundation/explorer/");
    const t1Link = page
      .getByRole("navigation", { name: "Repository navigation" })
      .getByRole("link", { name: "Track 1: Transaction-handling" });
    await expect(t1Link).toHaveAttribute(
      "href",
      "/?track=runtime#repositories",
    );
    await t1Link.click();
    await expect(page).toHaveURL(/\/\?track=runtime#repositories$/);
    await expect(
      page.locator('.track-tabs button[data-track="tx"]'),
    ).toHaveAttribute("aria-pressed", "true");

    // Zero horizontal overflow at 320px and 375px across home (hydrated filtered + empty) and repo report
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto("/?track=runtime&search=agave#repositories");
      await expect(page.locator(".active-filters .filter-chip")).toHaveCount(2);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);

      await page.locator("#search-input").fill("no-match-mobile-overflow-test");
      await expect(page.locator(".empty-reset-btn")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);

      await page.goto("/repositories/solana-foundation/explorer/");
      await expect(
        page.getByRole("navigation", { name: "Repository navigation" }),
      ).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  });
});

test("dashboard accepts input only after URL filters are restored", async ({
  page,
}) => {
  let resume!: () => void;
  const scripts = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/_next/static/**/*.js", async (route) => {
    await scripts;
    await route.continue();
  });
  const input = page.locator("#search-input");
  await page.goto(
    "/?search=agave&upstream=constructor&runtime=toString#repositories",
    { waitUntil: "commit" },
  );
  try {
    await expect(input).toBeVisible();
    await expect(input).toBeDisabled();
    await expect(page.locator("#sort")).toBeDisabled();
  } finally {
    resume();
  }
  await expect(input).toBeEnabled();
  await expect(page.locator("#sort")).toBeEnabled();
  await expect(input).toHaveValue("agave");
  await expect(page).toHaveURL(/\/\?search=agave#repositories$/);
  await input.fill("no-repo-with-this-name-999");
  await expect(page.locator("#repo-count")).toHaveText("0");
});
