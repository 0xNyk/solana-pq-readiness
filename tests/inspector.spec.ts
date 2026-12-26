import { expect, test, type Page } from "@playwright/test";
import { ed25519 } from "@noble/curves/ed25519.js";
import { readFile } from "node:fs/promises";
import squads from "../replay/squads-v4.json";
import study from "../replay/blocks.json";
import wires from "../compat/wires.json";
import migration from "../data/migration.json";
import capacity from "../replay/capacity.json";
import fees from "../replay/fees.json";
import inclusion from "../replay/inclusion.json";
import costs from "./fixtures/requested-costs.json";
import saved from "../public/replay-examples.json";
import replayRows from "../public/replay-rows.json";
import { encodeBase58 } from "../lib/sdk/pda";
import {
  fromBase64,
  newAccountSigners,
  rankPrice,
  readInput,
  rebuild,
  structuralLimits,
  wireSize,
} from "../lib/inspect";

type Example = {
  transaction: string;
  preBalances: number[];
  postBalances: number[];
  expected: Record<string, number>;
};
const savedExamples = saved as Record<string, Example>;
const examples = Object.entries(savedExamples);
const groups = [...Object.values(study.groups), squads.summary];
const jupiter = study.groups["Jupiter v6"].examples.rescued!;
const jupiterTx = rebuild(
  fromBase64(savedExamples[jupiter.signature].transaction),
);

/** Fail loudly if the page asks the network for anything we did not plan. */
async function blockRpc(page: Page) {
  const calls: string[] = [];
  await page.route(/publicnode|rpc\.example/, (route) => {
    calls.push(route.request().postData() ?? "");
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { jsonrpc: "2.0", id: 1, result: null },
    });
  });
  return calls;
}

test("rebuilds every example to the size the Python replay measured", () => {
  expect(replayRows.map((row) => row.signature).sort()).toEqual(
    Object.keys(saved).sort(),
  );
  const all = examples.map(([, e]) => rebuild(fromBase64(e.transaction)));
  expect(new Set(all.map((tx) => tx.format))).toEqual(
    new Set(["legacy", "v0", "V1"]),
  );
  expect(examples.some(([, e]) => e.expected.one_off_signers > 0)).toBe(true);
  for (const [signature, example] of examples) {
    const tx = rebuild(fromBase64(example.transaction));
    expect(
      {
        signers: tx.signers,
        one_off_signers: newAccountSigners(
          tx,
          example.preBalances,
          example.postBalances,
        ),
        accounts: tx.accounts,
        instructions: tx.instructions,
        message_bytes: tx.messageBytes,
      },
      signature,
    ).toEqual(example.expected);
  }
  for (const group of groups)
    for (const example of Object.values(group.examples))
      if (example)
        expect(saved).toHaveProperty([example.signature, "transaction"]);
});

test("rejects input that is not one whole transaction", () => {
  const raw = fromBase64(examples[0][1].transaction);
  expect(() => rebuild(raw.subarray(0, raw.length - 1))).toThrow(/ends early/);
  expect(() => rebuild(Uint8Array.from([...raw, 0]))).toThrow(/extra bytes/);
  expect(() => rebuild(new Uint8Array(200))).toThrow();
  expect(() => rebuild(Uint8Array.of(0x82))).toThrow(/already a V2/);
  expect(() => readInput(" ")).toThrow(/Paste/);
  expect(() => readInput("not a transaction!")).toThrow(/neither/);
  expect(readInput(` ${examples[0][0]}\n`)).toEqual({
    signature: examples[0][0],
  });
});

