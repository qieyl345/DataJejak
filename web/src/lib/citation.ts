import { createHash } from "node:crypto";
import { demoDataset, type DemoRow, type DemoSnapshot } from "./demo";

export interface DemoCitation {
  datasetId: string;
  datasetName: string;
  source: string;
  snapshotId: string;
  snapshotDate: string;
  contentHash: string;
  stableUrl: string;
  citationText: string;
}

export function hashDemoSnapshot(snapshot: DemoSnapshot): string {
  const columns = [...snapshot.columns].sort();
  const rows = snapshot.rows
    .map((row) => {
      const values: Record<string, string | number | null> = {};
      for (const column of columns) {
        values[column] = row[column as keyof DemoRow] ?? null;
      }
      return values;
    })
    .sort(
      (left, right) =>
        String(left.period).localeCompare(String(right.period)) ||
        String(left.series).localeCompare(String(right.series)),
    );
  const canonical = JSON.stringify({ columns, rows });
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

export function getDemoCitation(snapshot: DemoSnapshot): DemoCitation {
  const contentHash = hashDemoSnapshot(snapshot);
  const source = `${demoDataset.source} (fictional; no external source)`;
  const query = new URLSearchParams({
    dataset: demoDataset.id,
    source: demoDataset.source,
    snapshot: snapshot.id,
    snapshot_date: snapshot.capturedAt,
    hash: contentHash,
  });
  const stableUrl = `/demo/citation?${query.toString()}`;
  const citationText = `${demoDataset.name} (${demoDataset.id}). ${source}. Snapshot captured ${snapshot.capturedAt}. SHA-256 content hash: ${contentHash}. Stable URL: ${stableUrl}`;
  return {
    datasetId: demoDataset.id,
    datasetName: demoDataset.name,
    source,
    snapshotId: snapshot.id,
    snapshotDate: snapshot.capturedAt,
    contentHash,
    stableUrl,
    citationText,
  };
}
