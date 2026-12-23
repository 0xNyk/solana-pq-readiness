import { expect, test } from "@playwright/test";
import pq from "../data/scoreboard.json";
import constellation from "../data/constellation.json";
import { checks, constellationChecks, type Repository } from "../lib/audit";
import { reportPath } from "../lib/site";

const maps = [
  {
    path: "/",
    id: "pq-map",
    label: "PQ readiness map",
    snapshot: pq,
    checks,
    overall: ["BROAD", "MODERATE", "LIMITED", "MINIMAL", "SOURCE"],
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

function statesFor(map: (typeof maps)[number], key: string) {
  return map.snapshot.repos.map((repo: Repository) =>
    key === "overall" ? repo.grade : repo.checks[key].status,
  );
}

for (const mapConfig of maps) {
  test(`${mapConfig.label} preserves repository order and check counts`, async ({
    page,
  }) => {
    await page.goto(mapConfig.path);
    const map = page.getByRole("region", { name: mapConfig.label });
    const strips = map.locator("[data-repo]");
    const mode = map.getByRole("combobox", { name: "Color by" });
    const repos = mapConfig.snapshot.repos;
    await expect(strips).toHaveCount(repos.length);

    for (const key of [
      ...mapConfig.checks.map((check) => check.key),
      "overall",
    ]) {
      await mode.selectOption(key);
      const states = statesFor(mapConfig, key);
      expect(
        await strips.evaluateAll((nodes) =>
          nodes.map((node) => [
            node.getAttribute("data-repo"),
            node.getAttribute("data-state"),
          ]),
        ),
      ).toEqual(repos.map((repo, index) => [repo.repo, states[index]]));

      const legend = key === "overall" ? mapConfig.overall : mapConfig.statuses;
      for (const state of legend) {
        await expect(map.locator(`dl [data-state="${state}"] dd`)).toHaveText(
          String(states.filter((value) => value === state).length),
        );
      }
    }
  });

  test(`${mapConfig.label} keeps keyboard selection and report links in sync`, async ({
    page,
  }) => {
    await page.goto(mapConfig.path + "#" + mapConfig.id);
    const map = page.locator("#" + mapConfig.id);
    const repos = mapConfig.snapshot.repos;
    const slider = map.getByRole("slider", { name: "Repository" });
    const last = repos[repos.length - 1];

    await expect(slider).toHaveAttribute("aria-valuemin", "1");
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
    await slider.press("Home");
    await expect(slider).toHaveAttribute("aria-valuenow", "1");
    await expect(map.getByRole("link")).toHaveAttribute(
      "href",
      mapConfig.link(repos[0].repo),
    );
  });
}

test.describe("readiness map touch selection", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });

  for (const mapConfig of maps) {
    test(`${mapConfig.label} opens the selected report on a narrow screen`, async ({
      page,
    }) => {
      await page.goto(mapConfig.path + "#" + mapConfig.id);
      const map = page.locator("#" + mapConfig.id);
      const repos = mapConfig.snapshot.repos;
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
