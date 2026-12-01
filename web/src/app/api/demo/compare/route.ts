import {
  compareDemoSnapshots,
  getDemoSnapshot,
  type DemoSeries,
} from "@/lib/demo";

const seriesValues: DemoSeries[] = ["sales", "growth_mom", "preorders"];

function isDemoSeries(value: string): value is DemoSeries {
  return seriesValues.some((series) => series === value);
}

export function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const previous = getDemoSnapshot(search.get("previous") ?? "");
  const current = getDemoSnapshot(search.get("current") ?? "");
  const requestedSeries = search.get("series") ?? "sales";

  if (!previous || !current) {
    return Response.json(
      { error: "Select two available synthetic snapshots." },
      { status: 400 },
    );
  }
  if (!isDemoSeries(requestedSeries)) {
    return Response.json(
      { error: "Select a supported synthetic series." },
      { status: 400 },
    );
  }

  return Response.json(
    compareDemoSnapshots(previous, current, requestedSeries),
    { headers: { "Cache-Control": "no-store" } },
  );
}
