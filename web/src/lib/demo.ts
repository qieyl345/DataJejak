export type DemoChangeKind =
  | "new_period"
  | "historical_backfill"
  | "revised"
  | "removed"
  | "restored";

export type DemoSeries = "sales" | "growth_mom" | "preorders";
export type DemoValue = number | null;
export type DemoImpactAggregation = "total" | "average";

export const demoSeriesMetadata: Record<
  DemoSeries,
  {
    label: string;
    valueUnit: string;
    changeUnit: string;
    totalAllowed: boolean;
  }
> = {
  sales: {
    label: "Sales",
    valueUnit: "synthetic RM",
    changeUnit: "synthetic RM",
    totalAllowed: true,
  },
  growth_mom: {
    label: "Month-on-month rate",
    valueUnit: "synthetic percent",
    changeUnit: "percentage points",
    totalAllowed: false,
  },
  preorders: {
    label: "Preorders",
    valueUnit: "synthetic count",
    changeUnit: "synthetic count",
    totalAllowed: true,
  },
};

export interface DemoRow {
  period: string;
  series: DemoSeries;
  value: DemoValue;
  orders: DemoValue;
  returns: DemoValue;
  giftWraps?: DemoValue;
}

export interface DemoSnapshot {
  id: string;
  label: string;
  capturedAt: string;
  columns: string[];
  rows: DemoRow[];
}

export interface DemoSnapshotInfo extends Omit<DemoSnapshot, "rows"> {
  rowCount: number;
}

export interface DemoRowChange {
  period: string;
  series: DemoSeries;
  kind: DemoChangeKind;
  previous: DemoRow | null;
  current: DemoRow | null;
  changedColumns: string[];
}

export interface DemoImpact {
  period: string;
  series: DemoSeries;
  previousValue: number;
  currentValue: number;
  absoluteChange: number;
  percentChange: number | null;
  percentagePointChange: number | null;
}

export interface DemoChartPoint {
  period: string;
  previousValue: number | null;
  currentValue: number | null;
}

export interface DemoComparison {
  source: "synthetic";
  previous: DemoSnapshotInfo;
  current: DemoSnapshotInfo;
  status: "changed" | "unchanged";
  schemaChange: {
    addedColumns: string[];
    removedColumns: string[];
  };
  changes: DemoRowChange[];
  impacts: DemoImpact[];
  chart: DemoChartPoint[];
}

export interface DemoImpactPeriod {
  period: string;
  previousValue: number | null;
  currentValue: number | null;
  change: number | null;
  matched: boolean;
  missingFrom: Array<"earlier" | "later">;
}

export interface DemoImpactReport {
  source: "synthetic";
  previous: DemoSnapshotInfo;
  current: DemoSnapshotInfo;
  series: DemoSeries;
  aggregation: DemoImpactAggregation;
  startPeriod: string;
  endPeriod: string;
  unit: string;
  matchingPeriodCount: number;
  expectedPeriodCount: number;
  aggregateChange: number | null;
  directionReversal: boolean | null;
  reversalPeriods: string[];
  periods: DemoImpactPeriod[];
}

export const demoDataset = {
  id: "paper-kite-orders",
  name: "Paper Kite Studio order ledger",
  note: "Fictional workshop data created only for this demonstration.",
  source: "Synthetic fixture",
};

export const demoSnapshots: DemoSnapshot[] = [
  {
    id: "archive-2025-06",
    label: "Archive 01 · 2025-06-01",
    capturedAt: "2025-06-01",
    columns: ["period", "series", "value", "orders", "returns"],
    rows: [
      {
        period: "2025-03-01",
        series: "sales",
        value: 1600,
        orders: 16,
        returns: 1,
      },
    ],
  },
  {
    id: "snapshot-2025-07",
    label: "Snapshot 02 · 2025-07-01",
    capturedAt: "2025-07-01",
    columns: ["period", "series", "value", "orders", "returns"],
    rows: [
      {
        period: "2025-01-01",
        series: "sales",
        value: 0,
        orders: 0,
        returns: 0,
      },
      {
        period: "2025-02-01",
        series: "sales",
        value: 1200,
        orders: 12,
        returns: 1,
      },
      {
        period: "2025-02-01",
        series: "growth_mom",
        value: 2,
        orders: null,
        returns: null,
      },
      {
        period: "2025-02-01",
        series: "preorders",
        value: 3,
        orders: 3,
        returns: 0,
      },
      {
        period: "2025-03-01",
        series: "preorders",
        value: 5,
        orders: 5,
        returns: 0,
      },
      {
        period: "2025-04-01",
        series: "preorders",
        value: 4,
        orders: 4,
        returns: 0,
      },
    ],
  },
  {
    id: "snapshot-2025-08",
    label: "Snapshot 03 · 2025-08-01",
    capturedAt: "2025-08-01",
    columns: [
      "period",
      "series",
      "value",
      "orders",
      "returns",
      "giftWraps",
    ],
    rows: [
      {
        period: "2024-12-01",
        series: "sales",
        value: 800,
        orders: 8,
        returns: 0,
        giftWraps: 0,
      },
      {
        period: "2025-01-01",
        series: "sales",
        value: 40,
        orders: 1,
        returns: 0,
        giftWraps: 0,
      },
      {
        period: "2025-02-01",
        series: "sales",
        value: 1450,
        orders: 14,
        returns: 1,
        giftWraps: 2,
      },
      {
        period: "2025-03-01",
        series: "sales",
        value: 1800,
        orders: 18,
        returns: 1,
        giftWraps: 3,
      },
      {
        period: "2025-04-01",
        series: "sales",
        value: 2100,
        orders: 21,
        returns: 2,
        giftWraps: 4,
      },
      {
        period: "2025-03-01",
        series: "preorders",
        value: 3,
        orders: 3,
        returns: 0,
        giftWraps: 0,
      },
      {
        period: "2025-04-01",
        series: "preorders",
        value: 5,
        orders: 5,
        returns: 0,
        giftWraps: 0,
      },
      {
        period: "2025-02-01",
        series: "growth_mom",
        value: 2.5,
        orders: null,
        returns: null,
        giftWraps: null,
      },
      {
        period: "2025-03-01",
        series: "growth_mom",
        value: 4.2,
        orders: null,
        returns: null,
        giftWraps: null,
      },
    ],
  },
];

