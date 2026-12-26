import { expect, test } from "@playwright/test";
import snapshot from "../data/scoreboard.json";
import sdkResults from "../compat/results.json";
import invalid from "../compat/invalid.json";
import providers from "../compat/providers/providers.json";
import wires from "../compat/wires.json";
import study from "../replay/blocks.json";
import matrix from "../compat/matrix.json";
import { transactions } from "../replay/results.json";
import {
  programs_verified_slot,
  programs,
  programs_verified_at_utc,
  summary as exposureSummary,
  sbpf_v3_only,
} from "../public/mainnet-exposure.json";
import cryptography from "../public/mainnet-cryptography.json";
import { readFile } from "node:fs/promises";
import { serializeMessageV2 } from "../lib/sdk/txv2";
import {
  ED25519_TYPED_SLOT_BYTES,
  ML_DSA_44_TYPED_SLOT_BYTES,
} from "../lib/sdk/constants";

// Encode each preset with the repository's TxV2 serializer instead of
// repeating the simulator's arithmetic.
function encodedSize(
  accounts: number,
  accountRefs: number[],
  dataBytes: number,
  priorityFee: bigint | undefined,
  pqSigners: number,
  edSigners: number,
) {
  const message = serializeMessageV2({
    header: {
      numRequiredSignatures: pqSigners + edSigners,
      numReadonlySignedAccounts: 0,
      numReadonlyUnsignedAccounts: 1,
    },
    config: {
      computeUnitLimit: 200_000,
      loadedAccountsDataSizeLimit: 64 * 1024 * 1024,
      priorityFee,
    },
    lifetimeSpecifier: new Uint8Array(32),
    accountKeys: Array.from({ length: accounts }, () => new Uint8Array(32)),
    instructions: accountRefs.map((refs, index) => ({
      programIdIndex: accounts - 1,
      accountKeyIndexes: new Uint8Array(refs),
      data: new Uint8Array(index === 0 ? dataBytes : 0),
    })),
  });
  return (
    message.length +
    pqSigners * ML_DSA_44_TYPED_SLOT_BYTES +
    edSigners * ED25519_TYPED_SLOT_BYTES
  );
}
const presetSizes = {
  transfer: encodedSize(3, [2], 12, undefined, 1, 0),
  jupiter: encodedSize(27, [55, 0, 0, 0, 0, 0, 0, 0], 197, 1n, 1, 0),
  multisig: encodedSize(7, [5, 0], 21, 1n, 2, 0),
  hybrid: encodedSize(7, [5, 0], 21, 1n, 1, 1),
};

test("simulator presets match the sampled mainnet transactions", () => {
  const sampled = (prefix: string) =>
    transactions.find((tx) => tx.signature.startsWith(prefix))!;
  expect(presetSizes.transfer).toBe(3898);
  expect(presetSizes.jupiter).toBe(sampled("3avwQwwq").wire_a);
  expect(presetSizes.multisig).toBe(sampled("5NKZ5Dws").wire_b);
  expect(presetSizes.hybrid).toBe(sampled("5NKZ5Dws").wire_a);
});

