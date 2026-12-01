"use client";

import Link from "next/link";
import { ResourceState } from "@/components/ResourceState";
import { useApiData } from "@/hooks/useApiData";
import type { OfficialCitationResponse } from "@/lib/official";

export function OfficialCitation() {
  const { state, retry } = useApiData<OfficialCitationResponse>("/api/citation");

  return (
    <ResourceState retry={retry} state={state}>
      {(data) => (
        <>
          <header className="page-intro">
            <div>
              <h1>Citation</h1>
              <p className="lede">
                Cite a saved snapshot by dataset, source, capture date, and content hash.
              </p>
            </div>
            <p className="page-code">
              Official snapshot
              <strong>UNCONFIGURED</strong>
            </p>
          </header>

          <section aria-labelledby="official-citation-state" className="notice notice-warning">
            <div>
              <h2 id="official-citation-state">No official snapshot is available to cite</h2>
              <p>{data.message}</p>
            </div>
            <span className="status-stamp">UNCONFIGURED</span>
          </section>

          <section aria-labelledby="official-citation-source" className="detail-block index-section">
            <h2 id="official-citation-source">Official source record</h2>
            <dl className="metadata-list">
              <dt>Dataset</dt>
              <dd>{data.dataset.title} (<span className="mono">{data.dataset.id}</span>)</dd>
              <dt>Source</dt>
              <dd>
                <a className="source-link" href={data.sourceUrl} rel="noreferrer" target="_blank">
                  Department of Statistics Malaysia (DOSM)
                </a>
              </dd>
              <dt>Snapshot date</dt>
              <dd>Unavailable; no official web snapshot is connected</dd>
              <dt>Content hash</dt>
              <dd>Unavailable; no official snapshot content is connected</dd>
            </dl>
            <p className="body-copy">
              The snapshot capture date records when DataJejak observed the source; it is not the
              source&apos;s publication date. No date or hash is invented here.
            </p>
            <p>
              See a complete sample citation using{" "}
              <Link className="text-link" href="/demo/citation">
                clearly labelled synthetic data
              </Link>
              .
            </p>
          </section>
        </>
      )}
    </ResourceState>
  );
}
