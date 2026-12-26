import payment from "../../data/payment.json";
export const dynamic = "force-static";
export function GET() {
  return Response.json(payment);
}
