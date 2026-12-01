import { demoDataset, listDemoSnapshots } from "@/lib/demo";

export function GET() {
  return Response.json(
    {
      source: "synthetic",
      dataset: demoDataset,
      snapshots: listDemoSnapshots(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
