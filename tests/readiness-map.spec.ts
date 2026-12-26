import { expect, test } from "@playwright/test";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import {
  checks,
  constellationChecks,
  runtimeState,
  support,
  tierOf,
  type Repository,
} from "../lib/audit";
import { reportPath } from "../lib/site";

const maps = [
  {
    path: "/",
    id: "pq-map",
    label: "PQ readiness map",
    snapshot: pq,
    checks,
    overall: [
      "BROAD",
      "MODERATE",
      "SOURCE_PQ",
      "SOURCE_STRONG",
      "SOURCE_PARTIAL",
      "LIMITED",
      "MINIMAL",
    ],
    statuses: ["PASS", "PARTIAL", "FAIL"],
    link: (repo: string) => reportPath(repo),
  },
  {
    path: "/constellation/",
    id: "constellation-map",
    label: "Constellation readiness map",
    snapshot: constellation,
    checks: constellationChecks,
    overall: ["BROAD", "MODERATE", "LIMITED", "UNOBSERVED"],
    statuses: ["PASS", "PARTIAL", "UNOBSERVED"],
    link: (repo: string) => reportPath(repo) + "#constellation",
  },
] as const;

const runtime = [
  "PASSED",
  "PARTIAL",
  "LIBRARY",
  "FAILED",
  "UNTESTED",
  "NO_READER",
];

/** Every tile with its state, grouped in legend order. */
function tilesFor(map: (typeof maps)[number], key: string) {
  const legend: readonly string[] =
    key === "overall"
      ? map.overall
      : key === "runtime"
        ? runtime
        : map.statuses;
  const tiles = map.snapshot.repos.map((repo: Repository) => ({
    repo: repo.repo,
    name: repo.name,
    state:
      key === "overall"
        ? tierOf(repo)
        : key === "runtime"
          ? runtimeState(repo)
          : repo.checks[key].status,
  }));
  return {
    legend,
    tiles: legend.flatMap((state) => tiles.filter((s) => s.state === state)),
  };
}

test("source tiers separate Track 1 tx-lifecycle and Track 2 source-only thresholds", () => {
  const tierT1 = (score: number) => tierOf({ grade: "SOURCE", score });
  const tierT2 = (score: number) =>
    tierOf({ grade: "SOURCE", score, source_only: true });
  expect(
    tierOf({
      grade: "SOURCE",
      score: 40,
      statuses: ["PASS", "FAIL"],
    }),
  ).toBe("SOURCE_PARTIAL");
  expect(
    tierOf({
      grade: "SOURCE",
      score: 80,
      source_only: true,
      statuses: ["PASS", "FAIL"],
    }),
  ).toBe("SOURCE_PARTIAL");
  for (const repo of pq.repos as Repository[])
    if (support(repo).pq.answer === "BLOCKED")
      expect(tierOf(repo), repo.repo).not.toBe("SOURCE_STRONG");
  expect([50, 40, 35, 0].map(tierT1)).toEqual([
    "SOURCE_STRONG",
    "SOURCE_STRONG",
    "SOURCE_PARTIAL",
    "SOURCE_PARTIAL",
  ]);
  expect([100, 90, 80, 70, 60].map(tierT2)).toEqual([
    "SOURCE_PQ",
    "SOURCE_STRONG",
    "SOURCE_STRONG",
    "SOURCE_PARTIAL",
    "SOURCE_PARTIAL",
  ]);
  expect(tierOf({ grade: "LIMITED", score: 30 })).toBe("LIMITED");
});

for (const mapConfig of maps) {
  test(`${mapConfig.label} groups tiles by state and counts each one`, async ({
    page,
  }) => {
    await page.goto(mapConfig.path);
    const map = page.getByRole("region", { name: mapConfig.label });
    const tiles = map.locator("[data-repo]");
    const mode = map.getByRole("combobox", { name: "Color by" });
    const repos = mapConfig.snapshot.repos;
    await expect(tiles).toHaveCount(repos.length);

    for (const key of [
      ...mapConfig.checks.map((check) => check.key),
      ...(mapConfig.id === "pq-map" ? ["runtime"] : []),
      "overall",
    ]) {
      await mode.selectOption(key);
      const { legend, tiles: expected } = tilesFor(mapConfig, key);
      expect(expected).toHaveLength(repos.length);
      expect(
        await tiles.evaluateAll((nodes) =>
          nodes.map((node) => [
            node.getAttribute("data-repo"),
            node.getAttribute("data-state"),
          ]),
        ),
      ).toEqual(expected.map(({ repo, state }) => [repo, state]));

      for (const state of legend) {
        await expect(map.locator(`dl [data-state="${state}"] dd`)).toHaveText(
          String(expected.filter((tile) => tile.state === state).length),
        );
      }
    }
  });

  test(`${mapConfig.label} keeps keyboard selection and report links in sync`, async ({
    page,
  }) => {
    await page.goto(mapConfig.path + "#" + mapConfig.id);
    const map = page.locator("#" + mapConfig.id);
    const repos = tilesFor(mapConfig, "overall").tiles;
    const slider = map.getByRole("slider", { name: "Repository" });
    const last = repos[repos.length - 1];

    await expect(slider).toHaveAttribute("aria-valuemin", "1");
    // The first project stays selected when the layer changes before any click.
    await map.getByRole("combobox").selectOption(mapConfig.checks[4].key);
    await expect(map.locator("[data-selected]")).toHaveAttribute(
      "data-repo",
      mapConfig.snapshot.repos[0].repo,
    );
    await map.getByRole("combobox").selectOption("overall");
    await expect(slider).toHaveAttribute("aria-valuemax", String(repos.length));
    await slider.press("End");
    await expect(slider).toHaveAttribute("aria-valuenow", String(repos.length));
    await expect(
      map.getByRole("button", { name: "Next repository" }),
    ).toBeDisabled();
    await expect(map.getByRole("link")).toHaveAttribute(
      "href",
      mapConfig.link(last.repo),
    );

    await map.getByRole("button", { name: "Previous repository" }).click();
    await expect(slider).toHaveAttribute(
      "aria-valuenow",
      String(repos.length - 1),
    );
    await slider.press("ArrowRight");
    await map.getByRole("combobox").selectOption(mapConfig.checks[4].key);
    await expect(map.getByRole("link")).toHaveAttribute(
      "href",
      mapConfig.link(last.repo),
    );
    await expect(map.locator("[data-selected]")).toHaveAttribute(
      "data-repo",
      last.repo,
    );
    await expect(map.getByRole("link")).toContainText(last.name);
    // Changing the layer regroups the tiles and keeps the selection.
    await map.getByRole("combobox").selectOption("overall");
    await expect(slider).toHaveAttribute("aria-valuenow", String(repos.length));
    await slider.press("Home");
    await expect(slider).toHaveAttribute("aria-valuenow", "1");
    await expect(map.getByRole("link")).toHaveAttribute(
      "href",
      mapConfig.link(repos[0].repo),
    );
  });
}

