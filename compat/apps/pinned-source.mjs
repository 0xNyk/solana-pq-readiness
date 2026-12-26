import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";

function retryDelay(header, attempt) {
  const backoff = 1000 * 2 ** (attempt - 1);
  if (!header) return backoff;
  const ms = /^\d+$/.test(header)
    ? Number(header) * 1000
    : Date.parse(header) - Date.now();
  return Number.isNaN(ms) ? backoff : Math.max(backoff, ms);
}

async function download(url, fetchImpl, sleep) {
  const attempts = 3;
  for (let attempt = 1; ; attempt++) {
    let failure, retryAfter;
    try {
      const response = await fetchImpl(url, {
        signal: AbortSignal.timeout(30000),
      });
      if (response.ok) return Buffer.from(await response.arrayBuffer());
      const status = response.status;
      await response.body?.cancel().catch(() => {});
      failure = new Error(`HTTP ${status}`);
      if (status !== 408 && status !== 429 && status < 500) throw failure;
      retryAfter = response.headers.get("retry-after");
    } catch (error) {
      // This request's only abort signal is its per-attempt timeout.
      if (
        !(error instanceof TypeError) &&
        !["TimeoutError", "AbortError"].includes(error.name)
      )
        throw error;
      failure = error;
    }
    const delay = retryDelay(retryAfter, attempt);
    // Never retry earlier than requested, or wait indefinitely in CI.
    if (attempt === attempts || delay > 30000) {
      throw new Error(
        `Pinned source unavailable after ${attempt} ${attempt === 1 ? "attempt" : "attempts"}: ${failure.message}`,
        { cause: failure },
      );
    }
    console.error(
      `Pinned source: ${failure.message}. Retrying in ${delay} ms (${attempt + 1}/${attempts}).`,
    );
    await sleep(delay);
  }
}

export async function readPinnedSource({
  url,
  sha256,
  sourceFile,
  fetchImpl = fetch,
  sleep = wait,
}) {
  const bytes =
    sourceFile === undefined
      ? await download(url, fetchImpl, sleep)
      : await readFile(sourceFile);
  // Only transport errors are retryable. Never substitute a different file.
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    sha256,
    "Unexpected source file",
  );
  return bytes;
}
