import { expect, test } from "@playwright/test";
import { repos } from "../data/scoreboard.json";
import { checks } from "../lib/audit";
import { reportPath } from "../lib/site";

test("the Solana mark preserves repository order and counts every check", async ({
  page,
}) => {
  await page.goto("/");
  const map = page.getByRole("region", { name: "PQ readiness map" });
  const strips = map.locator("[data-repo]");
  const mode = map.getByRole("combobox", { name: "Color by" });
  await expect(strips).toHaveCount(repos.length);
  for (const key of [...checks.map((c) => c.key), "overall"] as const) {
    await mode.selectOption(key);
    const states = repos.map((r) =>
      key === "overall" ? r.grade : r.checks[key].status,
    );
    expect(
      await strips.evaluateAll((nodes) =>
        nodes.map((n) => [
          n.getAttribute("data-repo"),
          n.getAttribute("data-state"),
        ]),
      ),
    ).toEqual(repos.map((r, i) => [r.repo, states[i]]));
    const legend =
      key === "overall"
        ? ["READY", "PARTIAL", "AT RISK", "BROKEN"]
        : ["PASS", "PARTIAL", "FAIL"];
    for (const state of legend) {
      await expect(map.locator(`dl [data-state="${state}"] dd`)).toHaveText(
        String(states.filter((s) => s === state).length),
      );
    }
  }
  await page.goto("/constellation/");
  await expect(page.locator("#pq-map")).toHaveCount(0);
  await expect(page.locator("#hero-wave")).toBeAttached();
});

test("keyboard and button selection follow the chosen repository across checks", async ({
  page,
}) => {
  await page.goto("/#pq-map");
  const map = page.locator("#pq-map");
  const slider = map.getByRole("slider", { name: "Repository" });
  const last = repos[repos.length - 1];
  await expect(slider).toHaveAttribute("aria-valuemin", "1");
  await expect(slider).toHaveAttribute("aria-valuemax", String(repos.length));
  await slider.press("End");
  await expect(slider).toHaveAttribute("aria-valuenow", String(repos.length));
  await expect(
    map.getByRole("button", { name: "Next repository" }),
  ).toBeDisabled();
  await map.getByRole("button", { name: "Previous repository" }).click();
  await expect(slider).toHaveAttribute(
    "aria-valuenow",
    String(repos.length - 1),
  );
  await slider.press("ArrowRight");
  await map.getByRole("combobox").selectOption("sdk_readiness");
  await expect(map.locator("[data-selected]")).toHaveAttribute(
    "data-repo",
    last.repo,
  );
  await expect(map.getByRole("link")).toHaveAttribute(
    "href",
    reportPath(last.repo),
  );
  await expect(map.getByRole("link")).toContainText(last.name);
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuenow", "1");
  await expect(map.getByRole("link")).toHaveAttribute(
    "href",
    reportPath(repos[0].repo),
  );
});

test.describe("touch selection", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });
  test("opens the selected strip's report on a narrow screen", async ({
    page,
  }) => {
    await page.goto("/#pq-map");
    const map = page.locator("#pq-map");
    const index = Math.floor(repos.length / 2);
    await map.locator("[data-repo]").nth(index).tap();
    await expect(map.getByRole("link")).toHaveAttribute(
      "href",
      reportPath(repos[index].repo),
    );
    await map.getByRole("button", { name: "Next repository" }).tap();
    await expect(map.getByRole("link")).toContainText(repos[index + 1].name);
    expect(await map.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await map.getByRole("link").tap();
    await expect(page).toHaveURL(reportPath(repos[index + 1].repo));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      repos[index + 1].name,
    );
  });
});
