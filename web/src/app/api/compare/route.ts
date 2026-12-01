import { getOfficialCompare } from "@/lib/official";

export function GET() {
  return Response.json(getOfficialCompare(), {
    headers: { "Cache-Control": "no-store" },
  });
}
