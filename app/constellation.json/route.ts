import snapshot from "../../data/constellation.json";
export const dynamic = "force-static";
export function GET() {
  return Response.json(snapshot);
}
