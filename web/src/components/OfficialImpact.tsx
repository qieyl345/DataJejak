"use client";

import Link from "next/link";
import { ResourceState } from "@/components/ResourceState";
import { useApiData } from "@/hooks/useApiData";
import type { OfficialImpactResponse } from "@/lib/official";

export function OfficialImpact() {
  const { state, retry } = useApiData<OfficialImpactResponse>("/api/impact");

  return (
    <ResourceState retry={retry} state={state}>
      {(data) => (
        <>
          <header className="page-intro">
            <div>
              <h1>Impact</h1>
              <p className="lede">
                Compare matching monthly periods using only calculations valid for the series
                unit.
              </p>
            </div>
            <p className="page-code">
              Official snapshots
              <strong>UNCONFIGURED</strong>
            </p>
          </header>

          <section aria-labelledby="official-impact-state" className="notice notice-warning">
            <div>
              <h2 id="official-impact-state">No official impact can be calculated</h2>
              <p>{data.message}</p>
            </div>
            <span className="status-stamp">UNCONFIGURED</span>
          </section>

          <section aria-labelledby="official-impact-rules" className="index-section">
            <div className="section-heading">
              <h2 id="official-impact-rules">Calculation boundaries</h2>
              <p>Observed difference only</p>
            </div>
            <p className="body-copy">
              Periods must exist with numeric values in both selected snapshots. Missing values are
              not treated as zero. Aggregations depend on the series unit; percent-rate changes are
              expressed in percentage points and are not summed. A change does not explain its
              cause.
            </p>
            <p>
              Explore these controls with the{" "}
              <Link className="text-link" href="/demo/impact">
                separately labelled synthetic impact example
              </Link>
              .
            </p>
          </section>
        </>
      )}
    </ResourceState>
  );
}
