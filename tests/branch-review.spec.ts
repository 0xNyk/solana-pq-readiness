import { expect, test } from "@playwright/test";

test("Constellation reports open a branch review with the same project and index", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/repositories/anza-xyz/kit/#constellation");
  await page.getByRole("link", { name: "Set up Constellation agent" }).click();
  const setup = page.locator("#agent-setup");
  const local = page.locator("#local-check");
  await expect(setup).toContainText(
    "--repo anza-xyz/kit --index constellation --base HEAD --json",
  );
  await setup.getByRole("radio", { name: "Branch changes" }).check();
  const ref = setup.getByLabel("Base ref");
  await expect(ref).toHaveValue("origin/main");
  await ref.fill("upstream/release-1.0");
  await expect(local.getByLabel("Base ref")).toHaveValue(
    "upstream/release-1.0",
  );
  const base = "git merge-base 'upstream/release-1.0' HEAD";
  await expect(local).toContainText(base);
  await setup.getByRole("button", { name: "Copy: Review prompt" }).click();
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain(base);
  expect(prompt).toContain(
    '--repo anza-xyz/kit --index constellation --base "$BASE_SHA" --json',
  );
  expect(decodeURIComponent(page.url())).not.toContain("upstream/release-1.0");
  const input = await ref.boundingBox();
  const reset = setup.getByRole("button", { name: "Reset to origin/main" });
  const button = await reset.boundingBox();
  expect(input!.y + input!.height).toBeLessThanOrEqual(button!.y);
  await reset.click();
  await expect(local.getByLabel("Base ref")).toHaveValue("origin/main");
});

test("invalid base refs clear generated branch actions and project changes reset the ref", async ({
  page,
}) => {
  await page.goto("/developers/?repo=anza-xyz/kit#local-check");
  const setup = page.locator("#agent-setup");
  const local = page.locator("#local-check");
  await expect(local.getByLabel("Base ref")).toHaveValue("origin/main");
  await setup.getByRole("radio", { name: "Branch changes" }).check();
  for (const invalid of ["", "bad ref", "-option", "a..b", "a'b", "origin/"]) {
    await local.getByLabel("Base ref").fill(invalid);
    await expect(setup.getByLabel("Base ref")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(
      setup.getByRole("button", { name: /Review prompt/ }),
    ).toHaveCount(0);
    await expect(
      local.getByRole("button", { name: /Branch regression check/ }),
    ).toHaveCount(0);
  }
  await local.getByLabel("Base ref").fill("upstream/example");
  await local
    .getByRole("combobox", { name: "Repository" })
    .selectOption("anza-xyz/agave");
  await expect(local.getByLabel("Base ref")).toHaveValue("origin/master");
  await expect(setup).not.toContainText("upstream/example");
});

test("deep links wait for the requested project before offering actions", async ({
  page,
}) => {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/*.js*", async (route) => {
    await gate;
    await route.continue();
  });
  const setup = page.locator("#agent-setup");
  const radio = setup.locator('input[type="radio"]').last();
  const download = page.locator("#ci-check a[download]");
  try {
    await page.goto(
      "/developers/?repo=anza-xyz/kit&index=constellation#agent-setup",
      { waitUntil: "commit" },
    );
    await radio.waitFor({ state: "attached" });
    await expect(radio).toBeHidden();
    await expect(download).toBeHidden();
    await expect(page.locator("#local-check select").first()).toBeHidden();
  } finally {
    resume();
  }
  await radio.check();
  await expect(setup.getByLabel("Base ref")).toHaveValue("origin/main");
  await expect(setup).toContainText(
    "--repo anza-xyz/kit --index constellation",
  );
  await expect(download).toBeVisible();
});
