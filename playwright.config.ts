import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4189";
export default defineConfig({
  testDir: "./tests",
  use: { baseURL },
  webServer: {
    command: "python3 -m http.server 4189 --bind 127.0.0.1 --directory out",
    url: baseURL,
  },
});
