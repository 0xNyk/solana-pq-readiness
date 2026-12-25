import { expect, test } from "@playwright/test";
import snapshot from "../data/scoreboard.json";
import { officialOrigin, origin, reportPath } from "../lib/site";
import { waitForPageEffects } from "./helpers";

const report = reportPath(snapshot.repos[0].repo);

for (const production of [officialOrigin, "https://pq.vardek.xyz"])
  test(`only queues canonical page views on ${production}, without user input`, async ({
    page,
    baseURL,
  }) => {
    // Route every request to the local export. Never send test traffic to Vercel.
    const scripts: string[] = [];
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== production) return route.abort();
      if (url.pathname.startsWith("/_vercel/")) {
        scripts.push(url.pathname);
        return route.fulfill({
          contentType: "application/javascript",
          body: "",
        });
      }
      const response = await page.request.get(
        new URL(url.pathname, baseURL).href,
      );
      await route.fulfill({ response });
    });
    for (const path of [
      "/",
      "/constellation/",
      "/research/",
      report,
      "/demo/",
    ]) {
      scripts.length = 0;
      await page.goto(production + path + "?ignore=private#sensitive", {
        waitUntil: "load",
      });
      if (
        path === "/demo/" ||
        origin !== officialOrigin ||
        production !== officialOrigin
      ) {
        await waitForPageEffects(page);
        expect(scripts).toEqual([]);
        continue;
      }
      await expect.poll(() => scripts).toEqual(["/_vercel/insights/script.js"]);
      if (path === "/")
        await page.locator("#search-input").fill("never include this term");
      await expect
        .poll(() =>
          page.evaluate(() => {
            const queue = window.vaq ?? [];
            const filter = queue.find(
              ([name]) => name === "beforeSend",
            )?.[1] as
              ((event: { type: string; url: string }) => unknown) | undefined;
            if (!filter) return null;
            return {
              views: queue.filter(
                ([name]) => name === "pageview" || name === "event",
              ),
              sanitized: filter({ type: "pageview", url: location.href }),
              custom: filter({ type: "event", url: location.href }),
            };
          }),
        )
        .toEqual({
          views: [["pageview", { route: path, path }]],
          sanitized: { type: "pageview", url: officialOrigin + path },
          custom: null,
        });
    }
    scripts.length = 0;
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "globalPrivacyControl", { value: true }),
    );
    await page.goto(production + "/", { waitUntil: "load" });
    await waitForPageEffects(page);
    expect(scripts).toEqual([]);
  });
