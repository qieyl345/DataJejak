import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "@/components/SiteFrame";
import { getDemoCitation } from "@/lib/citation";
import { demoDataset, demoSnapshots, getDemoSnapshot } from "@/lib/demo";

export const metadata: Metadata = { title: "Synthetic citation" };
export const instant = false;

interface DemoCitationPageProps {
  searchParams: Promise<{
    [key: string]: string | string[] | undefined;
  }>;
}

export default async function DemoCitationPage({
  searchParams,
}: DemoCitationPageProps) {
  const params = await searchParams;
  const requestedSnapshot = params.snapshot;
  const snapshotId =
    typeof requestedSnapshot === "string"
      ? requestedSnapshot
      : demoSnapshots[demoSnapshots.length - 1].id;
  const snapshot = getDemoSnapshot(snapshotId);
  if (!snapshot) notFound();

  const citation = getDemoCitation(snapshot);
  const requestedDataset = params.dataset;
  const requestedSource = params.source;
  const requestedSnapshotDate = params.snapshot_date;
  const requestedHash = params.hash;
  const isMatchingCitation =
    (requestedDataset === undefined ||
      requestedDataset === citation.datasetId) &&
    (requestedSource === undefined ||
      requestedSource === "Synthetic fixture") &&
    (requestedSnapshotDate === undefined ||
      requestedSnapshotDate === citation.snapshotDate) &&
    (requestedHash === undefined || requestedHash === citation.contentHash);

  return (
    <SiteFrame demo>
      <header className="page-intro">
        <div>
          <h1>Citation</h1>
          <p className="lede">
            A stable reference to one immutable synthetic snapshot.
          </p>
        </div>
        <p className="page-code">
          Dataset
          <strong className="mono">{demoDataset.id}</strong>
        </p>
      </header>

      {!isMatchingCitation ? (
        <section className="notice notice-warning" role="alert">
          <div>
            <h2>This citation does not match the saved fixture</h2>
            <p>
              The dataset or content hash in this URL differs from the selected snapshot. Use the
              current canonical citation below.
            </p>
          </div>
          <span className="status-stamp">HASH MISMATCH</span>
        </section>
      ) : null}

      <section aria-labelledby="citation-snapshot-list" className="index-section">
        <div className="section-heading">
          <h2 id="citation-snapshot-list">Choose a saved synthetic snapshot</h2>
          <p>Each citation resolves to one captured fixture version</p>
        </div>
        <ul className="citation-snapshot-list">
          {demoSnapshots.map((savedSnapshot) => {
            const savedCitation = getDemoCitation(savedSnapshot);
            return (
              <li key={savedSnapshot.id}>
                <a
                  aria-current={savedSnapshot.id === snapshot.id ? "page" : undefined}
                  className="text-link"
                  href={savedCitation.stableUrl}
                >
                  {savedSnapshot.label}
                </a>
                <time dateTime={savedSnapshot.capturedAt}>{savedSnapshot.capturedAt}</time>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="citation-record-heading" className="detail-block">
        <h2 id="citation-record-heading">Snapshot reference</h2>
        <dl className="metadata-list">
          <dt>Dataset</dt>
          <dd>{citation.datasetName}</dd>
          <dt>Source</dt>
          <dd>{citation.source}</dd>
          <dt>Snapshot date</dt>
          <dd>
            <time dateTime={citation.snapshotDate}>{citation.snapshotDate}</time>
          </dd>
          <dt>Content hash</dt>
          <dd className="mono hash-value">SHA-256 · {citation.contentHash}</dd>
          <dt>Stable URL</dt>
          <dd>
            <a className="text-link mono citation-url" href={citation.stableUrl}>
              {citation.stableUrl}
            </a>
          </dd>
        </dl>
      </section>

      <section aria-labelledby="citation-text-heading" className="index-section">
        <div className="section-heading">
          <h2 id="citation-text-heading">Citation text</h2>
          <p>Includes dataset, source, capture date, and content hash</p>
        </div>
        <p className="citation-text">{citation.citationText}</p>
        <p className="body-copy factual-note">
          Snapshot date means the date this fixture was captured, not a publication date. All
          records are synthetic; this citation is not an official observation.
        </p>
      </section>
    </SiteFrame>
  );
}
