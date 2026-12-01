import { getOfficialDataset } from "@/lib/official";

export function GET() {
  return Response.json(getOfficialDataset(), {
    headers: { "Cache-Control": "no-store" },
  });
}
