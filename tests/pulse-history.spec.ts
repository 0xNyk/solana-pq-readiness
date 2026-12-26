import { test, expect } from "@playwright/test";
import { retain, revision, type Archive } from "../lib/pulseHistory";
import { pulse } from "../lib/pulse";
import { unread } from "../app/pulse/watch";

test("retains each revision once and detects unread changes under the same ID", () => {
  const event = pulse.events[0];
  const seed = retain(
    { schemaVersion: 1, events: [] },
    [event],
    "a".repeat(40),
  );
  const again = retain(seed, [event], "b".repeat(40));
  expect(again).toEqual(seed);
  const updated = {
    ...event,
    at: new Date(Date.parse(event.at) + 1000).toISOString(),
  };
  const next = retain(again, [updated], "c".repeat(40));
  expect(next.events.map((e) => e.commit)).toEqual([
    "a".repeat(40),
    "c".repeat(40),
  ]);
  const prefs = { subjects: [event.subject], read: [revision(event)] };
  expect(unread([event], prefs)).toBe(0);
  expect(unread([updated], prefs)).toBe(1);
  expect(() =>
    retain(
      { ...seed, events: [...seed.events, ...seed.events] },
      [],
      "a".repeat(40),
    ),
  ).toThrow();
});
test("history JSON contains unique dated revisions and valid source commits", async ({
  request,
}) => {
  const history: Archive = await (
    await request.get("/pulse-history.json")
  ).json();
  expect(history.events.length).toBeGreaterThan(0);
  expect(new Set(history.events.map(revision)).size).toBe(
    history.events.length,
  );
  expect(retain(history, [], "a".repeat(40))).toEqual(history);
});