test("refuses a secret key and sends nothing", async ({ page }) => {
  // A throwaway key: 32 ones, then the public key they derive.
  const seed = new Uint8Array(32).fill(1);
  const key = encodeBase58(
    Uint8Array.from([...seed, ...ed25519.getPublicKey(seed)]),
  );
  await page.goto("/transactions/", { waitUntil: "networkidle" });
  const sent: string[] = [];
  page.on("request", (request) => sent.push(request.url()));
  await page.getByLabel("Signature or base64 transaction").fill(key);
  await page.getByRole("button", { name: "Check size" }).click();
  await expect(page.locator("#inspector [role=alert]")).toContainText(
    "secret key",
  );
  expect(sent).toEqual([]);
  await expect(page).not.toHaveURL(/sig=/);
});

test("reports V2 limits that a larger packet cannot lift", () => {
  const tx = rebuild(fromBase64(examples[0][1].transaction));
  expect(structuralLimits({ ...tx, accounts: 64, signers: 12 })).toEqual([]);
  expect(
    structuralLimits({
      ...tx,
      accounts: 65,
      signers: 13,
      instructions: 65,
    }).map((l) => l.label),
  ).toEqual(["accounts", "instructions", "signatures"]);
  expect(wireSize(tx, 3734, 1) - wireSize(tx, 65)).toBe(3734 - 65);
});

test("opens a shared link without asking an RPC node", async ({ page }) => {
  const calls = await blockRpc(page);
  await page.goto("/transactions/?sig=" + jupiter.signature);
  const table = page.getByRole("table", {
    name: "Size of this transaction as V2",
  });
  const row = table.getByRole("row", { name: /^ML-DSA-44/ });
  await expect(row).toContainText(
    wireSize(jupiterTx, 3734).toLocaleString("en-US") + " B",
  );
  await expect(row).toContainText("Needs 12 KiB");
  await expect(page.locator("#inspect-input")).toHaveValue(jupiter.signature);
  expect(calls).toEqual([]);
});

test("explains missing history and never sends pasted bytes", async ({
  page,
}) => {
  const calls = await blockRpc(page);
  await page.goto("/transactions/");
  const box = page.getByLabel("Signature or base64 transaction");
  const sampleRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/replay-examples.json")
      sampleRequests.push(request.url());
  });
  const missing = "1".repeat(64);
  await box.fill(missing);
  await box.press("Enter");
  await expect(page.locator("#inspector [role=alert]")).toContainText(
    "about 30 hours",
  );
  expect(calls).toHaveLength(1);
  expect(sampleRequests).toEqual([]);
  await expect(page).not.toHaveURL(/sig=/);

  const [signature, example] = examples[0];
  await page.goto("/transactions/?sig=" + signature);
  await expect(page.getByTestId("inspection")).toBeVisible();
  const sent: string[] = [];
  await page.waitForLoadState("networkidle");
  page.on("request", (request) => sent.push(request.url()));
  await box.fill(example.transaction);
  await page.getByRole("button", { name: "Check size" }).click();
  await expect(page.getByTestId("inspection")).toContainText("Pasted bytes");
  await expect(page).not.toHaveURL(/sig=/);
  await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
  expect(sent).toEqual([]);
  expect(calls).toHaveLength(1);
});

test("uses the chosen RPC node and shows its error", async ({ page }) => {
  await page.route("https://rpc.example/key", (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { error: { message: "rate limited" } },
    }),
  );
  await page.goto("/transactions/");
  await page.getByText("Use another RPC node").click();
  await page.getByLabel("RPC address").fill("https://rpc.example/key");
  await page.getByLabel("Signature or base64 transaction").fill("1".repeat(64));
  await page.getByRole("button", { name: "Check size" }).click();
  await expect(page.locator("#inspector [role=alert]")).toContainText(
    "rate limited",
  );
  await expect(page).not.toHaveURL(/rpc/);
});

