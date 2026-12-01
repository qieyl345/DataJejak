import {
  demoDataset,
  getMonthlyPeriods,
  type DemoRowChange,
  type DemoSnapshot,
} from "./demo";
import { getDemoCitation } from "./citation";

export const MAX_CSV_ROWS = 10_000;

const csvHeaders = [
  "record_type",
  "dataset",
  "source",
  "earlier_snapshot",
  "earlier_snapshot_date",
  "earlier_sha256",
  "later_snapshot",
  "later_snapshot_date",
  "later_sha256",
  "period_start",
  "period_end",
  "period",
  "series",
  "change_type",
  "earlier_value",
  "later_value",
  "changed_fields",
];

export function csvCell(value: string | number | null): string {
  if (value === null) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new RangeError("CSV values must be finite numbers.");
    return String(value);
  }
  let text = String(value);
  if (
    /^[\u0000-\u0020\u00a0\u200b\ufeff]*[=+\-@]/.test(value)
  ) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

export function buildDemoComparisonCsv(
  previous: DemoSnapshot,
  current: DemoSnapshot,
  changes: DemoRowChange[],
  startPeriod: string,
  endPeriod: string,
): string {
  getMonthlyPeriods(startPeriod, endPeriod);
  const boundedChanges = changes.filter((change) => {
    const month = change.period.slice(0, 7);
    return month >= startPeriod && month <= endPeriod;
  });
  if (boundedChanges.length > MAX_CSV_ROWS) {
    throw new RangeError(`Export is limited to ${MAX_CSV_ROWS} change rows.`);
  }

  const earlierCitation = getDemoCitation(previous);
  const laterCitation = getDemoCitation(current);
  const attribution = [
    demoDataset.id,
    earlierCitation.source,
    previous.id,
    previous.capturedAt,
    earlierCitation.contentHash,
    current.id,
    current.capturedAt,
    laterCitation.contentHash,
    startPeriod,
    endPeriod,
  ];
  const dataRows =
    boundedChanges.length === 0
      ? [[
          "metadata",
          ...attribution,
          null,
          null,
          null,
          null,
          null,
          null,
        ]]
      : boundedChanges.map((change) => [
          "change",
          ...attribution,
          change.period,
          change.series,
          change.kind,
          change.previous?.value ?? null,
          change.current?.value ?? null,
          change.changedColumns.join(", "),
        ]);
  return [csvHeaders, ...dataRows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n")
    .concat("\r\n");
}
