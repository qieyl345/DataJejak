import {
  calculateDemoImpact,
  getDemoSnapshot,
  type DemoImpactAggregation,
  type DemoSeries,
} from "@/lib/demo";

const demoSeries: DemoSeries[] = ["sales", "growth_mom", "preorders"];

function isDemoSeries(value: string): value is DemoSeries {
  return demoSeries.includes(value as DemoSeries);
}

function isAggregation(value: string): value is DemoImpactAggregation {
  return value === "total" || value === "average";
}

export function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const previous = getDemoSnapshot(search.get("previous") ?? "");
  const current = getDemoSnapshot(search.get("current") ?? "");
  const series = search.get("series") ?? "";
  const startPeriod = search.get("start") ?? "";
  const endPeriod = search.get("end") ?? "";
  const aggregation = search.get("aggregation") ?? "";

  if (!previous || !current) {
    return Response.json(
      { error: "Select two available synthetic snapshots." },
      { status: 400 },
    );
  }
  if (!isDemoSeries(series)) {
    return Response.json(
      { error: "Select a supported synthetic series." },
      { status: 400 },
    );
  }
  if (!isAggregation(aggregation)) {
    return Response.json(
      { error: "Choose total change or average change." },
      { status: 400 },
    );
  }

  try {
    const report = calculateDemoImpact(
      previous,
      current,
      series,
      startPeriod,
      endPeriod,
      aggregation,
    );
    return Response.json(report, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof RangeError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
