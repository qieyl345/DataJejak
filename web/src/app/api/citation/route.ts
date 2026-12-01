import { getOfficialCitation } from "@/lib/official";

export function GET() {
  return Response.json(getOfficialCitation(), {
    headers: { "Cache-Control": "no-store" },
  });
}
