import { pulse } from "../../lib/pulse";
export const dynamic = "force-static";
export function GET() {
  return Response.json(pulse);
}
