"use client";

import Link from "next/link";
import { useApiData } from "@/hooks/useApiData";
import type { OfficialOverviewResponse } from "@/lib/official";
import { ResourceState } from "@/components/ResourceState";

export function OfficialOverview() {
  const { state, retry } = useApiData<OfficialOverviewResponse>("/api/overview");

  return (
    <ResourceState retry={retry} state={state}>
      {(data) => {
        const firstDataset = data.datasets[0];
        return (
          <>
            <section aria-labelledby="dataset-index-heading" className="index-section">
              <div className="section-heading">
                <h2 id="dataset-index-heading">Dataset index</h2>
                <p>Source records known to this build</p>
              </div>
              {firstDataset ? (
                <>
                  <div className="index-table-wrap" role="region" aria-label="Dataset index table" tabIndex={0}>
                    <table className="index-table">
                      <caption className="sr-only">
                        Official dataset, source attribution, last successful check, and current web snapshot status
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Record</th>
                          <th scope="col">Official source</th>
                          <th scope="col">Last successful check</th>
                          <th scope="col">Web snapshot status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.datasets.map((dataset) => (
                          <tr key={dataset.id}>
                            <td>
                              {dataset.id === "trade_headline" ? (
                                <Link
                                  className="dataset-link"
                                  href="/datasets/trade_headline"
                                >
                                  <span className="record-code">DOSM · {dataset.id}</span>
                                  <strong>{dataset.title}</strong>
                                </Link>
                              ) : (
                                <a
                                  className="dataset-link"
                                  href={dataset.catalogueUrl}
                                  rel="noreferrer"
                                  target="_blank"
                                >
                                  <span className="record-code">DOSM · {dataset.id}</span>
                                  <strong>{dataset.title}</strong>
                                </a>
                              )}
                            </td>
                            <td>
                              <a
                                className="source-link"
                                href={dataset.catalogueUrl}
                                rel="noreferrer"
                                target="_blank"
                              >
                                DOSM catalogue
                              </a>
                              <br />
                              <span className="subtle">
                                {dataset.license} · {dataset.updateCadence}
                              </span>
                            </td>
                            <td>
                              <span className="mono">Not available</span>
                              <br />
                              <span className="subtle">No web run history</span>
                            </td>
                            <td>
                              <span className="status-stamp">Unconfigured</span>
                              <br />
                              <span className="subtle">No live snapshot loaded</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="table-scroll-note">Scroll within the table to read every field.</p>
                </>
              ) : (
                <div className="empty-state">
                  <p className="empty-title">No official datasets are registered.</p>
                  <p className="subtle">A source record will appear here when one is configured.</p>
                </div>
              )}
            </section>

            <section aria-labelledby="availability-heading" className="notice notice-warning">
              <div>
                <h2 id="availability-heading">Snapshot service not connected</h2>
                <p>{data.message}</p>
              </div>
              <span className="status-stamp">UNCONFIGURED</span>
            </section>

            <section aria-labelledby="recent-changes-heading" className="index-section">
              <div className="section-heading">
                <h2 id="recent-changes-heading">Recent changes</h2>
                <p>From saved snapshots only</p>
              </div>
              <div className="empty-state">
                <p className="empty-title">Change history is unavailable.</p>
                <p className="subtle">
                  This build has no connected snapshot service, so it cannot report stale checks,
                  failed runs, or recent value changes.
                </p>
              </div>
            </section>
            <p className="body-copy">
              The official publisher remains DOSM. DataJejak reports observed differences; it
              does not infer why a source value changed.
            </p>
          </>
        );
      }}
    </ResourceState>
  );
}
