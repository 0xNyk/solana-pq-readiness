import type { PulseEvent } from "./pulse";

export type RecordEntry = Pick<
  PulseEvent,
  | "id"
  | "subject"
  | "title"
  | "at"
  | "category"
  | "detail"
  | "downstream"
  | "evidenceFile"
> & { commit: string };
export type Archive = { schemaVersion: 1; events: RecordEntry[] };

export function revision(e: Pick<PulseEvent, "id" | "at">) {
  return e.id + "@" + e.at;
}

// A PR can change without changing its canonical URL. Keep each observed revision.
export function retain(
  history: Archive,
  events: PulseEvent[],
  commit: string,
): Archive {
  if (
    history.schemaVersion !== 1 ||
    !Array.isArray(history.events) ||
    !/^[0-9a-f]{40}$/.test(commit)
  )
    throw Error("Invalid Pulse archive or commit");
  const retained = new Map<string, RecordEntry>();
  for (const e of history.events) {
    if (
      !e.id ||
      !e.subject ||
      !Number.isFinite(Date.parse(e.at)) ||
      !/^[0-9a-f]{40}$/.test(e.commit) ||
      retained.has(revision(e))
    )
      throw Error("Invalid or duplicate archived update");
    retained.set(revision(e), e);
  }
  for (const {
    id,
    subject,
    title,
    at,
    category,
    detail,
    downstream,
    evidenceFile,
  } of events) {
    const key = revision({ id, at });
    if (!retained.has(key))
      retained.set(key, {
        id,
        subject,
        title,
        at,
        category,
        detail,
        downstream,
        ...(evidenceFile && { evidenceFile }),
        commit,
      });
  }
  return { schemaVersion: 1, events: [...retained.values()] };
}
