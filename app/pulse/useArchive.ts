import { useEffect, useState } from "react";
import type { PulseEvent } from "../../lib/pulse";
import type { Archive } from "../../lib/pulseHistory";
import { source } from "../../lib/site";

export function useArchive(enabled: boolean) {
  const [saved, setSaved] = useState<PulseEvent[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled || saved) return;
    const controller = new AbortController();
    setFailed(false);
    async function fetchHistory() {
      try {
        const response = await fetch("/pulse-history.json", {
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const data: Archive = await response.json();
        if (data.schemaVersion !== 1) throw Error();
        const rows = data.events.map((e) => {
          const file = {
            readiness: "scoreboard",
            interop: e.evidenceFile,
            protocol: "protocol-map",
            validators: "validator-releases",
            project: "project-updates",
          }[e.category];
          if (!file) throw Error("Missing archive evidence file");
          return {
            ...e,
            href: source + "/blob/" + e.commit + "/data/" + file + ".json",
            action: "Source snapshot ↗",
          };
        });
        if (!controller.signal.aborted) setSaved(rows);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void fetchHistory();
    return () => controller.abort();
  }, [enabled, saved]);
  return { saved, failed };
}
