import type { Page } from "@playwright/test";

/** Wait for Next.js client hydration and two animation frames so mount and state-update effects run. */
export async function waitForPageEffects(page: Page) {
  await page.waitForFunction(() =>
    Object.keys(document.body).some((key) => key.startsWith("__react")),
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => setTimeout(resolve, 0)),
        ),
      ),
  );
}
