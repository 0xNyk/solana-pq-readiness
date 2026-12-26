import { expect, test } from "@playwright/test";
import results from "../compat/results.json";
import wires from "../compat/wires.json";
import snapshot from "../data/scoreboard.json";
import { kib12CapFor, support, type Repository } from "../lib/audit";
import {
  agentPrompt,
  isReadOnlyParser,
  pathToMax,
  previewCliffs,
  previews,
  readOnly,
  rescoreUrl,
} from "../lib/path";
import { reportPath } from "../lib/site";

const repos = snapshot.repos as unknown as Repository[];

test("the steps of every repository add up to its maximum", () => {
  for (const repo of repos) {
    const { steps, max, capped } = pathToMax(repo);
    const total = steps.reduce((sum, step) => sum + step.gain, repo.score);
    expect(total, repo.repo).toBe(max);
    for (const step of steps) {
      if (step.key === "v2-read")
        expect(step.gain, repo.repo).toBeGreaterThanOrEqual(0);
      else expect(step.gain, repo.repo).toBeGreaterThan(0);
      expect(step.detail, repo.repo).toMatch(/\.$/);
    }
    if (capped) expect(steps[0].key).toMatch(/^v2/);
    expect(agentPrompt(repo)).toContain(repo.repo.toLowerCase());
  }
});

test("offers no V2 points for a function that can only read", () => {
  const format = new Map(
    wires.map((w) => [w.transaction, w.format] as [string, string]),
  );
  const found = repos.flatMap(({ runtime_evidence: t }) =>
    t &&
    results.projects.some(
      (r) =>
        r.sdk === t.package &&
        r.version === t.version &&
        format.get(r.transaction) === "legacy" &&
        r.result === "read only",
    )
      ? [t.package]
      : [],
  );
  expect(found.sort()).toEqual([...readOnly].sort());
});

test("distinguishes pure read-only parsers/explorers from write-capable SDKs and wallets", () => {
  const explorer = repos.find((r) => r.repo === "solana-foundation/explorer")!;
  const solanaParser = repos.find((r) => r.repo === "tkhq/solana-parser")!;
  const debridgeParser = repos.find(
    (r) => r.repo === "debridge-finance/solana-tx-parser-public",
  )!;
  const indexerRepo = repos.find((r) => r.tx_lifecycle?.role === "indexer")!;
  const gemWallet = repos.find((r) => r.repo === "gemwalletcom/wallet")!;
  const driftSdk = repos.find(
    (r) => r.runtime_evidence?.package === "@drift-labs/sdk",
  )!;
  const solanaPay = repos.find(
    (r) => r.runtime_evidence?.package === "@solana/pay",
  )!;

  expect(isReadOnlyParser(explorer)).toBe(true);
  expect(isReadOnlyParser(solanaParser)).toBe(true);
  expect(isReadOnlyParser(debridgeParser)).toBe(true);
  expect(isReadOnlyParser(indexerRepo)).toBe(true);
  expect(isReadOnlyParser(gemWallet)).toBe(false);
  expect(isReadOnlyParser(driftSdk)).toBe(false);
  expect(isReadOnlyParser(solanaPay)).toBe(false);

  // Pure read-only parsers/explorers/indexers verify ML-DSA-44 signatures against compat/pq-vectors.json rather than wallet signing.
  for (const parserRepo of [
    explorer,
    solanaParser,
    debridgeParser,
    indexerRepo,
  ]) {
    const pqStep = pathToMax(parserRepo).steps.find(
      (s) => s.key === "pq-runtime",
    )!;
    expect(pqStep.gain).toBe(20);
    expect(pqStep.title).toContain("verification");
    expect(pqStep.title).not.toContain("signing");
    expect(pqStep.detail).toContain("compat/pq-vectors.json");
    expect(pqStep.detail).toContain("no wallet signing required");
  }

  // tkhq/solana-parser V2 step clarifies it is a read-only transaction parser.
  const parserV2 = pathToMax(solanaParser).steps.find((s) => s.key === "v2")!;
  expect(parserV2.detail).toContain("read-only transaction parser");

  // Write-capable SDKs and wallets still require byte-for-byte write round-trip + signing and verification.
  for (const writeRepo of [gemWallet, driftSdk, solanaPay]) {
    const v2Step = pathToMax(writeRepo).steps.find((s) => s.key === "v2")!;
    expect(v2Step.detail).toContain("wallet or write-capable SDK");
    expect(v2Step.detail).toContain("byte-for-byte");

    const pqStep = pathToMax(writeRepo).steps.find(
      (s) => s.key === "pq-runtime",
    )!;
    expect(pqStep.gain).toBe(20);
    expect(pqStep.title).toContain("signing and verification");
    expect(pqStep.detail).toContain("byte-for-byte");
  }
});

// The home page counts possible blockers among the projects that never read a transaction.
test("only projects without a reader have an open question", () => {
  for (const repo of repos)
    if (support(repo).pq.answer === "BLOCKED")
      expect(repo.no_reader, repo.repo).toBeTruthy();
});

// The developer guide says so in plain text. Change it when this fails.
test("no stable library release reads V2 yet", () => {
  for (const { library_test: library } of repos)
    expect(library?.passed ?? 0).toBe(0);
  for (const repo of ["anza-xyz/kit", "solana-foundation/solana-web3.js"])
    expect(repos.find((r) => r.repo === repo)!.runtime_evidence!.passed).toBe(
      0,
    );
});

