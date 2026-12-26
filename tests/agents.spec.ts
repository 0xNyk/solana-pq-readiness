import { expect, test } from "@playwright/test";
import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import snapshot from "../data/scoreboard.json";
import { agentBlock, scannerCommit } from "../lib/agents";

test("the homepage builds an AGENTS.md block for any repository", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Add to your repo" }).click();
  const section = page.locator("#add-to-your-repo");
  await expect(section).toBeInViewport();
  const block = section.getByRole("group", { name: "AGENTS.md block" });
  await expect(block).toContainText("--repo <owner/repo>");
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
  await expect(block).toContainText("--repo <owner/repo>");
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
  expect(await readFile("public/solpq.yml", "utf8")).toContain(
    "--json --github-summary",
  );
  for (const file of ["solpq.py", "action.yml"]) {
    expect(
      execFileSync("git", ["show", scannerCommit + ":" + file], {
        encoding: "utf8",
      }),
    ).toContain("--github-summary");
  }
  expect(agentBlock("a/b", false).split("\n").length).toBeLessThan(35);
});

test("the developers guide pins the composite GitHub Action and SARIF CLI", async ({
  page,
}) => {
  await page.goto("/developers/");
  const ciSection = page.locator("#ci-check");
  await expect(ciSection).toContainText(
    `uses: 0xNyk/solana-pq-readiness@${scannerCommit}`,
  );
  await expect(ciSection).toContainText("sarif-file: solpq.sarif");
  await expect(page.locator("#local-check")).toContainText(
    "--sarif > solpq.sarif",
  );
  await expect(page.locator("#runtime-tests")).toContainText("pq-vectors.json");
});

test("the pinned scanner knows every repository on the site", () => {
  const pinned = JSON.parse(
    execFileSync("git", ["show", scannerCommit + ":data/scoreboard.json"], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    }),
  );
  const names = (rows: { repo: string }[]) => rows.map((r) => r.repo).sort();
  expect(names(pinned.repos)).toEqual(names(snapshot.repos));
});

test("the block runs the pinned scanner and stops when it was changed", async () => {
  const folder = await mkdtemp(join(tmpdir(), "solpq-agents-"));
  try {
    const project = join(folder, "project");
    const git = (...args: string[]) =>
      execFileSync(
        "git",
        [
          "-c",
          "commit.gpgsign=false",
          "-c",
          "user.name=t",
          "-c",
          "user.email=t@example.com",
          ...args,
        ],
        { cwd: project, stdio: "pipe" },
      );
    await mkdir(project);
    await writeFile(join(project, "index.ts"), "export const x = 1;\n");
    git("init", "-q");
    git("add", ".");
    git("commit", "-qm", "start");
    // Clone from this checkout so the test needs no network.
    const script = agentBlock("a/b", false)
      .match(/```sh\n([\s\S]+?)```/)![1]
      .replace(/https:\/\/\S+\.git/, JSON.stringify(process.cwd()));
    const run = () =>
      spawnSync("sh", ["-c", script], { cwd: project, encoding: "utf8" });
    for (const _ of ["first run", "scanner already cloned"]) {
      const result = run();
      expect(result.status, result.stderr).toBe(0);
      expect(JSON.parse(result.stdout).regressions).toEqual([]);
    }
    await appendFile(join(folder, "solpq/solpq.py"), "\n# changed\n");
    const changed = run();
    expect(changed.status).not.toBe(0);
    expect(changed.stdout).toBe("");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
