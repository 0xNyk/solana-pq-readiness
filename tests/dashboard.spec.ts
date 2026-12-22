import { expect, test } from "@playwright/test";
import type { PullRequest } from "../lib/audit";
import snapshot from "../data/scoreboard.json";
import { transactions } from "../replay/results.json";
import {
  mainnet_slot,
  programs_verified_slot,
  programs,
  generated_at_utc,
} from "../public/mainnet-exposure.json";
import { readFile } from "node:fs/promises";

test.describe("readiness dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("renders the canonical snapshot and corrects low-score grade labels", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", { name: "Solana PQ Readiness Index" }),
    ).toBeVisible();
    await expect(page.locator("#repo-count")).toHaveText(
      String(snapshot.repos.length),
    );

    await page.locator("#search-input").fill("Drift Protocol v2");
    const row = page.locator("#rows button.row").first();
    await expect(row).toContainText("Drift Protocol v2");
    await expect(row).toContainText("Broken");
  });

  test("filters, sorts, and expands repository evidence", async ({ page }) => {
    await page.locator("#search-input").fill("marginfi TS SDK");
    await expect(page.locator("#repo-count")).toHaveText("1");

    const row = page.locator("#rows button.row").first();
    await row.click();
    await expect(page.locator("#rows .details")).toContainText(
      "marginfi TS SDK",
    );
    await expect(page.locator("#rows .details")).toContainText(
      "@solana/kit compatibility",
    );

    await page.locator("#search-input").fill("");
    await page
      .locator("#category")
      .selectOption({ label: "Core SDKs & Frameworks" });
    await expect(page.locator("#repo-count")).not.toHaveText("0");
    await page.locator("#sort").selectOption("high");
    await expect(page.locator("#rows .score").first()).toContainText("100/100");
    await expect(page.locator("#rows button.row").first()).toBeVisible();
  });

  test("exports the currently filtered repositories as CSV", async ({
    page,
  }) => {
    await page.locator("#search-input").fill("marginfi TS SDK");
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#export").click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).toBeTruthy();
    const csv = await readFile(path!, "utf8");
    expect(csv).toContain("Protocol");
    expect(csv).toContain("marginfi TS SDK");
    expect(csv).not.toContain("LiteSVM");
  });

  test("shows the recorded mainnet verification and replay sample", async ({
    page,
  }) => {
    await expect(page.locator("#mainnet-exposure")).toContainText(
      programs_verified_slot.toLocaleString("en-US"),
    );
    const exposure = page.locator("#mainnet-exposure");
    await expect(exposure.locator(".sim-eyebrow")).toContainText(
      mainnet_slot.toLocaleString("en-US"),
    );
    await expect(exposure.locator(".sim-eyebrow")).toContainText(
      generated_at_utc.slice(0, 16).replace("T", " "),
    );
    const newest = Math.max(
      ...programs.map((program) => program.last_deployed_slot ?? 0),
    );
    expect(newest).toBeLessThanOrEqual(mainnet_slot);
    expect(programs_verified_slot).toBeGreaterThanOrEqual(mainnet_slot);
    await expect(exposure.locator("#exposure-programs-table")).toContainText(
      newest.toLocaleString("en-US"),
    );
    const overLimit = transactions.filter((tx) => tx.wire_b > 8192).length;
    const replay = page.locator("#replay");
    await expect(replay).toContainText(
      `${overLimit} of ${transactions.length.toLocaleString("en-US")} above 8,192 B`,
    );
    for (const protocol of new Set(transactions.map((tx) => tx.protocol))) {
      const group = transactions.filter((tx) => tx.protocol === protocol);
      if (group.every((tx) => !tx.succeeded)) {
        await expect(replay).toContainText(
          `All ${group.length} sampled ${protocol} transactions failed on-chain.`,
        );
      }
    }
  });

  test("keeps merged registry work in the recovery report and out of the open PR feed", async ({
    page,
  }) => {
    const registry = "https://github.com/solana-program/pq-key-registry/pull/";
    const report = page.locator("#mainnet-exposure .recovery-table");
    await expect(report.locator(`a[href="${registry}68"]`)).toContainText(
      "Key index removed",
    );
    await expect(report.locator(`a[href="${registry}67"]`)).toContainText(
      "#67 (merged)",
    );
    await expect(report).toContainText("74 bytes");
    await expect(report).toContainText("4,056 of 4,096 bytes");
    for (const number of [67, 68]) {
      await expect(
        page.locator(`#pr-feed-list a[href="${registry}${number}"]`),
      ).toHaveCount(0);
    }
  });

  test("connects the unscored Starkraft prototype to recovery evidence and its tracked PR", async ({
    page,
  }) => {
    const repo = "blueshift-gg/starkraft";
    const url = `https://github.com/${repo}/pull/7`;
    const tracked = [...snapshot.open_prs, ...snapshot.closed_prs].filter(
      (pr) => pr.url === url,
    );
    expect(tracked).toHaveLength(1);
    expect(snapshot.repos.some((row) => row.repo === repo)).toBe(false);
    const card = page.locator("#community-prototypes #starkraft");
    await expect(card).toContainText("Unscored");
    await expect(card).toContainText("Experimental and unaudited");
    await expect(card.locator(`a[href="${url}"]`)).toHaveText(
      `PR #7 · ${tracked[0].status.toLowerCase()}`,
    );
    await card.getByRole("link", { name: "Compare recovery paths" }).click();
    await expect(page).toHaveURL("/#wallet-recovery");
    await page.getByRole("link", { name: "View prototype and PR #7" }).click();
    await expect(page).toHaveURL("/#starkraft");
    if (!tracked[0].closed_at) {
      await expect(page.locator(`#pr-feed-list a[href="${url}"]`)).toHaveCount(
        1,
      );
    }
  });

  test("filters open PRs and mainnet exposure rows", async ({ page }) => {
    const prFilter = page.locator(
      '#pr-scope-filters button[data-pr-scope="Core Client"]',
    );
    await prFilter.click();
    await expect(page.locator("#pr-summary")).toContainText("Core Client");
    await expect(page.locator("#pr-feed-list .pr-row")).toHaveCount(
      (snapshot.open_prs as PullRequest[]).filter(
        (p) => p.scope === "Core Client",
      ).length,
    );

    const exposureRows = page.locator("#exposure-programs-table tbody tr");
    const allCount = await exposureRows.count();
    await page
      .locator('#exposure-filters button[data-exp-filter="EOA_ON_CURVE"]')
      .click();
    await expect(
      page.locator("#exposure-programs-table tbody tr:not([hidden])"),
    ).toHaveCount(1);
    expect(allCount).toBeGreaterThan(1);
  });

  test("updates the TxV2 simulator and opens methodology", async ({ page }) => {
    await page.locator("#sim-pq-signers").press("End");
    await expect(page.locator("#val-pq-signers")).toHaveText("3");
    await expect(page.locator("#sim-total-bytes")).toContainText("7,420");
    await expect(page.locator("#sim-status-pill")).toContainText("4 KB");

    await page.locator('[data-pk-mode="inline"]').click();
    await expect(page.locator("#sim-status-pill")).toContainText("8,192 B");
    await page.locator('[data-preset="transfer"]').click();
    await expect(page.locator("#sim-total-bytes")).toHaveText("2,580 B");
    await page.locator("#sim-fee").fill("9999999");
    await page.locator("#sim-fee").blur();
    await expect(page.locator("#sim-snippet")).toContainText(
      "priorityFeeMicroLamports: 1000000n",
    );
    await page.locator("#methodology-btn").click();
    await expect(page.locator("#info")).toBeVisible();
    await expect(page.locator("#methodology-list li")).toHaveCount(5);
    await page.locator("#close-info").click();
    await expect(page.locator("#info")).not.toBeVisible();
  });

  test("keeps the dashboard usable on a narrow viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await expect(
      page.getByRole("heading", { name: "Solana PQ Readiness Index" }),
    ).toBeVisible();
    await expect(page.locator("#search-input")).toBeVisible();
    await expect(page.locator("#rows button.row").first()).toBeVisible();
  });

  test("keeps checks accessible on mobile and supports skipping the results", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator("#rows .row").first()).toHaveAccessibleName(
      /Off-curve.*TxV2.*kit compatibility.*\/100/,
    );
    await page.locator("#sort").focus();
    await page.keyboard.press("Tab");
    await expect(page.locator("#skip-repos")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#open-prs")).toBeFocused();
  });

  test("keeps repository identities inside their rows at tablet width", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 930, height: 900 });
    await page.reload();
    const overflow = await page.locator("#rows .identity").evaluateAll(
      (nodes) =>
        nodes.filter((node) => {
          const row = node.closest("button");
          return row !== null && node.scrollHeight > row.clientHeight;
        }).length,
    );
    expect(overflow).toBe(0);
  });

  test("retries malformed evidence and caches the successful result", async ({
    page,
  }) => {
    const repo = snapshot.repos[0];
    await page.locator("#search-input").fill(repo.repo);
    const row = page.locator("#rows button.row").filter({ hasText: repo.repo });
    let requests = 0;
    await page.route(`**/evidence/${repo.head_sha}.json`, async (route) => {
      requests += 1;
      if (requests === 1) {
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ repo: repo.repo, head_sha: repo.head_sha }),
        });
        return;
      }
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(repo),
      });
    });
    await row.click();
    await expect(page.getByRole("button", { name: /retry/i })).toBeVisible();
    await page.getByRole("button", { name: /retry/i }).click();
    await expect(page.locator("#rows .check")).toHaveCount(5);
    expect(requests).toBe(2);

    await row.click();
    await row.click();
    await expect(page.locator("#rows .check")).toHaveCount(5);
    expect(requests).toBe(2);
  });
});

