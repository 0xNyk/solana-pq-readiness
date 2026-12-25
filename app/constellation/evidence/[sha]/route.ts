import snapshot from "../../../../data/constellation.json";
export const dynamic = "force-static";
const byFile = new Map<string, (typeof snapshot.repos)[number]>();
for (const r of snapshot.repos) {
  const key = r.head_sha + ".json";
  if (!byFile.has(key)) byFile.set(key, r);
}
export function generateStaticParams() {
  return snapshot.repos.map((r) => ({ sha: r.head_sha + ".json" }));
}
export async function GET(
  _: Request,
  context: RouteContext<"/constellation/evidence/[sha]">,
) {
  const { sha } = await context.params;
  const repo = byFile.get(sha);
  return repo ? Response.json(repo) : new Response(null, { status: 404 });
}
