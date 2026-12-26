import { expect, test } from "@playwright/test";
import { scannerCommit } from "../lib/agents";
import { officialOrigin, source } from "../lib/site";

test("publishes a concise, pinned discovery document for agents", async ({
  request,
}) => {
  const response = await request.get("/llms.txt");
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"]).toContain("text/plain");
  const text = await response.text();

  expect(text).toContain("# SolPQ");
  for (const path of [
    "/developers/",
    "/AGENTS.md",
    "/data.json",
    "/interop.json",
    "/sync.json",
    "/payment.json",
  ])
    expect(text).toContain(officialOrigin + path);
  expect(text).toContain(source + "@" + scannerCommit);
  expect(text).toContain("--repo owner/repo --base HEAD --json");
  expect(text).toMatch(/does not prove runtime support/i);
});