test("names only preview builds that passed every V2 fixture", () => {
  const passed = repos.flatMap(({ runtime_evidence: t }) =>
    (t?.experimental ?? [])
      .filter((b) => b.passed === t!.fixtures)
      .map((b) => [t!.package, b.version]),
  );
  expect(Object.fromEntries(passed)).toEqual(previews);
  expect(Object.keys(previews).length).toBeGreaterThan(0);
});

test("agentPrompt includes 12 KiB SIMD-0791 guidance, preview cliff warning, and exact CLI check command", () => {
  const cliffEntries = Object.values(previewCliffs);
  expect(cliffEntries.length).toBeGreaterThan(0);

  // Direct SDK repo with a detected preview cliff gets 12 KiB + cliff guidance + CLI check.
  for (const cliff of cliffEntries) {
    const directRepo = repos.find(
      (r) => r.runtime_evidence?.package === cliff.sdk,
    );
    if (!directRepo) continue;
    const prompt = agentPrompt(directRepo);
    expect(prompt).toContain("SIMD-0791");
    expect(prompt).toContain(
      `${cliff.maxExactBytes.toLocaleString("en-US")} B`,
    );
    expect(prompt).toContain("12,288 B");
    expect(prompt).toContain(
      `${cliff.firstFailBytes.toLocaleString("en-US")} B`,
    );
    expect(prompt).toContain(cliff.version);
    expect(prompt).toContain(
      `python3 ../solpq/solpq.py check . --repo ${directRepo.repo} --base HEAD`,
    );
  }

  // Downstream dependent of a cliff SDK also gets the preview cliff warning.
  const cliffDependent = repos.find(
    (r) => r.library_test?.package && previewCliffs[r.library_test.package],
  );
  expect(cliffDependent).toBeTruthy();
  if (cliffDependent) {
    const cliff = previewCliffs[cliffDependent.library_test!.package];
    const depPrompt = agentPrompt(cliffDependent);
    expect(depPrompt).toContain(
      `${cliff.firstFailBytes.toLocaleString("en-US")} B`,
    );
    expect(depPrompt).toContain(cliff.version);
    expect(depPrompt).toContain(
      `python3 ../solpq/solpq.py check . --repo ${cliffDependent.repo} --base HEAD`,
    );
  }

  // A repo with an active 8 KiB cap receives 12 KiB guidance even after passing V2 8 KiB.
  const cappedRepo = repos.find(
    (r) => kib12CapFor(r.repo)?.commit === r.head_sha,
  );
  if (cappedRepo) {
    const cappedPrompt = agentPrompt(cappedRepo);
    expect(cappedPrompt).toContain("SIMD-0791");
    expect(cappedPrompt).toContain(
      `python3 ../solpq/solpq.py check . --repo ${cappedRepo.repo} --base HEAD`,
    );
  }

  // A repo that already passed 12 KiB (kib12_points === 10) omits the 12 KiB warning while keeping the CLI check.
  const passed12k = repos.find((r) => (r.kib12_points ?? 0) >= 10);
  if (passed12k) {
    const passedPrompt = agentPrompt(passed12k);
    expect(passedPrompt).not.toContain("For 12 KiB (SIMD-0791)");
    expect(passedPrompt).toContain(
      `python3 ../solpq/solpq.py check . --repo ${passed12k.repo} --base HEAD`,
    );
  }
});

test("a report shows what is left, what it is worth and how to be rescored", async ({
  page,
}) => {
  const kit = repos.find((r) => r.repo === "anza-xyz/kit")!;
  await page.goto(reportPath(kit.repo));
  const heading = page.getByRole("heading", {
    name: `How to get from ${kit.score} to 100`,
  });
  await expect(heading).toBeVisible();
  const path = heading.locator("..");
  await expect(path.locator("li")).toHaveCount(pathToMax(kit).steps.length);
  await expect(path.locator("li").first()).toContainText("V2");
  await expect(
    path.getByRole("link", { name: "Ask for a new score on GitHub" }),
  ).toHaveAttribute("href", rescoreUrl(kit));
  await path.getByText("Copy these steps").click();
  await expect(
    path.getByRole("group", { name: "Prompt for your coding agent" }),
  ).toContainText("Never rename, move or hide code");
  await page.setViewportSize({ width: 390, height: 800 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  const pqNative = repos.find((r) => r.source_only && r.score === 100)!;
  expect(pathToMax(pqNative).steps).toEqual([]);
  await page.goto(reportPath(pqNative.repo));
  await expect(
    page.getByRole("heading", { name: "100/100 reached" }),
  ).toBeVisible();

  const breakageCapped = repos.find(
    (r) => r.source_only && (r.source_score ?? 0) > r.score,
  )!;
  expect(pathToMax(breakageCapped).breakageCapped).toBe(true);
  await page.goto(reportPath(breakageCapped.repo));
  await expect(
    page.getByRole("heading", {
      name: `How to get from ${breakageCapped.score} to 100`,
    }),
  ).toBeVisible();

  const txLifecycle = repos.find((r) => r.no_reader && !r.source_only)!;
  await page.goto(reportPath(txLifecycle.repo));
  await expect(
    page.getByRole("heading", {
      name: `How to get from ${txLifecycle.score} to 100`,
    }),
  ).toBeVisible();

  const explorer = repos.find((r) => r.repo === "solana-foundation/explorer")!;
  await page.goto(reportPath(explorer.repo));
  await expect(
    page.getByRole("heading", {
      name: `How to get from ${explorer.score} to 100`,
    }),
  ).toBeVisible();
});
