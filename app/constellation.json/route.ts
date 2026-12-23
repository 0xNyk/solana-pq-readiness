import snapshot from "../../data/constellation.json";
export const dynamic = "force-static";
// PR tracking stays in the repository. It is not part of the published index.
const { open_prs, closed_prs, open_prs_updated_at, ...published } = snapshot;
export function GET() {
  return Response.json(published);
}
