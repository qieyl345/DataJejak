import { getOfficialOverview } from "@/lib/official";

export function GET() {
  return Response.json(getOfficialOverview(), {
    headers: { "Cache-Control": "no-store" },
  });
}
