import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4189";
export default defineConfig({
  testDir: "./tests",
  workers: process.env.CI ? "100%" : undefined,
  use: { baseURL },
  webServer: {
    // http.server queues only 5 connections, so parallel workers can have theirs reset.
    command: `python3 -c "import runpy, socketserver; socketserver.TCPServer.request_queue_size = 128; runpy.run_module('http.server', run_name='__main__')" 4189 --bind 127.0.0.1 --directory out`,
    url: baseURL,
  },
});
