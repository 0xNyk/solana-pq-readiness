import { expect, test } from "@playwright/test";
import audit from "../data/scoreboard.json";

const runtimeRepo = audit.repos.find((repo) => repo.repo === "anza-xyz/kit")!;
const sourceRepo = audit.repos.find((repo) => repo.source_only)!;
const completeRepo = audit.repos.find(
  (repo) => repo.score === (repo.max_score ?? 100),
)!;

test.describe("repository report handoff", () => {
  test("copies a compact evidence brief without carrying URL parameters", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let copied = "";
      Object.defineProperty(window, "__solpqCopied", {
        configurable: true,
        get: () => copied,
      });
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (value: string) => (copied = value) },
      });
    });
    await page.goto(`/repositories/${runtimeRepo.repo}/?utm_source=review`);

    await page.getByRole("button", { name: "Copy evidence" }).click();
    await expect(
      page.getByRole("button", { name: "Evidence copied" }),
    ).toBeVisible();

    const brief = await page.evaluate(
      () => (window as Window & { __solpqCopied?: string }).__solpqCopied,
    );
    expect(brief).toContain(`SolPQ · ${runtimeRepo.repo}`);
    expect(brief).toContain(
      `${runtimeRepo.score}/${runtimeRepo.max_score ?? 100}`,
    );
    expect(brief).toContain(runtimeRepo.head_sha);
    expect(brief).toContain("https://solpq.xyz/evidence/");
    expect(brief).not.toContain("utm_source");
    expect(brief).not.toContain("?");
  });

  test("offers selectable text when clipboard access is unavailable", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error("denied");
          },
        },
      });
    });
    await page.goto(`/repositories/${runtimeRepo.repo}/`);
    await page.getByRole("button", { name: "Copy evidence" }).click();

    await expect(
      page.getByRole("button", { name: "Close summary" }),
    ).toBeVisible();
    const textarea = page.getByLabel("Select and copy the evidence");
    await expect(textarea).toBeVisible();
    await expect(textarea).toHaveValue(new RegExp(runtimeRepo.head_sha));
  });

  test("labels source-only reports separately from runtime reports", async ({
    page,
  }) => {
    await page.goto(`/repositories/${sourceRepo.repo}/`);
    await expect(
      page.getByText("Source checks only", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Track 2: Programs & tools", { exact: true }),
    ).toBeVisible();

    await page.goto(`/repositories/${runtimeRepo.repo}/`);
    await expect(
      page.getByText("Track 1: Transaction-handling", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Source checks only", { exact: true }),
    ).toHaveCount(0);
  });

  test("keeps the CI handoff for a fully scored project", async ({ page }) => {
    await page.goto(`/repositories/${completeRepo.repo}/`);
    await expect(
      page.getByRole("link", { name: "Add the CI check" }),
    ).toHaveAttribute(
      "href",
      `/developers/?repo=${encodeURIComponent(completeRepo.repo)}#ci-check`,
    );
  });
});

test("keeps library results separate from direct runtime evidence", async ({
  page,
}) => {
  const repo = audit.repos.find((row) => row.library_test?.passed === 0)!;
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto("/repositories/" + repo.repo.toLowerCase() + "/");
  await page.getByRole("button", { name: "Copy evidence" }).click();
  const brief = await page
    .getByLabel("Select and copy the evidence")
    .inputValue();
  expect(brief).toContain("Library only · " + repo.library_test!.package);
  expect(brief).not.toContain("Runtime test ·");
});

test("keeps report navigation and next steps touch accessible", async ({
  page,
}) => {
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    await page.goto("/repositories/anza-xyz/kit/");
    await page.evaluate(() => document.fonts.ready);
    const targets = page.locator(
      "main nav a, main section[aria-labelledby=report-title] a",
    );
    for (const bounds of await targets.evaluateAll((links) =>
      links.map((a) => a.getBoundingClientRect().toJSON()),
    )) {
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      expect(bounds.right).toBeLessThanOrEqual(width);
    }
    const explanation = page.locator("main details").first();
    await expect(explanation.locator("p")).toBeHidden();
    await explanation.locator("summary").click();
    await expect(explanation.locator("p")).toBeVisible();
    await expect(
      page.getByText("See how the 100-point score is formed"),
    ).toBeVisible();
  }
});
