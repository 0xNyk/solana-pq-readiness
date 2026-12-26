import releases from "../data/reviewed-retests.json";
import reader from "../data/allbridge-reader.json";
import wires from "../compat/wires.json";
import { resolved } from "./resolved";
import { source } from "./site";

export function reviewedBuild(row: (typeof releases)[number]) {
  const outcomes = wires.map((w) => {
    const hits = row.outcomes.filter(
      (r) => r.transaction === w.transaction && r.format === w.format,
    );
    if (hits.length !== 1 || !["passed", "failed"].includes(hits[0].result))
      throw Error("Invalid reviewed fixture");
    return { ...hits[0], bytes: w.bytes };
  });
  if (
    row.outcomes.length !== wires.length ||
    !/^\d+$/.test(row.runId) ||
    !Number.isFinite(Date.parse(row.testedAt))
  )
    throw Error("Invalid reviewed run");
  const score = (v2: boolean) => {
    const group = outcomes.filter((r) => (r.format === "v2") === v2);
    return (
      group.filter((r) => r.result === "passed").length + "/" + group.length
    );
  };
  const projects = resolved
    .filter(
      (r) =>
        r.package === row.sdk &&
        ["single", "multiple"].includes(r.status) &&
        r.versions.includes(row.version),
    )
    .map((r) => r.repo);
  const id = "reviewed-" + row.sdk.slice(8) + "-" + row.version;
  return {
    ...row,
    outcomes,
    projects,
    controls: score(false),
    v2: score(true),
    id,
    href: "/interop/#" + id,
    run: source + "/actions/runs/" + row.runId,
  };
}
export const reviewedRetests = releases.map(reviewedBuild);
export const readerProbe = {
  ...reader,
  source:
    "https://github.com/" +
    reader.repo +
    "/blob/" +
    reader.commit +
    "/" +
    reader.path,
  href: "/interop/#allbridge-reader",
};
