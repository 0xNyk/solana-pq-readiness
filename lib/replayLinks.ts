import rows from "../public/replay-rows.json";
import {
  SCENARIOS,
  CAP_8K,
  CAP_12K,
  type Scenario,
} from "../replay/laserstream/src/scenarios";

export const groups = {
  fits: "Fits 8 KiB",
  needs: "Needs 12 KiB",
  over: "Over 12 KiB",
};
type Fit = keyof typeof groups;
export const keys = Object.keys(groups) as Fit[];
export const programs = [
  ...new Set(rows.flatMap((row) => row.programs)),
].sort();
export const bucket = (bytes: number): Fit =>
  bytes <= CAP_8K ? "fits" : bytes <= CAP_12K ? "needs" : "over";

export type ReplayFilters = { scenario: Scenario; program: string; fit?: Fit };
export function readFilters(p: URLSearchParams): ReplayFilters {
  return {
    scenario: SCENARIOS.find((k) => k === p.get("scenario")) ?? "all",
    program: programs.find((k) => k === p.get("program")) ?? "",
    fit: keys.find((k) => k === p.get("fit")),
  };
}

export function replayHref(
  { scenario, program, fit }: ReplayFilters,
  signature?: string,
  search = "",
) {
  const p = new URLSearchParams(search);
  for (const key of ["sig", "scenario", "program", "fit"]) p.delete(key);
  if (signature) p.set("sig", signature);
  if (scenario !== "all") p.set("scenario", scenario);
  if (program) p.set("program", program);
  if (fit) p.set("fit", fit);
  return (
    "/transactions/" +
    (p.size ? "?" + p : "") +
    (signature ? "#inspector" : "#saved-replay")
  );
}
export function savedRow(signature: string) {
  return rows.find((row) => row.signature === signature);
}