test.describe("readiness map hero layout", () => {
  for (const mapConfig of maps) {
    test(`${mapConfig.label} keeps the hero controls separated across viewports`, async ({
      page,
    }) => {
      for (const width of [320, 768, 1024, 1798]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(mapConfig.path + "#" + mapConfig.id);
        const map = page.locator("#" + mapConfig.id);
        const heading = page.getByRole("heading", {
          name:
            mapConfig.id === "pq-map"
              ? "Solana PQ Readiness Index"
              : "Constellation Readiness",
          level: 1,
        });
        const slider = map.getByRole("slider", { name: "Repository" });
        const legend = map.locator("dl");
        const mode = map.getByRole("combobox", { name: "Color by" });
        const selected = map.getByRole("link");

        await page.evaluate(() => document.fonts.ready);
        await expect(heading).toBeVisible();
        await expect(slider).toBeVisible();
        await expect(legend).toBeVisible();
        await expect(mode).toBeVisible();
        await expect(selected).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);

        const boxes = await Promise.all(
          [heading, slider, legend, mode, selected].map((locator) =>
            locator.boundingBox(),
          ),
        );
        expect(boxes.every(Boolean)).toBe(true);
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i]!;
            const b = boxes[j]!;
            expect(
              a.x + a.width <= b.x ||
                b.x + b.width <= a.x ||
                a.y + a.height <= b.y ||
                b.y + b.height <= a.y,
            ).toBe(true);
          }
        }
      }
    });
  }
});

test.describe("readiness map legend navigation", () => {
  for (const mapConfig of maps) {
    test(`${mapConfig.label} uses legend controls to select the first matching tile`, async ({
      page,
    }) => {
      await page.goto(mapConfig.path + "#" + mapConfig.id);
      const map = page.locator("#" + mapConfig.id);
      const slider = map.getByRole("slider", { name: "Repository" });
      await slider.press("End");
      const { legend, tiles } = tilesFor(mapConfig, "overall");
      for (const state of legend) {
        const button = map.locator(`dl [data-state="${state}"] button`);
        const first = tiles.find((tile) => tile.state === state);
        if (!first) {
          await expect(button).toBeDisabled();
          continue;
        }
        await button.click();
        await expect(map.locator("[data-selected]")).toHaveAttribute(
          "data-repo",
          first.repo,
        );
      }
    });
  }
});

test.describe("readiness map touch selection", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });

  for (const mapConfig of maps) {
    test(`${mapConfig.label} opens the selected report on a narrow screen`, async ({
      page,
    }) => {
      await page.goto(mapConfig.path + "#" + mapConfig.id);
      const map = page.locator("#" + mapConfig.id);
      const repos = tilesFor(mapConfig, "overall").tiles;
      const index = Math.floor(repos.length / 2);

      await map.locator("[data-repo]").nth(index).tap();
      await expect(map.getByRole("link")).toHaveAttribute(
        "href",
        mapConfig.link(repos[index].repo),
      );
      await map.getByRole("button", { name: "Next repository" }).tap();
      await expect(map.getByRole("link")).toContainText(repos[index + 1].name);
      expect(
        await map.evaluate(
          (element) => element.scrollWidth <= element.clientWidth,
        ),
      ).toBe(true);
      await map.getByRole("link").tap();
      await expect(page).toHaveURL(mapConfig.link(repos[index + 1].repo));
      if (mapConfig.id === "constellation-map") {
        await expect(page.locator("#constellation")).toBeInViewport();
      }
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        repos[index + 1].name,
      );
    });
  }
});
