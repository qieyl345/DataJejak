"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ResourceState } from "@/components/ResourceState";
import { useApiData } from "@/hooks/useApiData";
import { getMonthlyPeriods } from "@/lib/demo";
import type {
  DemoChangeKind,
  DemoComparison,
  DemoSeries,
  DemoSnapshotInfo,
} from "@/lib/demo";

interface DemoCatalogResponse {
  source: "synthetic";
  dataset: {
    id: string;
    name: string;
    note: string;
    source: string;
  };
  snapshots: DemoSnapshotInfo[];
}

type DemoView = "overview" | "dataset" | "compare";

const changeKinds: DemoChangeKind[] = [
  "new_period",
  "historical_backfill",
  "revised",
  "removed",
  "restored",
];

const kindLabels: Record<DemoChangeKind, string> = {
  new_period: "New period",
  historical_backfill: "Historical backfill",
  revised: "Revised value",
  removed: "Removed",
  restored: "Restored",
};

function isDemoSeries(value: string): value is DemoSeries {
  return value === "sales" || value === "growth_mom" || value === "preorders";
}

function isChangeKind(value: string): value is DemoChangeKind {
  return changeKinds.some((kind) => kind === value);
}

function formatValue(value: number | null | undefined, series: DemoSeries) {
  if (value === null || value === undefined) return "Not present";
  if (series === "sales") return `RM ${value.toLocaleString("en-MY")}`;
  if (series === "growth_mom") return `${value.toFixed(1)}%`;
  return value.toLocaleString("en-MY");
}

function seriesDescription(series: DemoSeries) {
  if (series === "sales") return "Sales value (synthetic RM)";
  if (series === "growth_mom") return "Month-on-month rate (synthetic %)";
  return "Preorders (synthetic count)";
}

function formatImpact(
  value: number,
  suffix: "percent" | "points",
) {
  const rounded = Number(value.toFixed(1));
  const signed = rounded > 0 ? `+${rounded}` : `${rounded}`;
  if (suffix === "points") return `${signed} percentage points`;
  return `${signed}%`;
}