test("every program row splits its results and links to a real transaction", async ({
  page,
}) => {
  await page.goto("/transactions/#by-program");
  const rows = page.locator("#by-program tbody tr");
  await expect(rows).toHaveCount(Object.keys(study.groups).length);
  for (const [i, [name, group]] of Object.entries(study.groups).entries()) {
    const wallets = group.schemes.ml_dsa_44.wallets;
    expect(wallets.fixed_by_12288.count + wallets.over["12288"].count).toBe(
      wallets.over["8192"].count,
    );
    await expect(rows.nth(i)).toContainText(name);
    const links = Object.values(group.examples).filter(Boolean);
    await expect(rows.nth(i).locator("a")).toHaveCount(links.length);
    for (const [kind, label] of [
      ["rescued", "Needs 12 KiB"],
      ["over", "Over 12 KiB"],
    ] as const) {
      const link = group.examples[kind];
      if (!link) continue;
      await expect(
        rows.nth(i).locator(`a[href="/transactions/?sig=${link.signature}"]`),
      ).toHaveText(`${label}, ${link.bytes.toLocaleString("en-US")} B`);
      const { transaction } = savedExamples[link.signature];
      expect(wireSize(rebuild(fromBase64(transaction)), 3734)).toBe(link.bytes);
    }
    const columns = [
      wallets.over["8192"],
      wallets.fixed_by_12288,
      wallets.over["12288"],
    ];
    for (const [column, share] of columns.entries())
      await expect(
        rows
          .nth(i)
          .locator("td")
          .nth(column + 1),
      ).toContainText(
        group.transactions < 100
          ? `${share.count} of ${group.transactions}`
          : share.pct.toFixed(2) + "%",
      );
  }
});

test("the CI workflow template stays pinned and downloadable", async ({
  page,
  request,
}) => {
  const file = await readFile("public/solpq.yml", "utf8");
  await page.goto("/developers/#ci-check");
  const workflow = page
    .locator("#ci-check")
    .getByRole("group", { name: "Workflow file" });
  await expect(workflow).toContainText("REPO: 'anza-xyz/agave'");
  await expect(workflow).toContainText("--index pq");
  await expect(workflow).toContainText("fail-on-regression");
  const actionText = await page
    .locator("#ci-check")
    .getByRole("group", { name: "Composite GitHub Action snippet" })
    .innerText();
  const actionRefs = [...actionText.matchAll(/uses: \S+@(\S+)/g)];
  expect(actionRefs.length).toBeGreaterThanOrEqual(2);
  for (const [, ref] of actionRefs) expect(ref).toMatch(/^[0-9a-f]{40}$/);
  expect(await (await request.get("/solpq.yml")).text()).toBe(file);
  for (const [, ref] of file.matchAll(/(?:uses: \S+@|ref: )(\S+)/g))
    expect(ref).toMatch(/^[0-9a-f]{40}$/);
});

test("migration times follow the chosen share of each block", async ({
  page,
}) => {
  await page.goto("/research/#migration-time");
  const section = page.locator("#migration-time");
  const row = section.getByRole("row", { name: /prove.*ML-DSA-44/i });
  const days = (share: "100" | "25") =>
    (migration.paths[1].seconds[share][2] / 86400).toFixed(1) + " days";
  await expect(row).toContainText(days("25"));
  await section.getByRole("button", { name: "Whole block" }).click();
  await expect(row).toContainText(days("100"));
});

test("block capacity follows the chosen data limit", async ({ page }) => {
  await page.goto("/research/#block-capacity");
  const section = page.locator("#block-capacity");
  const row = section.getByRole("row", { name: /^ML-DSA-44/ });
  const { kept } = capacity.schemes["ML-DSA-44"];
  const cell = (id: keyof typeof kept) => Math.round(kept[id][5]) + "%";
  const plot = section.getByRole("img");
  const tip = section.getByText(/^\d+M compute units/);
  // A fragment jump can move the plot after the first pointer event.
  await expect(async () => {
    await plot.hover();
    await expect(tip).toBeVisible({ timeout: 500 });
    expect((await tip.boundingBox())?.width).toBeLessThan(260);
  }).toPass({ timeout: 5000 });
  for (const [i, value] of kept.agave.entries())
    await expect(row.getByRole("cell").nth(i + 1)).toContainText(
      Math.round(value) + "%",
    );
  await section.getByRole("button", { name: /^Firedancer/ }).click();
  await expect(row.getByRole("cell").last()).toContainText(cell("firedancer"));
  await section.getByRole("button", { name: /^Proposed for Agave/ }).click();
  await expect(row.getByRole("cell").last()).toContainText(
    cell("agave-proposed"),
  );
});

