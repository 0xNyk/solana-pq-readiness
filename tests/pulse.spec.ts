import { expect, test } from "@playwright/test";

type PulseEvent = {
  id: string;
  category: string;
  title: string;
  at: string;
  href: string;
};

type PulseFeed = {
  events: PulseEvent[];
  unchanged: number;
};

const params = (page: import("@playwright/test").Page) =>
  new URL(page.url()).searchParams;

test.describe("SolPQ Pulse", () => {
  test("publishes a deduplicated, newest-first JSON feed", async ({
    request,
  }) => {
    const [pulseResponse, syncResponse] = await Promise.all([
      request.get("/pulse.json"),
      request.get("/sync.json"),
    ]);
    expect(pulseResponse.ok()).toBeTruthy();
    expect(syncResponse.ok()).toBeTruthy();

    const pulse = (await pulseResponse.json()) as PulseFeed;
    const sync = (await syncResponse.json()) as {
      changes: Array<{ kind?: string }>;
    };
    expect(Array.isArray(pulse.events)).toBeTruthy();
    expect(pulse.events.length).toBeGreaterThan(0);
    expect(pulse.unchanged).toBe(
      sync.changes.filter((change) => change.kind === "retested without change")
        .length,
    );

    const ids = pulse.events.map((event) => event.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const event of pulse.events) {
      expect(event.id).toEqual(expect.any(String));
      expect(event.category).toEqual(expect.any(String));
      expect(event.title).toEqual(expect.any(String));
      expect(event.href).toMatch(/^\//);
      expect(Number.isNaN(Date.parse(event.at))).toBeFalsy();
    }
    for (let index = 1; index < pulse.events.length; index += 1) {
      expect(Date.parse(pulse.events[index - 1].at)).toBeGreaterThanOrEqual(
        Date.parse(pulse.events[index].at),
      );
    }
  });

  test("publishes an Atom feed with the same event identities", async ({
    page,
    request,
  }) => {
    const [atomResponse, jsonResponse] = await Promise.all([
      request.get("/pulse.xml"),
      request.get("/pulse.json"),
    ]);
    expect(atomResponse.ok()).toBeTruthy();
    const xml = await atomResponse.text();
    const pulse = (await jsonResponse.json()) as PulseFeed;
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom"');
    expect(xml).toContain("<title>SolPQ Pulse</title>");
    expect(xml).toContain("<entry>");
    const entries = await page.evaluate((body) => {
      const feed = new DOMParser().parseFromString(body, "application/xml");
      if (feed.querySelector("parsererror")) throw Error("Invalid Atom XML");
      return [...feed.querySelectorAll("entry")].map((entry) => ({
        id: entry.querySelector("id")?.textContent,
        title: entry.querySelector("title")?.textContent,
      }));
    }, xml);
    expect(entries).toEqual(
      pulse.events.map(({ id, title }) => ({ id, title })),
    );
  });

  test("filters updates, preserves a deep link and restores it with Back", async ({
    page,
  }) => {
    await page.goto("/pulse/?utm_source=pulse-test");
    await expect(
      page.getByRole("heading", { name: "SolPQ Pulse" }),
    ).toBeVisible();
    const search = page.getByRole("searchbox", { name: "Search updates" });
    await expect(search).toBeVisible();
    for (const category of ["All", "Readiness", "Validators", "Protocol"]) {
      await expect(
        page.getByRole("button", { name: category, exact: true }),
      ).toBeVisible();
    }

    await page.getByRole("button", { name: "Validators", exact: true }).click();
    await expect.poll(() => params(page).get("category")).toBe("validators");
    await search.fill("release");
    await expect.poll(() => params(page).get("q")).toBe("release");
    expect(params(page).get("utm_source")).toBe("pulse-test");
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Validators", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(search).toHaveValue("release");
    await page.goBack();
    await expect.poll(() => params(page).get("q")).toBeNull();
    await expect(
      page.getByRole("button", { name: "Validators", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("recovers from an empty search and stays within the mobile viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/pulse/");
    const search = page.getByRole("searchbox", { name: "Search updates" });
    await search.fill("this update does not exist");
    await expect(page.getByText("No matching updates")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(search).toHaveValue("");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375);
  });
});

const endpoint = "https://status.solana.com/api/v2/summary.json";
for (const status of [503, 200]) {
  test(
    "keeps the snapshot usable on " +
      (status === 503 ? "a status outage" : "a malformed response"),
    async ({ page }) => {
      await page.route(endpoint, (route) =>
        route.fulfill({
          status,
          json: { status: { indicator: "none" }, incidents: [] },
        }),
      );
      await page.goto("/pulse/");
      await expect(page.getByText("Status unavailable")).toBeVisible();
      await expect(page.locator("article").first()).toBeVisible();
    },
  );
}

test("refreshes status only while visible and recovers when the tab returns", async ({
  page,
}) => {
  let count = 0;
  await page.clock.install();
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: {
        status: { indicator: "none", description: "Network check " + ++count },
        incidents: [],
      },
    }),
  );
  await page.goto("/pulse/");
  await expect(page.locator("aside")).toContainText("Network check 1");
  await page.clock.fastForward(120001);
  await expect(page.locator("aside")).toContainText("Network check 2");
  const visibility = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { configurable: true, value });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await visibility(true);
  await page.clock.fastForward(120001);
  await visibility(false);
  await expect(page.locator("aside")).toContainText("Network check 3");
  expect(count).toBe(3);
});
test("distinguishes official incidents from published events", async ({
  page,
}) => {
  await page.route("https://status.solana.com/api/v2/summary.json", (route) =>
    route.fulfill({
      json: {
        status: { indicator: "minor", description: "Partial outage" },
        incidents: [{ name: "RPC disruption" }],
      },
    }),
  );
  await page.goto("/pulse/");
  await expect(page.locator("aside")).toContainText("RPC disruption");
  await expect(page.locator("aside")).toContainText("Partial outage");
  await expect(
    page.locator("article").filter({ hasText: "RPC disruption" }),
  ).toHaveCount(0);
});
test("opens a protocol update at its evidence and returns to a filtered timeline", async ({
  page,
}) => {
  await page.goto("/pulse/?category=protocol&q=SIMD-0759");
  await expect(
    page.getByRole("searchbox", { name: "Search updates" }),
  ).toHaveValue("SIMD-0759");
  await page
    .getByRole("link", { name: /^Protocol map/ })
    .first()
    .click();
  await expect(page.locator("#protocol-map [aria-pressed=true]")).toContainText(
    "SIMD-0759",
  );
  await page.getByRole("link", { name: /Proposal timeline/ }).click();
  await expect(
    page.getByRole("searchbox", { name: "Search updates" }),
  ).toHaveValue("SIMD-0759");
});
