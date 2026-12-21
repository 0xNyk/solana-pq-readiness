import snapshot from "../../../../data/constellation.json";
export const dynamic = "force-static";
export function generateStaticParams() {
  return snapshot.repos.map((r) => ({ sha: r.head_sha + ".json" }));
}
export async function GET(
  _: Request,
  context: RouteContext<"/constellation/evidence/[sha]">,
) {
  const { sha } = await context.params;
  const repo = snapshot.repos.find((r) => r.head_sha + ".json" === sha);
  return repo ? Response.json(repo) : new Response(null, { status: 404 });
}