test("prices size the way the Python fee model does", async ({ page }) => {
  expect(Object.keys(costs.examples).sort()).toEqual(Object.keys(saved).sort());
  for (const [signature, example] of examples) {
    const tx = rebuild(fromBase64(example.transaction));
    expect([tx.requestedCost, tx.newData], signature).toEqual(
      costs.examples[signature as keyof typeof costs.examples],
    );
  }
  for (const [name, { wire, cost, new_data }] of Object.entries(
    costs.by_hand,
  )) {
    const tx = rebuild(fromBase64(wire));
    expect([tx.requestedCost, tx.newData], name).toEqual([cost, new_data]);
  }
  // 10,000 units, 300 B today and 3,934 B after: one byte costs 50M / 5 MiB units.
  const tx = rebuild(fromBase64(examples[0][1].transaction));
  const plain = { ...tx, requestedCost: 10_000, newData: 0, signers: 1 };
  expect(
    rankPrice({ ...plain, originalBytes: 300, messageBytes: 200 }, 3734),
  ).toBeCloseTo(47_518 / 12_862, 10);
  await page.goto("/transactions/?sig=" + jupiter.signature);
  await expect(page.getByTestId("inspection")).toContainText(
    `producer ${rankPrice(jupiterTx, 3734).toFixed(1)} times as much`,
  );
});

test("fee table follows the chosen scheme and block limit", async ({
  page,
}) => {
  await page.goto("/research/#post-quantum-fees");
  const section = page.locator("#post-quantum-fees");
  const row = section
    .getByRole("table", { name: /same rank/ })
    .getByRole("row", { name: /^Small program calls/ });
  const cell = (n: number) => n.toFixed(n < 10 ? 1 : 0) + "x";
  await expect(row).toContainText(
    cell(fees.schemes["ML-DSA-44"]["50"].small.times[0]),
  );
  await section.getByRole("button", { name: "SLH-DSA-128s" }).click();
  await section.getByRole("button", { name: /^100M/ }).click();
  await expect(row).toContainText(
    cell(fees.schemes["SLH-DSA-128s"]["100"].small.times[0]),
  );
  const clients = section.getByRole("table", { name: /validator client/ });
  await expect(clients.getByRole("row")).toHaveCount(8);
  await expect(clients.getByRole("row", { name: /Harmonic/ })).toHaveCount(2);
});

test("overfull block table follows demand and share", async ({ page }) => {
  await page.goto("/research/#overfull-blocks");
  const section = page.locator("#post-quantum-fees");
  const row = section
    .getByRole("table", { name: /get into the block/ })
    .getByRole("row", { name: /^Swaps/ });
  const cells = (x: typeof start) =>
    [
      x.new_rule.swap[0],
      x.less_compute_today.swap[1],
      x.new_rule.swap[1],
      x.less_compute.swap[1],
    ].map((n) => Math.round(n) + "%");
  const start = inclusion.results["2"]["10"];
  await expect(row.locator(".num")).toHaveText(cells(start));
  await section.getByRole("button", { name: "3x a full block" }).click();
  await section.getByRole("button", { name: "Everyone switches" }).click();
  await expect(row.locator(".num")).toHaveText(
    cells(inclusion.results["3"]["100"]),
  );
});

test("tells V2 fixtures apart and reads every older format", () => {
  for (const { format, wire, bytes } of wires) {
    const read = () => rebuild(fromBase64(wire));
    if (format === "v2") expect(read).toThrow(/already a V2/);
    else expect(read().originalBytes).toBe(bytes);
  }
});