test.describe("readiness dashboard", () => {
  test("renders the canonical snapshot and labels low scores as source coverage", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Solana PQ Readiness Index" }),
    ).toBeVisible();
    await expect(page.locator("#repo-count")).toHaveText(
      String(snapshot.repos.length),
    );

    await page.locator("#search-input").fill("Drift Protocol v2");
    const row = page.locator("#rows button.row").first();
    await expect(row).toContainText("Drift Protocol v2");
    await expect(row).toContainText("Minimal");
  });

  test("filters, sorts, and expands repository evidence", async ({ page }) => {
    await page.goto("/");
    await page.locator("#search-input").fill("marginfi TS SDK");
    await expect(page.locator("#repo-count")).toHaveText("1");

    const row = page.locator("#rows button.row").first();
    await row.click();
    await expect(page.locator("#rows .details")).toContainText(
      "marginfi TS SDK",
    );
    await expect(page.locator("#rows .details")).toContainText(
      "@solana/kit usage",
    );

    await page.locator("#search-input").fill("");
    await page
      .locator("#category")
      .selectOption({ label: "Core SDKs & Frameworks" });
    await expect(page.locator("#repo-count")).not.toHaveText("0");
    await page.locator("#sort").selectOption("high");
    const coreRepos = snapshot.repos.filter(
      (r) => r.category === "Core SDKs & Frameworks",
    );
    const bestTrack1 = Math.max(
      ...coreRepos
        .filter((r) => !("source_only" in r && r.source_only))
        .map((r) => r.score),
    );
    await expect(page.locator("#rows .score").first()).toContainText(
      new RegExp(bestTrack1 + "/100"),
    );
    // Verify Track 1 is sorted descending followed by Track 2 sorted descending.
    const rendered = await page.locator("#rows button.row").evaluateAll((els) =>
      els.map((el) => ({
        score: Number(
          el.querySelector(".score em")?.textContent?.split("/")[0] ?? "0",
        ),
        sourceOnly:
          el.querySelector(".runtime-state")?.textContent ===
          "Source-only track",
      })),
    );
    const firstT2 = rendered.findIndex((r) => r.sourceOnly);
    expect(firstT2).toBeGreaterThan(0);
    const t1Scores = rendered.slice(0, firstT2).map((r) => r.score);
    const t2Scores = rendered.slice(firstT2).map((r) => r.score);
    expect(rendered.slice(firstT2).every((r) => r.sourceOnly)).toBe(true);
    expect(t1Scores).toEqual([...t1Scores].sort((a, b) => b - a));
    expect(t2Scores).toEqual([...t2Scores].sort((a, b) => b - a));

    // Track filter buttons slice to Track 1 or Track 2 cleanly.
    await page.locator('.track-tabs button[data-track="source"]').click();
    const expectedT2 = coreRepos.filter(
      (r) => "source_only" in r && r.source_only,
    ).length;
    await expect(page.locator("#repo-count")).toHaveText(String(expectedT2));
    await expect(page.locator("#rows .score").first()).toContainText("100/100");
    await page.locator('.track-tabs button[data-track="tx"]').click();
    await expect(page.locator("#repo-count")).toHaveText(
      String(coreRepos.length - expectedT2),
    );
    await page.locator("#reset-repositories").click();
    await expect(page.locator("#repo-count")).toHaveText(
      String(snapshot.repos.length),
    );
  });

  test("exports the currently filtered repositories as CSV", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator("#search-input").fill("marginfi TS SDK");
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#export").click();
    const download = await downloadPromise;
    const path = await download.path();
    const csv = await readFile(path!, "utf8");
    expect(csv).toContain("Protocol");
    expect(csv).toContain("marginfi TS SDK");
    expect(csv).not.toContain("LiteSVM");
  });

  test("shows the recorded mainnet verification and replay sample", async ({
    page,
  }) => {
    await page.goto("/ecosystem/");
    const exposure = page.locator("#mainnet-exposure");
    await expect(exposure.locator(".sim-eyebrow")).toContainText(
      programs_verified_slot.toLocaleString("en-US"),
    );
    await expect(exposure.locator(".sim-eyebrow")).toContainText(
      programs_verified_at_utc.slice(0, 16).replace("T", " "),
    );
    const newest = Math.max(
      ...programs.map((program) => program.last_deployed_slot ?? 0),
    );
    expect(newest).toBeLessThanOrEqual(programs_verified_slot);
    for (const [type, count] of [
      ["IMMUTABLE", exposureSummary.immutable_count],
      ["PDA_OR_MULTISIG", exposureSummary.pda_or_multisig_count],
      ["EOA_ON_CURVE", exposureSummary.eoa_on_curve_count],
    ] as const) {
      expect(programs.filter((p) => p.classification === type)).toHaveLength(
        count,
      );
      await expect(exposure.locator(".replay-kpis")).toContainText(
        `${count} / ${programs.length}`,
      );
    }
    for (const name of ["PumpSwap", "Meteora DAMM v2", "Velocity"])
      await expect(exposure.locator("#exposure-programs-table")).toContainText(
        name,
      );
    await expect(exposure.locator("#exposure-programs-table")).toContainText(
      newest.toLocaleString("en-US"),
    );
    await page.goto("/transactions/");
    const replay = page.locator("#replay");
    const all = study.groups["All non-vote transactions"];
    const wallets = all.schemes.ml_dsa_44.wallets;
    expect(all.transactions).toBe(
      study.blocks.reduce((sum, block) => sum + block.transactions, 0),
    );
    await expect(replay).toContainText(
      `all ${all.transactions.toLocaleString("en-US")} non-vote transactions`,
    );
    await expect(replay).toContainText(
      `${wallets.over["8192"].count.toLocaleString("en-US")} transactions · 95% interval`,
    );
    const batch = study.largest_batch;
    expect(batch.without["8192"].count + batch.count).toBe(
      wallets.over["8192"].count,
    );
    await expect(replay).toContainText(
      `${batch.without["8192"].pct.toFixed(2)}% without the largest batch`,
    );
    await expect(replay).toContainText(
      `${batch.over_12288.toLocaleString("en-US")} of the ${wallets.over["12288"].count.toLocaleString("en-US")} transactions over 12,288 B`,
    );
    await expect(
      replay.getByRole("row", { name: /^Jupiter v6/ }),
    ).toContainText(
      study.groups["Jupiter v6"].transactions.toLocaleString("en-US"),
    );
  });

  test("lists the invalid transactions each SDK lets through", async ({
    page,
  }) => {
    // The node refused every invalid transaction and accepted every valid one.
    for (const v of invalid.vectors)
      expect(v.node === "ok", `${v.format} ${v.name}`).toBe(v.kind === "valid");
    await page.goto("/transactions/");
    const rows = page.locator("#invalid-tests tbody tr");
    await expect(rows).toHaveCount(19);
    const go = rows.filter({ hasText: "solana-go" });
    const missed = sdkResults.invalid.filter(
      (r) =>
        r.sdk === "solana-go" &&
        r.format === "v1" &&
        r.refused_by === "nothing" &&
        invalid.vectors.some(
          (v) => v.format === "v1" && v.name === r.vector && v.kind !== "valid",
        ),
    );
    await go.locator("summary").click();
    await expect(go.locator("li")).toHaveText(missed.map((r) => r.vector));
    // Kit shows the fee payer as the program when an unknown config bit is set.
    const kit = sdkResults.invalid.filter(
      (r) => r.sdk === "@solana/kit" && r.format === "v1" && "program" in r,
    );
    const shown = (name: string) =>
      new Set(kit.filter((r) => r.vector === name).map((r) => r.program));
    expect(shown("One signer, one instruction")).toEqual(
      new Set(["11111111111111111111111111111111"]),
    );
    expect(shown("Unknown config bit set")).toEqual(
      shown("Fee payer used as the program"),
    );
  });

  test("lists what each provider SDK installs", async ({ page }) => {
    await page.goto("/transactions/");
    const rows = page.locator("#provider-tests tbody tr");
    const listed = providers.packages.filter((p) => p.libraries.length);
    await expect(rows).toHaveCount(listed.length);
    for (const { name, libraries } of listed)
      for (const { version } of libraries)
        await expect(
          rows.filter({ has: page.getByText(name, { exact: true }) }),
        ).toContainText(version);
    // Helius installs a Kit release that reads and writes V1 but not V2.
    const helius = rows.filter({ hasText: "helius-sdk" });
    await expect(helius.locator("td").nth(1)).toHaveText("Works");
    await expect(helius.locator("td").nth(2)).toHaveText("No");
  });

  test("shows what each SDK did with real transactions", async ({ page }) => {
    await page.goto("/transactions/");
    // The project table repeats some of these parsers.
    const table = page.locator("#sdk-tests table").filter({
      hasNot: page.getByText("anza-xyz/agave", { exact: true }),
    });
    const tested = new Map<string, { sdk: string; version: string }>();
    for (const { sdk, version } of sdkResults.tests)
      tested.set(`${sdk}\0${version}`, { sdk, version });
    for (const { sdk, version } of tested.values()) {
      const tests = sdkResults.tests.filter(
        (t) => t.sdk === sdk && t.version === version,
      );
      const row = table
        .getByRole("row")
        .filter({ hasText: sdk })
        .filter({ has: page.getByText(version, { exact: true }) });
      const formats = ["legacy", "v0", "v1", "v2"].map((format) => {
        const own = wires
          .filter((w) => w.format === format)
          .map((w) => w.transaction);
        return tests
          .filter((t) => own.includes(t.transaction))
          .every((t) => t.result === "ok");
      });
      await expect(row.getByText("Works", { exact: true })).toHaveCount(
        formats.filter(Boolean).length,
      );
    }
  });

  test("links every matrix result to its evidence", async ({ page }) => {
    await page.goto("/transactions/");
    const section = page.locator("#code-matrix");
    const cells = Object.values(matrix).flatMap((table) =>
      table.rows.flatMap(
        (row) => row.cells as ({ evidence: unknown[] } | null)[],
      ),
    );
    const rows = section.locator("tbody td:not(:first-child)");
    await expect(rows).toHaveCount(cells.length);
    for (const [i, cell] of cells.entries())
      if (cell?.evidence.length)
        await expect(rows.nth(i).locator("a").first()).toBeAttached();
    await expect(section.getByText("Not checked", { exact: true })).toHaveCount(
      cells.filter((cell) => !cell).length,
    );
    await expect(
      section.getByRole("row", { name: /^Phantom parsers/ }),
    ).toContainText("returns null");
  });

  test("keeps merged registry work in the recovery report", async ({
    page,
  }) => {
    await page.goto("/ecosystem/");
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
  });

  test("connects the unscored Starkraft prototype to recovery evidence and its tracked PR", async ({
    page,
  }) => {
    await page.goto("/ecosystem/");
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
    await expect(page).toHaveURL("/ecosystem/#wallet-recovery");
    await page.getByRole("link", { name: "View prototype and PR #7" }).click();
    await expect(page).toHaveURL("/ecosystem/#starkraft");
  });

  test("leads with the measured results", async ({ page }) => {
    await page.goto("/");
    const { ml_dsa_44 } = study.groups["All non-vote transactions"].schemes;
    await expect(
      page.getByRole("heading", {
        name: `${ml_dsa_44.wallets.over["8192"].pct.toFixed(1)}% of sampled mainnet transactions`,
      }),
    ).toBeVisible();
    await page.getByRole("link", { name: /SDK tests/ }).click();
    await expect(page).toHaveURL("/transactions/#sdk-tests");
    await expect(page.locator("#sdk-tests")).toBeInViewport();
  });

  test("lists quantum risks beyond wallet signatures", async ({ page }) => {
    await page.goto("/research/#beyond-signatures");
    const table = page.locator(".beyond-table");
    await expect(table.locator("tbody tr")).toHaveCount(3);
    const { with_bls_key, with_stake } = cryptography.validators;
    await expect(table).toContainText(
      `${with_bls_key} of ${with_stake} validators`,
    );
    for (const link of await table.locator("a").all())
      await expect(link).toHaveAttribute("href", /\/blob\/[0-9a-f]{40}\//);
  });

  test("shows which folders of a multi-chain repository were scanned", async ({
    page,
  }) => {
    const repo = snapshot.repos.find((r) => r.repo === "BitGo/BitGoJS")!;
    await page.goto("/repositories/bitgo/bitgojs/");
    for (const index of ["#pq-evidence", "#constellation"])
      await expect(page.locator(index)).toContainText(
        (repo as { scanned_paths?: string[] }).scanned_paths![0],
      );
  });

  test("filters mainnet exposure rows", async ({ page }) => {
    await page.goto("/ecosystem/");
    const exposureRows = page.locator("#exposure-programs-table tbody tr");
    const allCount = await exposureRows.count();
    await page
      .locator('#exposure-filters button[data-exp-filter="EOA_ON_CURVE"]')
      .click();
    await expect(
      page.locator("#exposure-programs-table tbody tr:not([hidden])"),
    ).toHaveCount(exposureSummary.eoa_on_curve_count);
    expect(allCount).toBe(programs.length);
  });

  test("separates programs that must be rebuilt for sBPF v3", async ({
    page,
  }) => {
    const older = programs.filter(
      (p) => p.sbpf_version !== null && p.sbpf_version < 3,
    );
    const rebuild = older.filter((p) => p.classification !== "IMMUTABLE");
    expect(rebuild).toHaveLength(exposureSummary.needs_v3_rebuild_count);
    // Mainnet refuses older bytecode after this slot, so a later deploy would mean we misread a program.
    for (const p of older)
      expect(p.last_deployed_slot ?? 0).toBeLessThan(
        sbpf_v3_only.active_since_slot,
      );
    await page.goto("/ecosystem/");
    await expect(
      page.locator("#exposure-programs-table").getByText("Rebuild to upgrade"),
    ).toHaveCount(rebuild.length);
    await expect(page.locator("#mainnet-exposure")).toContainText(
      "Since December 10, 2026",
    );
  });

  test("shows wire sizes that match the TxV2 encoder", async ({ page }) => {
    await page.goto("/transactions/");
    const total = page.locator("#sim-total-bytes");
    for (const [preset, bytes] of Object.entries(presetSizes)) {
      await page.locator(`[data-preset="${preset}"]`).click();
      await expect(total).toHaveText(`${bytes.toLocaleString("en-US")} B`);
    }
    await page.locator('[data-preset="transfer"]').click();
    await page.locator("#sim-pq-signers").press("End");
    await expect(page.locator("#val-pq-signers")).toHaveText("3");
    // Three signers and one program need a fourth account.
    await expect(page.locator("#val-accounts")).toHaveText("4");
    await expect(total).toHaveText("11,398 B");
    await expect(page.locator("#sim-status-pill")).toContainText(
      "Exceeds 8,192 B",
    );
    await page.locator("#sim-pq-signers").press("Home");
    await expect(page.locator("#val-ed-signers")).toHaveText("1");
    await page.locator("#sim-fee").fill("9999999");
    await page.locator("#sim-fee").blur();
    await expect(page.locator("#sim-snippet")).toContainText(
      "priorityFeeLamports: 1000000n",
    );
  });

  test("opens and closes the methodology", async ({ page }) => {
    await page.goto("/");
    await page.locator("#methodology-btn").click();
    await expect(page.locator("#info")).toBeVisible();
    await expect(page.locator("#methodology-list li")).toHaveCount(5);
    await page.locator("#close-info").click();
    await expect(page.locator("#info")).not.toBeVisible();
  });

  test("keeps the dashboard usable on a narrow viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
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
    await page.goto("/");
    await expect(page.locator("#rows .row").first()).toHaveAccessibleName(
      /Off-curve.*TxV2.*kit usage.*\/100/,
    );
    const sort = page.locator("#sort");
    await expect(sort).toBeEnabled();
    await sort.focus();
    await expect(sort).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("combobox", { name: "PQ source check" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("combobox", { name: "V2 runtime status" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator("#skip-repos")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#mainnet-elf-layer")).toBeFocused();
  });

  test("keeps repository identities inside their rows at tablet width", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 930, height: 900 });
    await page.goto("/");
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
    await page.goto("/");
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

  test("rejects evidence whose runtime outcomes or size probes were tampered with", async ({
    page,
  }) => {
    await page.goto("/");
    const repo = snapshot.repos.find(
      (r) =>
        r.runtime_evidence?.size_probes &&
        r.runtime_evidence.outcomes.length > 0,
    );
    expect(repo).toBeDefined();
    await page.locator("#search-input").fill(repo!.repo);
    const row = page
      .locator("#rows button.row")
      .filter({ hasText: repo!.repo });
    let requests = 0;
    await page.route(`**/evidence/${repo!.head_sha}.json`, async (route) => {
      requests += 1;
      const body = structuredClone(repo!);
      if (requests === 1) {
        // Mutate an outcome byte length without changing scalar counts.
        body.runtime_evidence!.outcomes[0].bytes += 1;
      } else if (requests === 2) {
        // Mutate a nested size_probes count without changing outcomes or scalars.
        body.runtime_evidence!.size_probes!.exact_at_limit["12288"].passed ^= 1;
      }
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    });

    await row.click();
    await expect(page.getByRole("button", { name: /retry/i })).toBeVisible();
    await page.getByRole("button", { name: /retry/i }).click();
    await expect(page.getByRole("button", { name: /retry/i })).toBeVisible();
    await page.getByRole("button", { name: /retry/i }).click();
    await expect(page.locator("#rows .check")).toHaveCount(5);
    expect(requests).toBe(3);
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
  const { open_prs, closed_prs, open_prs_updated_at, ...published } = snapshot;
  const feed = await response.json();
  expect({
    ...feed,
    repos: feed.repos.map(({ support, ...repo }: { support: object }) => repo),
  }).toEqual(published);
  for (let i = 0; i < snapshot.repos.length; i += 24) {
    await Promise.all(
      snapshot.repos.slice(i, i + 24).map(async (repo) => {
        const evidence = await request.get(
          "/evidence/" + repo.head_sha + ".json",
        );
        expect(await evidence.json()).toEqual(repo);
      }),
    );
  }
});
test("answers post-quantum, 8 KiB and 12 KiB for every repository", async ({
  page,
  request,
}) => {
  const { repos } = await (await request.get("/data.json")).json();
  for (const repo of repos) {
    const { pq, kib8, kib12 } = repo.support;
    // Only a passed test earns a yes, and every answer says why.
    if (pq.answer === "YES") expect(repo.runtime_status).toBe("PASSED");
    if (repo.runtime_status === "FAILED")
      expect([pq.answer, kib8.answer, kib12.answer]).toEqual([
        "NO",
        "NO",
        "NO",
      ]);
    if (!repo.runtime_evidence)
      expect(
        repo.library_test?.passed === 0
          ? ["NO"]
          : ["BLOCKED", "UNKNOWN", "NOT_APPLICABLE"],
      ).toContain(pq.answer);
    for (const item of [pq, kib8, kib12]) expect(item.why).toMatch(/\.$/);
  }
  await page.goto("/");
  const row = (name: string) =>
    page
      .locator("#rows button.row")
      .filter({ has: page.getByText(name, { exact: true }) });
  await expect(row("solana-foundation/explorer").locator(".answer")).toHaveText(
    [/Yes$/, /Yes$/, /Yes$/],
  );
  // The parser reads 12 KiB, but the validator around it refuses the size.
  await expect(row("apfitzge/agave").locator(".answer")).toHaveText([
    /Yes$/,
    /Yes$/,
    /No$/,
  ]);
  await expect(row("anza-xyz/kit").locator(".answer")).toHaveText([
    /No$/,
    /No$/,
    /No$/,
  ]);
  await row("anza-xyz/kit").click();
  await expect(page.locator("#rows .support")).toContainText(
    "passed 0 of 3 tests at 12 KiB",
  );
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(row("anza-xyz/kit").locator(".answer").nth(1)).toHaveText(
    "8 KiB: No",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("opens a row of every V2 state", async ({ page }) => {
  await page.goto("/");
  const rows = page.locator('#rows [role="listitem"]');
  const states = new Set(
    await page
      .locator("#rows .runtime-state")
      .evaluateAll((all) => all.map((e) => e.getAttribute("data-runtime"))),
  );
  expect(states.size).toBeGreaterThan(3);
  for (const state of states) {
    const row = rows
      .filter({ has: page.locator(`[data-runtime="${state}"]`) })
      .first();
    await row.locator("button.row").click();
    await expect(row.locator(".support")).toBeVisible();
    await expect(row.locator(".runtime-summary")).toBeVisible();
  }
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

test("failed released V2 decoder caps the score and exposes both measurements", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#search-input").fill("solana-foundation/kora");
  const row = page.locator("#rows button.row").first();
  await expect(row).toContainText("V2 read failed");
  await expect(row).toContainText("30/100");
  await row.click();
  const result = page
    .locator(".runtime-summary")
    .filter({ hasText: "kora-lib" });
  await expect(result).toContainText(
    "Source 45/50 · V2 8 KiB 0/20 · 12 KiB 0/10 · PQ runtime 0/20",
  );
  await expect(result.getByRole("link")).toHaveAttribute(
    "href",
    "/transactions/#project-tests",
  );
});

for (const [state, label] of [
  ["UNTESTED", "V2 not tested"],
  ["LIBRARY", "Library cannot read V2"],
])
  test(`${state} repositories cannot earn runtime credit in the table or export`, async ({
    page,
  }) => {
    await page.goto("/");
    const filter = page.getByRole("combobox", { name: "V2 runtime status" });
    await filter.selectOption(state);
    const count = snapshot.repos.filter(
      (r) =>
        r.runtime_status === "UNTESTED" &&
        !("no_reader" in r) &&
        "library_test" in r === (state === "LIBRARY"),
    ).length;
    await expect(page.locator("#repo-count")).toHaveText(String(count));
    await expect(page.locator("#rows .runtime-state")).toHaveCount(count);
    await expect(
      page.locator("#rows .runtime-state").filter({ hasText: label }),
    ).toHaveCount(count);
    // Every repository can have an answer, so this state can be empty.
    if (!count) return;
    const row = page.locator("#rows button.row").first();
    await row.click();
    await expect(page.locator("#rows .runtime-summary")).toContainText(
      "V2 8 KiB 0/20",
    );
    const saved = page.waitForEvent("download");
    await page.locator("#export").click();
    const data = await readFile(await (await saved).path(), "utf8");
    expect(data).toContain('"V2 status"');
    expect(
      data
        .split("\r\n")
        .slice(1)
        .every((line) => line.includes(`"${state}"`)),
    ).toBeTruthy();
    await page.locator("#reset-repositories").click();
    await expect(filter).toHaveValue("");
  });

test("compares the exact 12 KiB boundary with Edgenet and the encoder", async ({
  page,
}) => {
  await page.goto("/transactions/#simulator");
  await page.locator('[data-preset="target"]').click();
  for (const delta of [0, 1, -1]) {
    if (delta)
      await page
        .locator("#sim-data")
        .press(delta === 1 ? "ArrowRight" : "ArrowLeft");
    if (delta === -1) await page.locator("#sim-data").press("ArrowLeft");
    const bytes = encodedSize(4, [2], 902 + delta, undefined, 3, 0);
    expect(bytes).toBe(12288 + delta);
    await expect(page.locator("#sim-total-bytes")).toHaveText(
      bytes.toLocaleString("en-US") + " B",
    );
    await expect(page.locator("#th-target")).toContainText(
      delta === 0 ? "exact fit" : delta === 1 ? "1 B over" : "1 B free",
    );
    await expect(page.locator("#th-txv2")).toContainText(
      (4096 + delta).toLocaleString("en-US") + " B over",
    );
    await expect(page.locator("#sim-snippet")).toContainText("12 KiB model");
  }
  const probes = page.getByRole("table", { name: "Signed V2 size boundaries" });
  await expect(probes.locator("tbody tr")).toHaveCount(21);
  const twoSigners = probes.locator("tbody tr:nth-child(2)");
  await expect(twoSigners).toHaveCount(7);
  await expect(twoSigners.locator("td[data-result=exact]")).toHaveCount(4);
  const signerTable = page.getByRole("table", {
    name: "Modeled transaction counts by signer count",
  });
  await expect(signerTable.locator("tbody tr")).toHaveCount(
    study.signer_limits.length,
  );
  for (const [i, row] of study.signer_limits.entries()) {
    await expect(
      signerTable.locator("tbody tr").nth(i).locator("td").nth(2),
    ).toHaveText(
      (row.over["8192"] - row.over["12288"]).toLocaleString("en-US"),
    );
  }
  await expect(probes.getByText("Exact", { exact: true })).toHaveCount(8);
  await expect(
    probes.getByText("Wrong format", { exact: true }).first(),
  ).toBeVisible();
});

test("re-clicking simulator copy cancels the previous reset timer", async ({
  page,
}) => {
  const start = new Date("2026-12-25T00:00:00Z");
  await page.clock.install({ time: start });
  await page.addInitScript(() => {
    let copies = 0;
    Object.defineProperty(window, "__copyCalls", {
      get: () => copies,
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          copies += 1;
        },
      },
    });
  });
  await page.goto("/transactions/#simulator");
  const button = page.locator("#sim-copy-btn");
  await expect(button).toHaveText("Copy");
  await page.clock.pauseAt(new Date(start.getTime() + 60_000));

  await button.click();
  await expect(button).toHaveText("Copied");
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { __copyCalls: number }).__copyCalls,
      ),
    )
    .toBe(1);

  await page.clock.runFor(1_000);
  await expect(button).toHaveText("Copied");

  await button.click();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { __copyCalls: number }).__copyCalls,
      ),
    )
    .toBe(2);
  await expect(button).toHaveText("Copied");

  // Past the first 1,600 ms deadline (t=1,700 ms), still within the second timer.
  await page.clock.runFor(700);
  await expect(button).toHaveText("Copied");

  // Past the second 1,600 ms deadline (t=2,700 ms), the button returns to Copy.
  await page.clock.runFor(1_000);
  await expect(button).toHaveText("Copy");
});

