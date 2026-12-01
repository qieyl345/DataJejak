"use client";

import Link from "next/link";
import { useApiData } from "@/hooks/useApiData";
import type { OfficialCompareResponse } from "@/lib/official";
import { ResourceState } from "@/components/ResourceState";

export function OfficialCompare() {
  const { state, retry } = useApiData<OfficialCompareResponse>("/api/compare");

  return (
    <ResourceState retry={retry} state={state}>
      {(data) => (
        <>
          <section aria-labelledby="compare-state-heading" className="notice notice-warning">
            <div>
              <h2 id="compare-state-heading">Real snapshots are unavailable</h2>
              <p>{data.message}</p>
            </div>
            <span className="status-stamp">UNCONFIGURED</span>
          </section>

          <section aria-labelledby="snapshot-selection-heading" className="index-section">
            <div className="section-heading">
              <h2 id="snapshot-selection-heading">Choose two saved snapshots</h2>
              <p>Compare matching periods and keep missing values explicit</p>
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="official-previous">Earlier snapshot</label>
                <select disabled id="official-previous">
                  <option>No real snapshots available</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="official-current">Later snapshot</label>
                <select disabled id="official-current">
                  <option>No real snapshots available</option>
                </select>
              </div>
              <button className="action-button" disabled type="button">
                Compare real snapshots
              </button>
            </div>
          </section>

          <div className="detail-grid index-section">
            <section aria-labelledby="real-chart-heading" className="detail-block">
              <h2 id="real-chart-heading">Value chart</h2>
              <div className="empty-state">
                <p className="empty-title">No chart can be drawn from unavailable values.</p>
                <p className="subtle">No official observation is replaced by demo content here.</p>
              </div>
            </section>
            <section aria-labelledby="real-table-heading" className="detail-block">
              <h2 id="real-table-heading">Changed values</h2>
              <div className="empty-state">
                <p className="empty-title">No comparison rows are available.</p>
                <p className="subtle">Connect a read-only snapshot service to compare real data.</p>
              </div>
            </section>
          </div>
          <p>
            To explore the comparison controls, open the{" "}
            <Link className="text-link" href="/demo">
              separately labelled synthetic demo
            </Link>
            .
          </p>
        </>
      )}
    </ResourceState>
  );
}