function isValidMonthRange(start: string, end: string) {
  try {
    getMonthlyPeriods(start, end);
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

export function DemoExperience() {
  const [view, setView] = useState<DemoView>("overview");
  const [previousId, setPreviousId] = useState("snapshot-2025-07");
  const [currentId, setCurrentId] = useState("snapshot-2025-08");
  const [series, setSeries] = useState<DemoSeries>("sales");
  const [changeFilter, setChangeFilter] = useState<"all" | DemoChangeKind>("all");
  const catalog = useApiData<DemoCatalogResponse>("/api/demo/snapshots");
  const comparisonPath = `/api/demo/compare?previous=${encodeURIComponent(previousId)}&current=${encodeURIComponent(currentId)}&series=${series}`;
  const comparison = useApiData<DemoComparison>(comparisonPath);

  return (
    <ResourceState retry={catalog.retry} state={catalog.state}>
      {(data) => {
        const selectedComparison =
          comparison.state.status === "ready" ? comparison.state.data : null;
        const revisionCount =
          selectedComparison?.changes.filter((change) => change.kind === "revised")
            .length ?? null;

        return (
          <>
            <section aria-label="Synthetic demo views" className="demo-tabs">
              {(["overview", "dataset", "compare"] as const).map((nextView) => (
                <button
                  aria-pressed={view === nextView}
                  className="demo-tab"
                  key={nextView}
                  onClick={() => setView(nextView)}
                  type="button"
                >
                  {nextView === "overview"
                    ? "Overview"
                    : nextView === "dataset"
                      ? "Dataset"
                      : "Compare"}
                </button>
              ))}
            </section>

            {view === "overview" ? (
              <DemoOverview
                datasetName={data.dataset.name}
                revisionCount={revisionCount}
                snapshots={data.snapshots}
                onCompare={() => setView("compare")}
              />
            ) : null}
            {view === "dataset" ? (
              <DemoDataset
                datasetName={data.dataset.name}
                datasetNote={data.dataset.note}
                revisionCount={revisionCount}
                snapshots={data.snapshots}
              />
            ) : null}
            {view === "compare" ? (
              <DemoCompare
                comparison={comparison.state}
                currentId={currentId}
                datasetName={data.dataset.name}
                filter={changeFilter}
                onCurrentChange={setCurrentId}
                onFilterChange={setChangeFilter}
                onPreviousChange={setPreviousId}
                onRetry={comparison.retry}
                onSeriesChange={setSeries}
                previousId={previousId}
                series={series}
                snapshots={data.snapshots}
              />
            ) : null}
          </>
        );
      }}
    </ResourceState>
  );
}

function DemoOverview({
  datasetName,
  revisionCount,
  snapshots,
  onCompare,
}: {
  datasetName: string;
  revisionCount: number | null;
  snapshots: DemoSnapshotInfo[];
  onCompare: () => void;
}) {
  return (
    <>
      <header className="page-intro">
        <div>
          <h1>Overview</h1>
          <p className="lede">
            A separate sandbox for learning how saved dataset records can differ.
          </p>
        </div>
        <p className="page-code">
          Fixture
          <strong>FICTIONAL / READ-ONLY</strong>
        </p>
      </header>

      <section aria-labelledby="demo-index-heading" className="index-section">
        <div className="section-heading">
          <h2 id="demo-index-heading">Synthetic dataset index</h2>
          <p>Nothing here is an official observation</p>
        </div>
        <div className="index-table-wrap" role="region" aria-label="Synthetic dataset index" tabIndex={0}>
          <table className="index-table">
            <thead>
              <tr>
                <th scope="col">Fictional record</th>
                <th scope="col">Snapshot dates</th>
                <th scope="col">Revised keys</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <span className="record-code">DEMO · PAPER KITE</span>
                  <br />
                  <strong>{datasetName}</strong>
                </td>
                <td>{snapshots.length} synthetic snapshots</td>
                <td>{revisionCount === null ? "Loading" : `${revisionCount} revised keys`}</td>
                <td>
                  <button className="action-button" onClick={onCompare} type="button">
                    Compare snapshots
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="table-scroll-note">Scroll within the table to read every field.</p>
      </section>

      <section aria-labelledby="demo-method-heading" className="index-section">
        <div className="section-heading">
          <h2 id="demo-method-heading">What this example demonstrates</h2>
          <p>Observed difference, not an explanation</p>
        </div>
        <p className="body-copy">
          The fictional archive includes a new period, a historical backfill, revised and removed
          rows, a restored row, and an added field. The labels describe the comparison only; they
          do not suggest why an editor or publisher changed a value.
        </p>
      </section>
    </>
  );
}

function DemoDataset({
  datasetName,
  datasetNote,
  revisionCount,
  snapshots,
}: {
  datasetName: string;
  datasetNote: string;
  revisionCount: number | null;
  snapshots: DemoSnapshotInfo[];
}) {
  return (
    <>
      <header className="page-intro">
        <div>
          <h1>{datasetName}</h1>
          <p className="lede">{datasetNote}</p>
        </div>
        <p className="page-code">
          Record ID
          <strong className="mono">PAPER-KITE-ORDERS</strong>
        </p>
      </header>

      <section aria-labelledby="demo-dataset-state" className="notice">
        <div>
          <h2 id="demo-dataset-state">Synthetic fixture only</h2>
          <p>
            These values are authored for demonstration and are not from DOSM or any real
            workshop.
          </p>
        </div>
        <span className="status-stamp">FICTIONAL</span>
      </section>

      <div className="detail-grid index-section">
        <section aria-labelledby="demo-history-heading" className="detail-block">
          <div className="section-heading">
            <h2 id="demo-history-heading">Snapshot history</h2>
            <p>{revisionCount === null ? "Loading revision count" : `${revisionCount} revised keys in the selected comparison`}</p>
          </div>
          <div className="index-table-wrap" role="region" aria-label="Synthetic snapshot history" tabIndex={0}>
            <table className="index-table">
              <thead>
                <tr>
                  <th scope="col">Snapshot</th>
                  <th scope="col">Captured</th>
                  <th scope="col">Rows</th>
                  <th scope="col">Citation</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((snapshot) => (
                  <tr key={snapshot.id}>
                    <td>
                      <strong>{snapshot.label}</strong>
                      <br />
                      <span className="mono subtle">{snapshot.id}</span>
                    </td>
                    <td>
                      <time dateTime={snapshot.capturedAt}>{snapshot.capturedAt}</time>
                    </td>
                    <td>{snapshot.rowCount}</td>
                    <td>
                      <Link
                        className="text-link"
                        href={`/demo/citation?snapshot=${encodeURIComponent(snapshot.id)}`}
                      >
                        Cite snapshot
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="table-scroll-note">Scroll within the table to read every field.</p>
        </section>

        <aside aria-labelledby="demo-source-heading" className="detail-block">
          <h2 id="demo-source-heading">Fixture record</h2>
          <dl className="metadata-list">
            <dt>Origin</dt>
            <dd>Synthetic fixture</dd>
            <dt>Data status</dt>
            <dd>Fictional; not official</dd>
            <dt>Comparison</dt>
            <dd>Read-only</dd>
            <dt>Attribution</dt>
            <dd>Not applicable; no external source</dd>
          </dl>
        </aside>
      </div>
    </>
  );
}

function SnapshotFan({
  currentId,
  onCurrentChange,
  onPreviousChange,
  previousId,
  snapshots,
}: {
  currentId: string;
  onCurrentChange: (value: string) => void;
  onPreviousChange: (value: string) => void;
  previousId: string;
  snapshots: DemoSnapshotInfo[];
}) {
  const previous = snapshots.find((snapshot) => snapshot.id === previousId);
  const current = snapshots.find((snapshot) => snapshot.id === currentId);

  return (
    <section aria-labelledby="snapshot-selection-heading" className="index-section">
      <div className="section-heading">
        <h2 id="snapshot-selection-heading">Choose two snapshot records</h2>
        <p>Each card names one immutable version</p>
      </div>
      <p className="body-copy">
        Set one record as earlier and another as later. The same record can be selected in either
        role.
      </p>
      <div
        aria-label="Synthetic snapshot cards; focus and scroll to browse"
        className="snapshot-deck"
        role="list"
        tabIndex={0}
      >
        {snapshots.map((snapshot, index) => (
          <article
            aria-label={`Snapshot ${snapshot.label}`}
            className={`snapshot-card snapshot-card-${index + 1}${
              previousId === snapshot.id || currentId === snapshot.id
                ? " snapshot-card-selected"
                : ""
            }`}
            key={snapshot.id}
            role="listitem"
          >
            <div className="snapshot-card-heading">
              <span className="record-code">INDEX {String(index + 1).padStart(2, "0")}</span>
              <span className="mono subtle">{snapshot.rowCount} rows</span>
            </div>
            <h3>{snapshot.label}</h3>
            <p className="mono">{snapshot.id}</p>
            <time dateTime={snapshot.capturedAt}>{snapshot.capturedAt}</time>
            <div className="snapshot-actions">
              <button
                aria-label={`Set ${snapshot.label} as earlier snapshot`}
                aria-pressed={previousId === snapshot.id}
                className="snapshot-role-button"
                onClick={() => onPreviousChange(snapshot.id)}
                type="button"
              >
                Earlier
              </button>
              <button
                aria-label={`Set ${snapshot.label} as later snapshot`}
                aria-pressed={currentId === snapshot.id}
                className="snapshot-role-button"
                onClick={() => onCurrentChange(snapshot.id)}
                type="button"
              >
                Later
              </button>
            </div>
          </article>
        ))}
      </div>
      <div
        aria-label="Selected comparison pair"
        aria-live="polite"
        className="selection-pair"
        role="region"
      >
        <div className="selected-record-card selected-record-earlier">
          <span>Earlier record</span>
          <strong>{previous?.label ?? "Choose a snapshot"}</strong>
          <span className="mono">{previous?.id ?? "No earlier record selected"}</span>
          {previous ? <time dateTime={previous.capturedAt}>Captured {previous.capturedAt}</time> : null}
        </div>
        <span aria-hidden="true" className="pair-connector">
          →
        </span>
        <div className="selected-record-card selected-record-later">
          <span>Later record</span>
          <strong>{current?.label ?? "Choose a snapshot"}</strong>
          <span className="mono">{current?.id ?? "No later record selected"}</span>
          {current ? <time dateTime={current.capturedAt}>Captured {current.capturedAt}</time> : null}
        </div>
      </div>
      <p className="mobile-scroll-note">Scroll the snapshot cards horizontally to browse the archive.</p>
    </section>
  );
}

function DemoCompare({
  comparison,
  currentId,
  datasetName,
  filter,
  onCurrentChange,
  onFilterChange,
  onPreviousChange,
  onRetry,
  onSeriesChange,
  previousId,
  series,
  snapshots,
}: {
  comparison:
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; data: DemoComparison };
  currentId: string;
  datasetName: string;
  filter: "all" | DemoChangeKind;
  onCurrentChange: (value: string) => void;
  onFilterChange: (value: "all" | DemoChangeKind) => void;
  onPreviousChange: (value: string) => void;
  onRetry: () => void;
  onSeriesChange: (value: DemoSeries) => void;
  previousId: string;
  series: DemoSeries;
  snapshots: DemoSnapshotInfo[];
}) {
  const [exportStart, setExportStart] = useState("2024-12");
  const [exportEnd, setExportEnd] = useState("2025-04");
  const result = comparison.status === "ready" ? comparison.data : null;
  const visibleChanges =
    result?.changes.filter((change) => filter === "all" || change.kind === filter) ?? [];
  const seriesLabel = seriesDescription(series);
  const exportRangeValid = isValidMonthRange(exportStart, exportEnd);
  const exportQuery = new URLSearchParams({
    previous: previousId,
    current: currentId,
    start: exportStart,
    end: exportEnd,
    filter,
  });
  const exportPath = `/api/demo/export?${exportQuery.toString()}`;

  return (
    <>
      <header className="page-intro">
        <div>
          <h1>Compare snapshots</h1>
          <p className="lede">
            Inspect aligned values from two saved records of {datasetName}.
          </p>
        </div>
        <p className="page-code">
          Comparison status
          <strong>{result?.status === "changed" ? "DIFFERENCES FOUND" : "SYNTHETIC"}</strong>
        </p>
      </header>

      <SnapshotFan
        currentId={currentId}
        onCurrentChange={onCurrentChange}
        onPreviousChange={onPreviousChange}
        previousId={previousId}
        snapshots={snapshots}
      />

      <section aria-label="Comparison filters" className="form-row">
        <div className="field">
          <label htmlFor="change-series">Chart series</label>
          <select
            id="change-series"
            onChange={(event) => {
              const value = event.target.value;
              if (isDemoSeries(value)) onSeriesChange(value);
            }}
            value={series}
          >
            <option value="sales">Sales</option>
            <option value="growth_mom">Month-on-month rate</option>
            <option value="preorders">Preorders</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="change-filter">Change type</label>
          <select
            id="change-filter"
            onChange={(event) => {
              const value = event.target.value;
              if (value === "all" || isChangeKind(value)) onFilterChange(value);
            }}
            value={filter}
          >
            <option value="all">All change types</option>
            {changeKinds.map((kind) => (
              <option key={kind} value={kind}>
                {kindLabels[kind]}
              </option>
            ))}
          </select>
        </div>
      </section>

      {comparison.status === "loading" ? (
        <p className="loading-mark" role="status">
          Comparing selected snapshots…
        </p>
      ) : comparison.status === "error" ? (
        <section className="empty-state" role="alert">
          <p className="empty-title">The synthetic comparison could not be loaded.</p>
          <p className="subtle">{comparison.message}</p>
          <button className="action-button" onClick={onRetry} type="button">
            Try again
          </button>
        </section>
      ) : result ? (
        <>
          <section aria-labelledby="demo-chart-heading" className="index-section">
            <div className="section-heading">
              <h2 id="demo-chart-heading">{seriesLabel}</h2>
              <p>Values aligned by month · synthetic snapshots</p>
            </div>
            {result.chart.length > 0 ? (
              <>
                <div
                  aria-label={`${seriesLabel} snapshot comparison chart`}
                  className="chart-frame"
                  role="img"
                >
                  <ResponsiveContainer height={260} minWidth={0} width="100%">
                    <LineChart
                      accessibilityLayer
                      data={result.chart}
                      margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
                    >
                      <CartesianGrid stroke="#cbd4d9" strokeDasharray="2 5" />
                      <XAxis
                        dataKey="period"
                        tick={{ fill: "#4d5d67", fontSize: 11 }}
                        tickFormatter={(value: string) => value.slice(0, 7)}
                      />
                      <YAxis
                        tick={{ fill: "#4d5d67", fontSize: 11 }}
                        width={66}
                      />
                      <Tooltip
                        formatter={(value) =>
                          value === null || value === undefined
                            ? "No value"
                            : formatValue(Number(value), series)
                        }
                        labelFormatter={(value) => `Period ${value}`}
                      />
                      <Line
                        connectNulls={false}
                        dataKey="previousValue"
                        dot={{ r: 3 }}
                        name="Earlier snapshot"
                        stroke="#687780"
                        strokeDasharray="5 4"
                        strokeWidth={2}
                        type="linear"
                      />
                      <Line
                        connectNulls={false}
                        dataKey="currentValue"
                        dot={{ r: 3 }}
                        name="Later snapshot"
                        stroke="#236a9a"
                        strokeWidth={2.5}
                        type="linear"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div aria-label="Chart series key" className="chart-legend">
                  <span className="legend-key">
                    <span aria-hidden="true" className="legend-line legend-line-old" />
                    Earlier snapshot
                  </span>
                  <span className="legend-key">
                    <span aria-hidden="true" className="legend-line legend-line-new" />
                    Later snapshot
                  </span>
                </div>
              </>
            ) : (
              <div className="empty-state">
                <p className="empty-title">No points for this series in the selected snapshots.</p>
              </div>
            )}
          </section>

          <section aria-labelledby="impact-heading" className="index-section">
            <div className="section-heading">
              <h2 id="impact-heading">Matching-period impact</h2>
              <p>Only keys present in both selected snapshots</p>
            </div>
            {result.impacts.length > 0 ? (
              <div className="impact-strip">
                {result.impacts.map((impact) => (
                  <div className="impact-item" key={`${impact.period}-${impact.series}`}>
                    <span>{impact.period}</span>
                    <strong>
                      {formatValue(impact.previousValue, impact.series)} →{" "}
                      {formatValue(impact.currentValue, impact.series)}
                    </strong>
                    <span>
                      {impact.percentagePointChange !== null
                        ? formatImpact(impact.percentagePointChange, "points")
                        : impact.percentChange === null
                          ? "Percent change undefined: earlier value is zero"
                          : `${formatImpact(impact.percentChange, "percent")} change`}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <p className="empty-title">No matching non-null values for this series.</p>
              </div>
            )}
          </section>

          <section aria-labelledby="changes-heading" className="index-section">
            <div className="section-heading">
              <h2 id="changes-heading">Changed records</h2>
              <p>
                {visibleChanges.length}{" "}
                {visibleChanges.length === 1 ? "record" : "records"} · values shown as text
              </p>
            </div>
            {result.schemaChange.addedColumns.length > 0 ||
            result.schemaChange.removedColumns.length > 0 ? (
              <p className="body-copy">
                Schema change:{" "}
                {result.schemaChange.addedColumns.length > 0
                  ? `added ${result.schemaChange.addedColumns.join(", ")}`
                  : ""}
                {result.schemaChange.addedColumns.length > 0 &&
                result.schemaChange.removedColumns.length > 0
                  ? "; "
                  : ""}
                {result.schemaChange.removedColumns.length > 0
                  ? `removed ${result.schemaChange.removedColumns.join(", ")}`
                  : ""}
                .
              </p>
            ) : null}
            {visibleChanges.length > 0 ? (
              <>
                <div className="index-table-wrap" role="region" aria-label="Changed records table" tabIndex={0}>
                  <table className="index-table change-table">
                    <thead>
                      <tr>
                        <th scope="col">Period</th>
                        <th scope="col">Series</th>
                        <th scope="col">Change type</th>
                        <th scope="col">Earlier value</th>
                        <th scope="col">Later value</th>
                        <th scope="col">Changed fields</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleChanges.map((change) => (
                        <tr key={`${change.period}-${change.series}-${change.kind}`}>
                          <td>
                            <time dateTime={change.period}>{change.period}</time>
                          </td>
                          <td>{change.series}</td>
                          <td>
                            <span className={`change-tag change-${change.kind}`}>
                              {kindLabels[change.kind]}
                            </span>
                          </td>
                          <td>{formatValue(change.previous?.value, change.series)}</td>
                          <td>{formatValue(change.current?.value, change.series)}</td>
                          <td>{change.changedColumns.join(", ") || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="table-scroll-note">Scroll within the table to read every field.</p>
              </>
            ) : (
              <div className="empty-state">
                <p className="empty-title">
                  {result.changes.length === 0
                    ? "These snapshots have no row changes."
                    : "No records match this change-type filter."}
                </p>
                <p className="subtle">No missing value is treated as zero.</p>
              </div>
            )}
          </section>

          <section aria-labelledby="comparison-export-heading" className="index-section">
            <div className="section-heading">
              <h2 id="comparison-export-heading">Download comparison CSV</h2>
              <p>Attribution and inclusive period bounds travel with every export</p>
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="export-start">From month</label>
                <input
                  id="export-start"
                  max={exportEnd}
                  onChange={(event) => setExportStart(event.target.value)}
                  type="month"
                  value={exportStart}
                />
              </div>
              <div className="field">
                <label htmlFor="export-end">Through month</label>
                <input
                  id="export-end"
                  min={exportStart}
                  onChange={(event) => setExportEnd(event.target.value)}
                  type="month"
                  value={exportEnd}
                />
              </div>
              {exportRangeValid ? (
                <a className="action-link" href={exportPath}>
                  Download selected comparison
                </a>
              ) : (
                <button className="action-button" disabled type="button">
                  Correct the period range
                </button>
              )}
            </div>
            <p className="subtle">
              Exports cover at most 120 months and 10,000 changed rows. Spreadsheet formula-like
              text is escaped; numeric values remain numeric.
            </p>
          </section>
        </>
      ) : null}
    </>
  );
}
