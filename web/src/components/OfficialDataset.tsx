"use client";

import { useApiData } from "@/hooks/useApiData";
import type { OfficialDatasetResponse } from "@/lib/official";
import { ResourceState } from "@/components/ResourceState";

export function OfficialDataset() {
  const { state, retry } = useApiData<OfficialDatasetResponse>(
    "/api/datasets/trade_headline",
  );

  return (
    <ResourceState retry={retry} state={state}>
      {(data) => (
        <>
          <section aria-labelledby="dataset-state-heading" className="notice notice-warning">
            <div>
              <h2 id="dataset-state-heading">No live series loaded</h2>
              <p>{data.message}</p>
            </div>
            <span className="status-stamp">UNCONFIGURED</span>
          </section>

          <div className="detail-grid index-section">
            <div>
              <section aria-labelledby="series-heading" className="detail-block">
                <div className="section-heading">
                  <h2 id="series-heading">Current series</h2>
                  <p>Values are not available in web mode</p>
                </div>
                <div className="empty-state">
                  <p className="empty-title">Chart unavailable until snapshots are connected.</p>
                  <p className="subtle">
                    The local M1 baseline is not served as a live web snapshot.
                  </p>
                </div>
              </section>

              <section aria-labelledby="history-heading" className="detail-block">
                <div className="section-heading">
                  <h2 id="history-heading">Snapshot history</h2>
                  <p>Read-only archive</p>
                </div>
                <div className="empty-state">
                  <p className="empty-title">History is unavailable.</p>
                  <p className="subtle">
                    Revision count and saved snapshot dates are not reported without a connected
                    web store.
                  </p>
                </div>
              </section>
            </div>

            <aside aria-labelledby="source-heading" className="detail-block">
              <h2 id="source-heading">Source record</h2>
              <dl className="metadata-list">
                <dt>Dataset ID</dt>
                <dd className="mono">{data.dataset.id}</dd>
                <dt>Publisher</dt>
                <dd>{data.dataset.publisher}</dd>
                <dt>CSV</dt>
                <dd>
                  <a href={data.dataset.sourceUrl} rel="noreferrer" target="_blank">
                    Official DOSM file
                  </a>
                </dd>
                <dt>Catalogue</dt>
                <dd>
                  <a href={data.dataset.catalogueUrl} rel="noreferrer" target="_blank">
                    DOSM data catalogue
                  </a>
                </dd>
                <dt>Last successful check</dt>
                <dd>Not available in web mode</dd>
              </dl>
              <p className="subtle">
                Attribution: Department of Statistics Malaysia (DOSM). Source values may be
                revised by the publisher.
              </p>
            </aside>
          </div>
        </>
      )}
    </ResourceState>
  );
}