test.describe("post-quantum workbench", () => {
  test("defers wallet code until the first Generate click", async ({
    page,
  }) => {
    await page.goto("/demo/", { waitUntil: "networkidle" });
    const scriptUrls = () =>
      page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((name) => /\.js(?:$|\?)/.test(name)),
      );
    const initialScripts = await scriptUrls();
    const address = page.locator("#pq-address");
    await page.locator("#btn-keygen").click();
    await expect(address).not.toHaveText("(click Generate)", {
      timeout: 30_000,
    });
    const afterFirstClick = await scriptUrls();
    expect(afterFirstClick.length).toBeGreaterThan(initialScripts.length);

    const previous = await address.innerText();
    await page.locator("#btn-keygen").click();
    await expect(address).not.toHaveText(previous);
    expect(await scriptUrls()).toEqual(afterFirstClick);
  });

  test("generates a wallet and verifies a SIWS-PQ signature", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/demo/");
    await page.locator("#btn-keygen").click();
    await expect(page.locator("#pq-address")).not.toHaveText(
      "(click Generate)",
      { timeout: 30_000 },
    );
    await expect(page.locator("#pq-offcurve")).toContainText(/yes/i);

    const signIn = page.locator("#btn-siws");
    await expect(signIn).toBeEnabled();
    await signIn.click();
    await expect(page.locator("#siws-status")).toContainText(
      /verified|success/i,
      { timeout: 30_000 },
    );
    await expect(page.locator("#siws-message")).not.toBeEmpty();

    await page.locator("#btn-siws-tamper").click();
    await expect(page.locator("#siws-status")).toContainText(
      "TAMPER REJECTED: FIPS 204 ML-DSA-44 signature verification failed",
    );
    await page.locator("#btn-txv2").click();
    await expect(page.locator("#tx-status")).toContainText("VERIFIED TxV2: 1");
    await page.locator("#chk-ed-cosigner").check();
    await page.locator("#btn-txv2").click();
    await expect(page.locator("#tx-status")).toContainText("VERIFIED TxV2: 2");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await page.locator("#btn-keygen").click();
    await expect(page.locator("#siws-message")).toBeEmpty();
    await expect(page.locator("#tx-table-body")).toBeEmpty();
    await expect(page.locator("#btn-siws-tamper")).toBeDisabled();
  });
});

test("exports one consistent snapshot and all pinned evidence", async ({
  request,
}) => {
  const response = await request.get("/data.json");
  expect(await response.json()).toEqual(snapshot);
  for (const repo of snapshot.repos) {
    const evidence = await request.get("/evidence/" + repo.head_sha + ".json");
    expect(await evidence.json()).toEqual(repo);
  }
});
test("serves the repository list without JavaScript", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto("/");
  await expect(page.locator("#rows .row")).toHaveCount(snapshot.repos.length);
  await page.close();
});

test("shows retry guidance on failed evidence loads and recovers", async ({
  page,
}) => {
  await page.goto("/");
  await page.route("**/evidence/*.json", (route) => route.abort(), {
    times: 1,
  });
  const row = page.locator("#rows .row").first();
  await row.click();
  await expect(page.locator("#rows .details")).toContainText("Reopen");
  await row.click();
  await row.click();
  await expect(page.locator("#rows .check")).toHaveCount(5);
  await page.locator("#search-input").fill("no-such-repository-xyz");
  await expect(page.locator("#rows")).toContainText("No matching repositories");
});
