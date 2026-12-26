import gates from "../data/gates.json";
import { expect, test } from "@playwright/test";

const query = (page: import("@playwright/test").Page) =>
  new URL(page.url()).searchParams;

test.describe("validator and protocol deep links", () => {
  test("keeps a validator selection reloadable and restores it with browser navigation", async ({
    page,
  }) => {
    await page.goto("/sync/?utm_source=upgrades#validator-upgrades");
    const section = page.locator("#validator-upgrades");
    const before = await section.locator("h3").innerText();
    const client = section
      .getByRole("button", { name: /Frankendancer/ })
      .filter({ hasText: /^Frankendancer/ });
    await client.click();
    const selected = await section.locator("h3").innerText();
    expect(selected).not.toBe(before);
    await expect(
      section.getByRole("link", { name: "Permalink" }),
    ).toHaveAttribute(
      "href",
      "/sync/?client=" + encodeURIComponent(selected) + "#validator-upgrades",
    );
    await expect(page).toHaveURL(/client=/);
    expect(query(page).get("utm_source")).toBe("upgrades");

    await page.reload();
    await expect(section.locator("h3")).toHaveText(selected);
    await page.goBack();
    await expect(section.locator("h3")).toHaveText(before);
    await page.goForward();
    await expect(section.locator("h3")).toHaveText(selected);
    await expect(
      section.getByRole("link", { name: /Release history/i }),
    ).toBeVisible();
  });

  test("preserves protocol search and gate filters, with a clear recovery", async ({
    page,
  }) => {
    await page.goto("/sync/?utm_source=protocol#protocol-map");
    const section = page.locator("#protocol-map");
    const search = section.getByPlaceholder("0759, Alpenglow or public key");
    await search.fill("Alpenglow");
    await expect(section.locator('[aria-pressed="true"]')).toBeVisible();
    expect(query(page).get("utm_source")).toBe("protocol");
    await section.getByLabel("Mainnet gate").selectOption("mapped");
    await expect(section.locator('[aria-pressed="true"]')).toBeVisible();
    await expect(section).toContainText(/Mainnet|No mainnet gate mapped/);
    expect(query(page).get("gate")).toBe("mapped");
    expect(query(page).get("simdSearch")).toBe("Alpenglow");
    const selected = await section.locator("[aria-pressed=true]").innerText();
    await page.reload();
    await expect(search).toHaveValue("Alpenglow");
    await expect(section.getByLabel("Mainnet gate")).toHaveValue("mapped");
    await expect(section.locator("[aria-pressed=true]")).toHaveText(selected, {
      useInnerText: true,
    });
    await section.getByRole("button", { name: "Clear filters" }).click();
    await expect(search).toHaveValue("");
    expect(query(page).has("gate")).toBe(false);
    expect(query(page).has("simdSearch")).toBe(false);
    await search.fill("no-match-for-solpq");
    await expect(
      section.getByRole("button", { name: /Clear filters/i }),
    ).toBeVisible();
    await section.getByRole("button", { name: /Clear filters/i }).click();
    await expect(search).toHaveValue("");
    await expect(section.getByLabel("Mainnet gate")).toHaveValue("");
    await expect(section.locator('[aria-pressed="true"]')).toBeVisible();
  });

  test("follows a SIMD implementation to its validator panel and back to the same proposal", async ({
    page,
  }) => {
    await page.goto("/sync/?utm_source=proposal&simd=0742#protocol-map");
    const protocol = page.locator("#protocol-map");
    await expect(protocol.locator("[aria-pressed=true]")).toContainText(
      /SIMD-0742/,
    );
    const firedancer = protocol.getByRole("link", { name: /^Firedancer$/ });
    await expect(firedancer).toHaveAttribute(
      "href",
      /client=firedancer-io%2Ffiredancer/,
    );
    await expect(firedancer).toHaveAttribute("href", /utm_source=proposal/);
    await firedancer.click();
    const validators = page.locator("#validator-upgrades");
    await expect(validators).toBeVisible();
    await expect(validators.locator("h3")).toContainText(
      "firedancer-io/firedancer",
    );
    const gates = validators.getByRole("link", { name: /feature gates/i });
    await gates.click();
    await expect(page).toHaveURL(/#protocol-map$/);
    expect(query(page).get("utm_source")).toBe("proposal");
    await expect(protocol.locator("[aria-pressed=true]")).toContainText(
      /SIMD-0742/,
    );
  });
});

test("matches the address and observed state on the same feature gate", async ({
  page,
}) => {
  const first =
    gates.features.find((a) =>
      gates.features.some(
        (b) => a.simd === b.simd && a.mainnet.state !== b.mainnet.state,
      ),
    ) ?? gates.features[0];
  const other = gates.features.find(
    (b) => first.simd === b.simd && first.mainnet.state !== b.mainnet.state,
  );
  const excluded =
    other?.mainnet.state ??
    (first.mainnet.state === "activated" ? "pending" : "activated");
  await page.goto("/sync/#protocol-map");
  const section = page.locator("#protocol-map");
  const search = section.getByRole("searchbox");
  await search.fill(first.address);
  await expect(section.getByText(first.address, { exact: true })).toBeVisible();
  if (other)
    await expect(section.getByText(other.address, { exact: true })).toHaveCount(
      0,
    );
  await section.getByLabel("Mainnet gate").selectOption(excluded);
  await expect(
    section.getByRole("button", { name: /No matching proposals/ }),
  ).toBeVisible();
  await search.fill("SIMD " + first.simd);
  if (other)
    await expect(
      section.getByText(other.address, { exact: true }),
    ).toBeVisible();
  await expect(section.getByText(first.address, { exact: true })).toHaveCount(
    0,
  );
});

test("repairs a proposal excluded by a saved search without moving sections", async ({
  page,
}) => {
  await page.goto(
    "/sync/?simd=0742&simdSearch=Alpenglow&gate=invalid#validator-upgrades",
  );
  await expect(page.locator("#protocol-map [aria-pressed=true]")).toContainText(
    /Alpenglow/i,
  );
  const params = query(page);
  expect(params.has("gate")).toBe(false);
  await expect(page.locator("#protocol-map [aria-pressed=true]")).toContainText(
    "SIMD-" + params.get("simd"),
  );
  expect(new URL(page.url()).hash).toBe("#validator-upgrades");
});

test("waits for Sync controls to restore URL state before enabling edits", async ({
  page,
}) => {
  let resume!: () => void;
  const scripts = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "script") await scripts;
    await route.continue();
  });
  await page.goto(
    "/sync/?simd=0742&project=anza-xyz%2Fagave#dependency-graph",
    { waitUntil: "commit" },
  );
  const quickSearch = page.getByRole("button", { name: "Search SolPQ" });
  const filters = page.locator("#dependency-graph select");
  const search = page.locator("#protocol-map input");
  try {
    await expect(quickSearch).toBeDisabled();
    await expect(filters.first()).toBeDisabled();
    for (const id of [
      "infrastructure",
      "validator-upgrades",
      "protocol-map",
      "dependency-graph",
    ]) {
      await expect(
        page.locator("#" + id + " [inert] a").first(),
      ).toBeAttached();
    }

    await expect(filters.last()).toBeDisabled();
    await expect(search).toBeDisabled();
    await expect(page.locator("#infrastructure input")).toBeDisabled();
    await expect(page.locator("#infrastructure select")).toBeDisabled();
    await expect(page.locator("#infrastructure button:enabled")).toHaveCount(0);
    await expect(
      page.locator("#validator-upgrades button").first(),
    ).toBeDisabled();
  } finally {
    resume();
  }
  await expect(quickSearch).toBeEnabled();
  await page.keyboard.press("Control+KeyK");
  await expect(
    page.getByRole("dialog", { name: "Search SolPQ" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(filters.last()).toBeEnabled();
  await expect(page.locator("#infrastructure h3")).toHaveText("anza-xyz/agave");
  await expect(
    page.locator(
      "#infrastructure [inert], #validator-upgrades [inert], #protocol-map [inert], #dependency-graph [inert]",
    ),
  ).toHaveCount(0);

  await expect(search).toBeEnabled();
  await expect(page.locator("#infrastructure input")).toBeEnabled();
  await expect(page.locator("#infrastructure button").first()).toBeEnabled();
  await expect(
    page.locator("#validator-upgrades button").first(),
  ).toBeEnabled();
  await expect(page.locator("#protocol-map [aria-pressed=true]")).toContainText(
    "SIMD-0742",
  );
  await filters.last().selectOption({ index: 1 });
  const release = await filters.last().inputValue();
  expect(release).not.toBe("");
  expect(query(page).get("release")).toBe(release);
  await page.reload();
  await expect(filters.last()).toHaveValue(release);
});
