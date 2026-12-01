"use client";

import { useState } from "react";
import { ResourceState } from "@/components/ResourceState";
import { useApiData } from "@/hooks/useApiData";
import {
  demoSeriesMetadata,
  getMonthlyPeriods,
  listDemoSnapshots,
} from "@/lib/demo";
import type {
  DemoImpactAggregation,
  DemoImpactReport,
  DemoSeries,
} from "@/lib/demo";

const snapshots = listDemoSnapshots();

function isDemoSeries(value: string): value is DemoSeries {
  return value === "sales" || value === "growth_mom" || value === "preorders";
}

function formatValue(value: number | null, series: DemoSeries) {
  if (value === null) return "Not recorded";
  if (series === "sales") return `RM ${value.toLocaleString("en-MY")}`;
  if (series === "growth_mom") return `${value.toFixed(1)}%`;
  return value.toLocaleString("en-MY");
}

function formatChange(value: number | null, unit: string) {
  if (value === null) return "Not calculated";
  const signed = value > 0 ? `+${value}` : String(value);
  return `${signed} ${unit}`;
}

export function DemoImpactExperience() {
  const [previousId, setPreviousId] = useState("snapshot-2025-07");
  const [currentId, setCurrentId] = useState("snapshot-2025-08");
  const [series, setSeries] = useState<DemoSeries>("preorders");
  const [startPeriod, setStartPeriod] = useState("2025-03");
  const [endPeriod, setEndPeriod] = useState("2025-04");
  const [aggregation, setAggregation] = useState<DemoImpactAggregation>("total");
  const query = new URLSearchParams({
    previous: previousId,
    current: currentId,
    series,
    start: startPeriod,
    end: endPeriod,
    aggregation,
  });
  const impact = useApiData<DemoImpactReport>(`/api/demo/impact?${query}`);

  function changeSeries(value: string) {
    if (!isDemoSeries(value)) return;
    setSeries(value);
    if (!demoSeriesMetadata[value].totalAllowed) setAggregation("average");
  }

  let validPeriodRange = false;
  try {
    getMonthlyPeriods(startPeriod, endPeriod);
    validPeriodRange = true;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }

  return (
    <>
      <header className="page-intro">
        <div>
          <h1>Impact</h1>
          <p className="lede">
            Aggregate observed changes only across months with values in both selected snapshots.
          </p>
        </div>
        <p className="page-code">
          Comparison unit
          <strong>{demoSeriesMetadata[series].changeUnit}</strong>
        </p>
      </header>

      <section aria-label="Synthetic impact controls" className="form-row">
        <div className="field">
          <label htmlFor="impact-earlier">Earlier snapshot</label>
          <select
            id="impact-earlier"
            onChange={(event) => setPreviousId(event.target.value)}
            value={previousId}
          >
            {snapshots.map((snapshot) => (
              <option key={snapshot.id} value={snapshot.id}>
                {snapshot.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="impact-later">Later snapshot</label>
          <select
            id="impact-later"
            onChange={(event) => setCurrentId(event.target.value)}
            value={currentId}
          >
            {snapshots.map((snapshot) => (
              <option key={snapshot.id} value={snapshot.id}>
                {snapshot.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="impact-series">Series</label>
          <select
            id="impact-series"
            onChange={(event) => changeSeries(event.target.value)}
            value={series}
          >
            {Object.entries(demoSeriesMetadata).map(([value, metadata]) => (
              <option key={value} value={value}>
                {metadata.label} · {metadata.valueUnit}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="impact-aggregation">Calculation</label>
          <select
            id="impact-aggregation"
            onChange={(event) =>
              setAggregation(event.target.value as DemoImpactAggregation)
            }
            value={aggregation}
          >
            {demoSeriesMetadata[series].totalAllowed ? (
              <option value="total">Total change</option>
            ) : null}
            <option value="average">Average change per matching month</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="impact-start">From month</label>
          <input
            id="impact-start"
            max={endPeriod}
            onChange={(event) => setStartPeriod(event.target.value)}
            type="month"
            value={startPeriod}
          />
        </div>
        <div className="field">
          <label htmlFor="impact-end">Through month</label>
          <input
            id="impact-end"
            min={startPeriod}
            onChange={(event) => setEndPeriod(event.target.value)}
            type="month"
            value={endPeriod}
          />
        </div>
      </section>

      {!validPeriodRange ? (
        <p className="range-error" role="alert">
          Choose a valid inclusive range of no more than 120 months.
        </p>
      ) : (
        <ResourceState retry={impact.retry} state={impact.state}>
          {(report) => <ImpactResult report={report} />}
        </ResourceState>
      )}
    </>
  );
}

function ImpactResult({ report }: { report: DemoImpactReport }) {
  const label =
    report.aggregation === "total"
      ? "Total change across matching months"
      : "Average change per matching month";

  return (
    <>
      <section aria-labelledby="impact-summary-heading" className="index-section">
        <div className="section-heading">
          <h2 id="impact-summary-heading">{label}</h2>
          <p>
            {report.matchingPeriodCount} matching of {report.expectedPeriodCount} months
          </p>
        </div>
        {report.aggregateChange === null ? (
          <div className="empty-state" role="status">
            <p className="empty-title">No matching non-null values in this range.</p>
            <p className="subtle">Missing values are never treated as zero.</p>
          </div>
        ) : (
          <p className="impact-summary">
            <strong>{formatChange(report.aggregateChange, report.unit)}</strong>
            <span>
              {report.aggregation === "total"
                ? "Sum of later minus earlier values on matching months."
                : "Mean of later minus earlier values on matching months."}
            </span>
          </p>
        )}
      </section>

      <section
        aria-labelledby="impact-direction-heading"
        className={`notice ${report.directionReversal ? "notice-warning" : ""} index-section`}
      >
        <div>
          <h2 id="impact-direction-heading">
            {report.directionReversal === true
              ? "Direction reversal within the selected range"
              : report.directionReversal === false
                ? "No direction reversal detected"
                : "Direction reversal cannot be assessed"}
          </h2>
          <p>
            {report.directionReversal === true
              ? `The matched monthly changes switch direction at ${report.reversalPeriods.join(", ")}.`
              : report.directionReversal === false
                ? "The matching monthly changes do not switch between increases and decreases."
                : "At least two non-zero matched changes are needed to assess direction."}
          </p>
        </div>
        <span className="status-stamp">
          {report.directionReversal === true
            ? "MIXED DIRECTION"
            : report.directionReversal === false
              ? "OBSERVED"
              : "INSUFFICIENT"}
        </span>
      </section>

      <section aria-labelledby="impact-periods-heading" className="index-section">
        <div className="section-heading">
          <h2 id="impact-periods-heading">Monthly alignment</h2>
          <p>Only periods present in both snapshots contribute to the calculation</p>
        </div>
        <div
          aria-label="Synthetic impact periods"
          className="index-table-wrap"
          role="region"
          tabIndex={0}
        >
          <table className="index-table impact-table">
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Earlier value</th>
                <th scope="col">Later value</th>
                <th scope="col">Difference</th>
                <th scope="col">Alignment</th>
              </tr>
            </thead>
            <tbody>
              {report.periods.map((point) => (
                <tr key={point.period}>
                  <th scope="row">{point.period.slice(0, 7)}</th>
                  <td>{formatValue(point.previousValue, report.series)}</td>
                  <td>{formatValue(point.currentValue, report.series)}</td>
                  <td>{formatChange(point.change, report.unit)}</td>
                  <td>
                    {point.matched
                      ? "Matched"
                      : `Missing from ${point.missingFrom.join(" and ")}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="table-scroll-note">Scroll within the table to read every field.</p>
      </section>

      <p className="body-copy factual-note">
        Synthetic fixture only. Snapshot dates are capture dates, not source publication dates.
        Observed differences do not explain why values changed.
      </p>
    </>
  );
}
