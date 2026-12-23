import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const dynamic = "force-static";
export async function GET() {
  const guide = await readFile(join(process.cwd(), "AGENTS.md"), "utf8");
  return new Response(guide, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
