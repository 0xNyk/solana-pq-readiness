import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { agentBlock, scannerCommit } from "../lib/agents";

test("the homepage builds an AGENTS.md block for any repository", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Add to your repo" }).click();
  const section = page.locator("#add-to-your-repo");
  await expect(section).toBeInViewport();
  const block = section.getByRole("group", { name: "AGENTS.md block" });
  await expect(block).toContainText("--repo OWNER/REPO");
  const input = page.getByLabel("Your repository");
  await input.fill("ANZA-xyz/kit");
  await expect(block).toContainText("--repo anza-xyz/kit --base HEAD --json");
  await expect(block).toContainText(
    "https://solpq.xyz/repositories/anza-xyz/kit/",
  );
  await input.fill("me/private");
  await expect(block).toContainText("--repo me/private");
  await expect(block).not.toContainText("Published report");
  await input.fill("x/y; rm -rf ~");
  await expect(block).toContainText("--repo OWNER/REPO");
  await expect(section).toContainText("Use the form owner/repo.");
  await input.fill("anza-xyz/kit");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await section.getByRole("button", { name: "Copy" }).first().click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(agentBlock("anza-xyz/kit", true).trimEnd());
});

test("the agent block and the CI workflow pin the same scanner", async () => {
  expect(await readFile("public/solpq.yml", "utf8")).toContain(
    "ref: " + scannerCommit,
  );
  expect(agentBlock("a/b", false).split("\n").length).toBeLessThan(35);
});

test("the command in the block is one the CLI accepts", () => {
  const command = agentBlock("0xNyk/solana-pq-readiness", false).match(
    /^python3 \.\.\/solpq\/(.+)$/m,
  )![1];
  const out = execFileSync("python3", command.split(" "), {
    encoding: "utf8",
    timeout: 60_000,
  });
  expect(JSON.parse(out)).toHaveProperty("point_changes");
});
