import { getOfficialImpact } from "@/lib/official";

export function GET() {
  return Response.json(getOfficialImpact(), {
    headers: { "Cache-Control": "no-store" },
  });
}
