import snapshot from "../../data/scoreboard.json";
export const dynamic = "force-static";
export function GET() {
  return Response.json(snapshot);
}