const keyOf = (row: Pick<DemoRow, "period" | "series">) =>
  `${row.period}\u0000${row.series}`;

function indexRows(snapshot: DemoSnapshot): Map<string, DemoRow> {
  const rows = new Map<string, DemoRow>();
  for (const row of snapshot.rows) {
    const key = keyOf(row);
    if (rows.has(key)) {
      throw new Error(`Duplicate demo key: ${row.period}, ${row.series}`);
    }
    rows.set(key, row);
  }
  return rows;
}

function snapshotInfo(snapshot: DemoSnapshot): DemoSnapshotInfo {
  const { rows, ...info } = snapshot;
  return { ...info, rowCount: rows.length };
}

export function getDemoSnapshot(id: string): DemoSnapshot | undefined {
  return demoSnapshots.find((snapshot) => snapshot.id === id);
}

export function listDemoSnapshots(): DemoSnapshotInfo[] {
  return demoSnapshots.map(snapshotInfo);
}

const MAX_DEMO_RANGE_MONTHS = 120;

function monthIndex(value: string): number {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError("Choose a valid month in YYYY-MM format.");
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new RangeError("Choose a valid month in YYYY-MM format.");
  }
  return year * 12 + month - 1;
}

export function getMonthlyPeriods(startPeriod: string, endPeriod: string): string[] {
  const start = monthIndex(startPeriod);
  const end = monthIndex(endPeriod);
  if (start > end) {
    throw new RangeError("The start month must not be later than the end month.");
  }
  if (end - start + 1 > MAX_DEMO_RANGE_MONTHS) {
    throw new RangeError("Select a period range of 120 months or fewer.");
  }
  return Array.from({ length: end - start + 1 }, (_, offset) => {
    const index = start + offset;
    const year = Math.floor(index / 12);
    const month = (index % 12) + 1;
    return `${year}-${String(month).padStart(2, "0")}-01`;
  });
}

export function calculateDemoImpact(
  previous: DemoSnapshot,
  current: DemoSnapshot,
  series: DemoSeries,
  startPeriod: string,
  endPeriod: string,
  aggregation: DemoImpactAggregation,
): DemoImpactReport {
  const periods = getMonthlyPeriods(startPeriod, endPeriod);
  const metadata = demoSeriesMetadata[series];
  if (aggregation === "total" && !metadata.totalAllowed) {
    throw new RangeError("Total change is not meaningful for this rate series; choose average.");
  }

  const previousRows = indexRows(previous);
  const currentRows = indexRows(current);
  const alignedPeriods = periods.map((period): DemoImpactPeriod => {
    const key = `${period}\u0000${series}`;
    const previousRow = previousRows.get(key);
    const currentRow = currentRows.get(key);
    const previousValue = previousRow?.value ?? null;
    const currentValue = currentRow?.value ?? null;
    const missingFrom: DemoImpactPeriod["missingFrom"] = [];
    if (previousValue === null) missingFrom.push("earlier");
    if (currentValue === null) missingFrom.push("later");
    const change =
      previousValue === null || currentValue === null
        ? null
        : currentValue - previousValue;
    return {
      period,
      previousValue,
      currentValue,
      change,
      matched: change !== null,
      missingFrom,
    };
  });
  const matching = alignedPeriods.filter(
    (point): point is DemoImpactPeriod & { change: number } =>
      point.change !== null,
  );
  const changes = matching.map((point) => point.change);
  const aggregateChange =
    changes.length === 0
      ? null
      : aggregation === "total"
        ? changes.reduce((total, change) => total + change, 0)
        : changes.reduce((total, change) => total + change, 0) / changes.length;
  const directions = matching
    .map((point) => ({
      period: point.period,
      direction: Math.sign(point.change),
    }))
    .filter((point) => point.direction !== 0);
  const reversalPeriods: string[] = [];
  let previousDirection: number | null = null;
  for (const point of directions) {
    if (previousDirection !== null && point.direction !== previousDirection) {
      reversalPeriods.push(point.period);
    }
    previousDirection = point.direction;
  }
  const directionReversal =
    directions.length < 2 ? null : reversalPeriods.length > 0;

  return {
    source: "synthetic",
    previous: snapshotInfo(previous),
    current: snapshotInfo(current),
    series,
    aggregation,
    startPeriod,
    endPeriod,
    unit: metadata.changeUnit,
    matchingPeriodCount: matching.length,
    expectedPeriodCount: alignedPeriods.length,
    aggregateChange,
    directionReversal,
    reversalPeriods,
    periods: alignedPeriods,
  };
}