test("explains the 50/20/10/20 PQ scoring rubric and links to #scoring across surfaces", async ({
  page,
}) => {
  await page.goto("/");
  const scoring = page.locator("#scoring");
  await expect(
    scoring.getByRole("heading", { name: "How PQ scoring works" }),
  ).toBeVisible();
  await expect(scoring).toContainText("100/100");
  await expect(scoring.locator(".pq-score-legend li")).toHaveText([
    "50 Source",
    "20 V2 8 KiB",
    "10 12 KiB",
    "20 PQ Signing",
  ]);
  await expect(scoring).toContainText("45/50");
  await expect(scoring).toContainText("30/100");
  await expect(
    scoring.getByRole("link", { name: "Lean formal proofs" }),
  ).toHaveAttribute("href", /\/blob\/main\/verification\/Scores\.lean$/);

  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 812 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("link", { name: "How scoring works" }).click();
  await expect(page).toHaveURL(/\/#scoring$/);
  await expect(scoring).toBeInViewport();

  await page.goto("/");
  await page.getByRole("button", { name: "Sections" }).click();
  await page
    .locator("#sections")
    .getByRole("link", { name: "Scoring rules" })
    .click();
  await expect(page).toHaveURL(/\/#scoring$/);
  await expect(scoring).toBeInViewport();

  await page.goto("/");
  await page.locator("#methodology-btn").click();
  await page
    .locator("#info")
    .getByRole("link", { name: "See the full 50/20/10/20 breakdown" })
    .click();
  await expect(page.locator("#info")).not.toBeVisible();
  await expect(page).toHaveURL(/\/#scoring$/);
  await expect(scoring).toBeInViewport();

  const firstRepo = `/repositories/${snapshot.repos[0].repo.toLowerCase()}/`;
  await page.goto(firstRepo);
  await page
    .getByRole("link", { name: "See how the 100-point score is formed" })
    .click();
  await expect(page).toHaveURL(/\/#scoring$/);
  await expect(page.locator("#scoring")).toBeInViewport();

  await page.goto(firstRepo);
  await page.getByRole("button", { name: "Sections" }).click();
  await page
    .locator("#sections")
    .getByRole("link", { name: "PQ scoring rules" })
    .click();
  await expect(page).toHaveURL(/\/#scoring$/);
  await expect(page.locator("#scoring")).toBeInViewport();
});
