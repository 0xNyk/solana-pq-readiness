import snapshot from "../data/resolved-dependencies.json";
import { dependencies } from "./graph";

export const resolved = dependencies.map((edge) => {
  const row = snapshot.records.find((r) => r.repo === edge.repo);
  const fresh =
    row &&
    row.commit === edge.commit &&
    row.package === edge.package &&
    row.tested_version === edge.version;
  return {
    ...edge,
    status: fresh ? row.status : row ? "stale" : "unresolved",
    versions: fresh ? row.versions : [],
    importers: fresh ? row.importers : [],
    path: fresh ? row.path : undefined,
    source: fresh ? row.source : undefined,
    sha256: fresh ? row.sha256 : undefined,
    reason: fresh ? row.reason : "Refresh the evidence for this revision.",
    application: "untested",
  };
});
export type Resolved = (typeof resolved)[number];