export function compareDemoSnapshots(
  previous: DemoSnapshot,
  current: DemoSnapshot,
  series: DemoSeries,
): DemoComparison {
  const previousRows = indexRows(previous);
  const currentRows = indexRows(current);
  const historyRows = new Set(
    demoSnapshots
      .filter((snapshot) => snapshot.capturedAt < previous.capturedAt)
      .flatMap((snapshot) => [...indexRows(snapshot).keys()]),
  );
  const latestBySeries = new Map<DemoSeries, string>();

  for (const row of previous.rows) {
    const latest = latestBySeries.get(row.series);
    if (!latest || row.period > latest) latestBySeries.set(row.series, row.period);
  }

  const changes: DemoRowChange[] = [];
  for (const [key, row] of currentRows) {
    if (previousRows.has(key)) continue;
    const latest = latestBySeries.get(row.series);
    const kind: DemoChangeKind = historyRows.has(key)
      ? "restored"
      : latest && row.period > latest
        ? "new_period"
        : "historical_backfill";
    changes.push({
      period: row.period,
      series: row.series,
      kind,
      previous: null,
      current: row,
      changedColumns: [],
    });
  }

  for (const [key, row] of previousRows) {
    if (!currentRows.has(key)) {
      changes.push({
        period: row.period,
        series: row.series,
        kind: "removed",
        previous: row,
        current: null,
        changedColumns: [],
      });
    }
  }

  const sharedColumns = previous.columns.filter(
    (column) =>
      current.columns.includes(column) && column !== "period" && column !== "series",
  );
  for (const [key, before] of previousRows) {
    const after = currentRows.get(key);
    if (!after) continue;
    const changedColumns = sharedColumns.filter(
      (column) =>
        before[column as keyof DemoRow] !== after[column as keyof DemoRow],
    );
    if (changedColumns.length > 0) {
      changes.push({
        period: before.period,
        series: before.series,
        kind: "revised",
        previous: before,
        current: after,
        changedColumns,
      });
    }
  }

  changes.sort(
    (a, b) =>
      a.period.localeCompare(b.period) ||
      a.series.localeCompare(b.series) ||
      a.kind.localeCompare(b.kind),
  );

  const addedColumns = current.columns
    .filter((column) => !previous.columns.includes(column))
    .sort();
  const removedColumns = previous.columns
    .filter((column) => !current.columns.includes(column))
    .sort();
  const previousSeriesRows = previous.rows.filter((row) => row.series === series);
  const currentSeriesRows = current.rows.filter((row) => row.series === series);
  const previousByPeriod = new Map(
    previousSeriesRows.map((row) => [row.period, row.value]),
  );
  const currentByPeriod = new Map(
    currentSeriesRows.map((row) => [row.period, row.value]),
  );
  const periods = [...new Set([...previousByPeriod.keys(), ...currentByPeriod.keys()])]
    .sort();
  const chart = periods.map((period) => ({
    period,
    previousValue: previousByPeriod.get(period) ?? null,
    currentValue: currentByPeriod.get(period) ?? null,
  }));
  const currentSharedKeys = [...previousRows.keys()].filter((key) =>
    currentRows.has(key),
  );
  const impacts = currentSharedKeys.flatMap((key) => {
    const before = previousRows.get(key);
    const after = currentRows.get(key);
    if (!before || !after || before.value === null || after.value === null) return [];
    if (before.series !== series) return [];
    const absoluteChange = after.value - before.value;
    const isRate = before.series === "growth_mom";
    return [
      {
        period: before.period,
        series: before.series,
        previousValue: before.value,
        currentValue: after.value,
        absoluteChange,
        percentChange:
          isRate || before.value === 0
            ? null
            : (absoluteChange / before.value) * 100,
        percentagePointChange: isRate ? absoluteChange : null,
      },
    ];
  });

  return {
    source: "synthetic",
    previous: snapshotInfo(previous),
    current: snapshotInfo(current),
    status:
      changes.length > 0 || addedColumns.length > 0 || removedColumns.length > 0
        ? "changed"
        : "unchanged",
    schemaChange: { addedColumns, removedColumns },
    changes,
    impacts,
    chart,
  };
}
