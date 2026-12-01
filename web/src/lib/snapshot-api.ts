import { officialDatasets } from "@/lib/official";

export const MAX_SNAPSHOT_LIST_LIMIT = 100;
export const MAX_SNAPSHOT_ROWS_LIMIT = 500;
export const MAX_SNAPSHOT_RESPONSE_BYTES = 1_048_576;
const SNAPSHOT_ID = /^[1-9]\d{0,18}$/;
const MAX_POSTGRES_BIGINT = "9223372036854775807";
const HASH_PATTERN = /^[a-f0-9]{64}$/;

export interface SnapshotQueryClient {
  query(
    text: string,
    values: unknown[],
  ): Promise<{ rows: Record<string, unknown>[] }>;
}

export interface SnapshotSummary {
  snapshotId: string;
  contentHash: string;
  rowCount: number;
  sourceUrl: string;
  collectedAt: string;
}

export interface SnapshotRecord extends SnapshotSummary {
  datasetId: string;
  columns: string[];
  rows: Record<string, unknown>[];
  hasMoreRows: boolean;
}

export class SnapshotResponseTooLargeError extends Error {
  constructor() {
    super("Snapshot response exceeds the configured byte limit.");
    this.name = "SnapshotResponseTooLargeError";
  }
}

const knownDatasets = new Set(officialDatasets.map((dataset) => dataset.id));

export function isSupportedDatasetId(value: string): boolean {
  return knownDatasets.has(value);
}

export function isSnapshotId(value: string): boolean {
  return (
    SNAPSHOT_ID.test(value) &&
    (value.length < MAX_POSTGRES_BIGINT.length || value <= MAX_POSTGRES_BIGINT)
  );
}

export function parseBoundedLimit(
  value: string | null,
  defaultValue: number,
  maximum: number,
): number | null {
  if (value === null) return defaultValue;
  if (!/^[1-9]\d{0,2}$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed <= maximum ? parsed : null;
}

function readString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError(`Invalid ${field} returned by snapshot database.`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readSnapshotSummary(row: Record<string, unknown>): SnapshotSummary {
  const snapshotId = readString(row.snapshot_id, "snapshot identifier");
  const contentHash = readString(row.content_hash, "content hash").trim();
  const sourceUrl = readString(row.source_url, "source URL");
  const collectedAt =
    row.collected_at instanceof Date
      ? row.collected_at.toISOString()
      : readString(row.collected_at, "collection timestamp");
  const rowCount =
    typeof row.row_count === "number" ? row.row_count : Number(row.row_count);
  if (!isSnapshotId(snapshotId) || !HASH_PATTERN.test(contentHash)) {
    throw new TypeError("Snapshot database returned invalid identity metadata.");
  }
  if (!Number.isSafeInteger(rowCount) || rowCount < 1) {
    throw new TypeError("Snapshot database returned an invalid row count.");
  }
  return { snapshotId, contentHash, rowCount, sourceUrl, collectedAt };
}

function ensureResponseWithinLimit(value: unknown): void {
  if (Buffer.byteLength(JSON.stringify(value), "utf8") > MAX_SNAPSHOT_RESPONSE_BYTES) {
    throw new SnapshotResponseTooLargeError();
  }
}

export async function listDatasetSnapshots(
  client: SnapshotQueryClient,
  datasetId: string,
  limit: number,
): Promise<{ datasetId: string; snapshots: SnapshotSummary[]; hasMore: boolean }> {
  if (!isSupportedDatasetId(datasetId)) {
    throw new RangeError("Unsupported dataset.");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_SNAPSHOT_LIST_LIMIT) {
    throw new RangeError("Snapshot list limit is out of bounds.");
  }
  const result = await client.query(
    `SELECT snapshot_id::text AS snapshot_id, content_hash, row_count,
            source_url, collected_at
       FROM datajejak_snapshots
      WHERE dataset_id = $1
      ORDER BY snapshot_id DESC
      LIMIT $2`,
    [datasetId, limit + 1],
  );
  const hasMore = result.rows.length > limit;
  const snapshots = result.rows.slice(0, limit).map(readSnapshotSummary);
  const response = { datasetId, snapshots, hasMore };
  ensureResponseWithinLimit(response);
  return response;
}

export async function readDatasetSnapshot(
  client: SnapshotQueryClient,
  datasetId: string,
  snapshotId: string,
  limit: number,
): Promise<SnapshotRecord | null> {
  if (!isSupportedDatasetId(datasetId)) {
    throw new RangeError("Unsupported dataset.");
  }
  if (!isSnapshotId(snapshotId)) {
    throw new RangeError("Invalid snapshot identifier.");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_SNAPSHOT_ROWS_LIMIT) {
    throw new RangeError("Snapshot row limit is out of bounds.");
  }
  const metadataResult = await client.query(
    `SELECT snapshot_id::text AS snapshot_id, dataset_id, content_hash,
            columns_json, row_count, source_url, collected_at
       FROM datajejak_snapshots
      WHERE dataset_id = $1 AND snapshot_id = $2
      LIMIT 1`,
    [datasetId, snapshotId],
  );
  const metadata = metadataResult.rows[0];
  if (!metadata) return null;
  const summary = readSnapshotSummary(metadata);
  const columnValue = metadata.columns_json;
  const columns = Array.isArray(columnValue)
    ? columnValue
    : typeof columnValue === "string"
      ? JSON.parse(columnValue)
      : null;
  if (
    !Array.isArray(columns) ||
    !columns.every((column): column is string => typeof column === "string")
  ) {
    throw new TypeError("Snapshot database returned invalid column metadata.");
  }
  const rowResult = await client.query(
    `SELECT r.row_data
       FROM datajejak_snapshot_rows AS r
       JOIN datajejak_snapshots AS s ON s.snapshot_id = r.snapshot_id
      WHERE s.dataset_id = $1 AND s.snapshot_id = $2
      ORDER BY r.observation_date, r.series
      LIMIT $3`,
    [datasetId, snapshotId, limit + 1],
  );
  const hasMoreRows = rowResult.rows.length > limit;
  const rows = rowResult.rows.slice(0, limit).map((row) => {
    const data = row.row_data;
    if (!isRecord(data)) {
      throw new TypeError("Snapshot database returned an invalid observation row.");
    }
    return data;
  });
  const response: SnapshotRecord = {
    ...summary,
    datasetId,
    columns,
    rows,
    hasMoreRows,
  };
  ensureResponseWithinLimit(response);
  return response;
}
