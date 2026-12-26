import { expect, test } from "@playwright/test";

test.describe("visual navigation flows", () => {
  test("opens quick search with the keyboard and navigates to a protocol", async ({
    page,
  }) => {
    await page.goto("/sync/");

    const trigger = page.getByRole("button", { name: "Search SolPQ" });
    await expect(trigger).toBeEnabled();
    await trigger.focus();
    await page.keyboard.press("Control+KeyK");

    const dialog = page.getByRole("dialog", { name: "Search SolPQ" });
    await expect(dialog).toBeVisible();
    const input = dialog.getByRole("combobox", { name: "Search SolPQ" });
    await expect(input).toBeFocused();
    await input.fill("0759");
    await expect(dialog.getByRole("option")).toContainText("SIMD-0759");
    await dialog.getByRole("option", { name: /SIMD-0759/ }).click();
    await expect(page).toHaveURL(/\/sync\/\?simd=0759#protocol-map/);
    await expect(page.locator("#protocol-map")).toBeVisible();
  });

  test("restores focus after closing quick search with Escape", async ({
    page,
  }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Search SolPQ" });
    await trigger.click();
    await expect(
      page.getByRole("dialog", { name: "Search SolPQ" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: "Search SolPQ" }),
    ).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("follows a dependency flow into a project and back", async ({
    page,
  }) => {
    await page.goto("/sync/#infrastructure");
    const flow = page.getByRole("group", { name: "Project dependency flow" });
    await expect(flow).toBeVisible();
    await flow.getByRole("button", { name: "Explore anza-xyz/agave" }).click();
    await expect(page).toHaveURL(
      /\/sync\/\?project=anza-xyz%2Fagave#infrastructure/,
    );
    await expect(page.locator("#infrastructure h3")).toHaveText(
      "anza-xyz/agave",
    );
    await page.goBack();
    await expect(page).toHaveURL(/\/sync\/#infrastructure/);
    await expect(
      page.getByRole("group", { name: "Project dependency flow" }),
    ).toBeVisible();
  });

  test("the 2D fallback keeps the selected project and filters by release", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
          return type === "webgl2"
            ? null
            : Reflect.apply(original, this, [type, ...args]);
        },
      });
    });
    await page.goto("/sync/?view=3d#dependency-graph");
    const map = page.getByRole("group", { name: "V2 blocker map" });
    await expect(map.getByText(/WebGL unavailable/)).toBeVisible();
    const release = map.getByRole("button", { name: /^Release / }).first();
    await release.click();
    const filter = page.getByRole("combobox", { name: "Package release" });
    await expect(filter).toHaveValue(
      (await release.getAttribute("aria-label"))!.slice(8),
    );
    const project = map.getByRole("button", { name: /^Project / }).first();
    await project.click();
    const repo = (await project.getAttribute("aria-label"))!.slice(8);
    await release.hover();
    await expect(
      map.getByRole("link", { name: /View report/ }),
    ).toHaveAttribute("href", "/repositories/" + repo.toLowerCase() + "/");
    await expect(map.getByRole("link", { name: "Generate CI" })).toBeVisible();
    await expect(filter).toHaveValue(
      new URL(page.url()).searchParams.get("release")!,
    );
  });

  test("opens and closes the 3D blocker map without hiding the accessible graph", async ({
    page,
  }) => {
    await page.goto("/sync/#dependency-graph");
    const section = page.locator("#dependency-graph");
    const open = section.getByRole("button", { name: "3D blocker graph" });
    await expect(open).toBeVisible();
    await open.click();

    const map = section.getByRole("group", { name: "V2 blocker map" });
    await expect(map).toBeVisible();
    await expect(map.locator("canvas, svg").first()).toBeVisible();
    await expect(
      section.getByRole("button", { name: "Close 3D graph" }),
    ).toBeVisible();

    await section.getByRole("button", { name: "Close 3D graph" }).click();
    await expect(map).toBeHidden();
    await expect(open).toBeVisible();
  });
});
