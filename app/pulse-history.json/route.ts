import history from "../../data/pulse-history.json";
export const dynamic = "force-static";
export function GET() {
  return Response.json({
    ...history,
    events: [...history.events].sort(
      (a, b) => Date.parse(b.at) - Date.parse(a.at),
    ),
  });
}
