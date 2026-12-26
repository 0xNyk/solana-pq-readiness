import type { Edge } from "./graph";

export function releaseOf(edge: Edge) {
  return edge.package + "@" + edge.version;
}

export function blockerHref(edge: Edge) {
  const params = new URLSearchParams({
    family: edge.family,
    release: releaseOf(edge),
    downstream: edge.repo,
    view: "3d",
  });
  return "/sync/?" + params + "#dependency-graph";
}
