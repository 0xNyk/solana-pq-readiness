import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4189";
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  workers: process.env.CI ? "100%" : undefined,
  use: { baseURL },
  webServer: {
    // Serve out/ over HTTP/1.1 keep-alive without per-request log overhead.
    command: "node scripts/serve-out.mjs 4189 out",
    url: baseURL,
  },
});
