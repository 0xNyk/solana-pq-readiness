import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const customRepository = "example/pq-reader";

test("generates one workflow matrix for both readiness indexes", async ({
  page,
}) => {
  await page.goto(
    "/developers/?utm_source=guide&repo=anza-xyz/kit&index=constellation#ci-check",
  );
  const ci = page.locator("#ci-check");
  const index = ci.getByRole("combobox", { name: "Index", exact: true });
  await expect(index).toHaveValue("constellation");
  await index.selectOption("both");

  const bothUrl = new URL(page.url());
  expect(bothUrl.pathname).toBe("/developers/");
  expect(bothUrl.searchParams.get("utm_source")).toBe("guide");
  expect(bothUrl.searchParams.get("repo")).toBe("anza-xyz/kit");
  expect(bothUrl.searchParams.get("index")).toBe("constellation");
  expect(bothUrl.searchParams.get("ci")).toBe("both");
  expect(bothUrl.hash).toBe("#ci-check");
  await expect(
    page.locator("#local-check").getByRole("combobox", { name: "Index" }),
  ).toHaveValue("constellation");

  const workflow = ci.getByRole("group", { name: "Workflow file" });
  await expect(workflow).toContainText("fail-fast: false");
  await expect(workflow).toContainText("index: [pq, constellation]");
  await expect(workflow).toContainText("INDEX: ${{ matrix.index }}");
  await expect(workflow).toContainText('--index "$INDEX" --base HEAD^1');

  const snippet = ci.getByRole("group", {
    name: "Composite GitHub Action job",
  });
  await expect(snippet).toContainText("index: ${{ matrix.index }}");
  await expect(snippet).toContainText(
    "sarif-file: solpq-${{ matrix.index }}.sarif",
  );

  const downloadWait = page.waitForEvent("download");
  await ci.getByRole("link", { name: /Download solpq\.yml/ }).click();
  const download = await downloadWait;
  const path = await download.path();
  expect(path).toBeTruthy();
  expect(await readFile(path!, "utf8")).toBe(await workflow.textContent());

  await index.selectOption("pq");
  const pqUrl = new URL(page.url());
  expect(pqUrl.searchParams.get("utm_source")).toBe("guide");
  expect(pqUrl.searchParams.get("repo")).toBe("anza-xyz/kit");
  expect(pqUrl.searchParams.has("ci")).toBe(false);
  expect(pqUrl.searchParams.has("index")).toBe(false);
  expect(pqUrl.hash).toBe("#ci-check");
  await expect(workflow).toContainText('--repo "$REPO" --index pq');
  await expect(workflow).not.toContainText("fail-fast: false");
});

test("keeps an unlisted repository private while generating both indexes", async ({
  page,
}) => {
  await page.goto("/developers/?utm_source=guide#ci-check");
  const ci = page.locator("#ci-check");
  await ci.getByRole("button", { name: /unlisted repository/i }).click();
  await ci
    .getByRole("textbox", { name: /owner\/repository/i })
    .fill(customRepository);
  await ci
    .getByRole("combobox", { name: "Index", exact: true })
    .selectOption("both");

  const params = new URL(page.url()).searchParams;
  expect(params.get("custom")).toBe("1");
  expect(params.get("ci")).toBe("both");
  expect(params.get("utm_source")).toBe("guide");
  expect(decodeURIComponent(page.url())).not.toContain(customRepository);
  await expect(ci.getByRole("group", { name: "Workflow file" })).toContainText(
    "REPO: 'example/pq-reader'",
  );
  const pending = page.waitForEvent("download");
  await ci.getByRole("link", { name: /Download solpq/ }).click();
  expect(await readFile(await (await pending).path(), "utf8")).toBe(
    await ci.getByRole("group", { name: "Workflow file" }).textContent(),
  );
  await page.reload();
  await expect(ci.getByRole("group", { name: "Workflow file" })).toContainText(
    "index: [pq, constellation]",
  );
  await expect(
    page.locator("#local-check").getByRole("combobox", { name: "Index" }),
  ).toHaveValue("pq");
});
