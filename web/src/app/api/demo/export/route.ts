import {
  compareDemoSnapshots,
  getDemoSnapshot,
  type DemoChangeKind,
} from "@/lib/demo";
import { buildDemoComparisonCsv } from "@/lib/csv";

const changeKinds: DemoChangeKind[] = [
  "new_period",
  "historical_backfill",
  "revised",
  "removed",
  "restored",
];

export function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const previous = getDemoSnapshot(search.get("previous") ?? "");
  const current = getDemoSnapshot(search.get("current") ?? "");
  const startPeriod = search.get("start") ?? "";
  const endPeriod = search.get("end") ?? "";
  const filter = search.get("filter") ?? "all";

  if (!previous || !current) {
    return Response.json(
      { error: "Select two available synthetic snapshots." },
      { status: 400 },
    );
  }
  if (filter !== "all" && !changeKinds.includes(filter as DemoChangeKind)) {
    return Response.json(
      { error: "Select a supported synthetic change type." },
      { status: 400 },
    );
  }

  try {
    const comparison = compareDemoSnapshots(previous, current, "sales");
    const changes =
      filter === "all"
        ? comparison.changes
        : comparison.changes.filter((change) => change.kind === filter);
    const csv = buildDemoComparisonCsv(
      previous,
      current,
      changes,
      startPeriod,
      endPeriod,
    );
    return new Response(csv, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition":
          'attachment; filename="datajejak-paper-kite-comparison.csv"',
        "Content-Type": "text/csv; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof RangeError) {
      const status = error.message.startsWith("Export is limited") ? 413 : 400;
      return Response.json({ error: error.message }, { status });
    }
    throw error;
  }
}
