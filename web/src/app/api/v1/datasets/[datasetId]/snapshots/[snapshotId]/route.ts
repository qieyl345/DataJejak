import {
  isSnapshotId,
  isSupportedDatasetId,
  MAX_SNAPSHOT_ROWS_LIMIT,
  parseBoundedLimit,
  readDatasetSnapshot,
} from "@/lib/snapshot-api";
import {
  snapshotApiError,
  snapshotApiInvalidRequest,
  snapshotApiNotFound,
  snapshotApiUnavailable,
} from "@/lib/snapshot-api-response";
import { getSnapshotQueryClient } from "@/lib/read-pool";

type RouteContext = {
  params: Promise<{ datasetId: string; snapshotId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const { datasetId, snapshotId } = await params;
  if (!isSupportedDatasetId(datasetId)) return snapshotApiNotFound();
  if (!isSnapshotId(snapshotId)) {
    return snapshotApiInvalidRequest("snapshotId must be a positive numeric identifier.");
  }

  const limit = parseBoundedLimit(
    new URL(request.url).searchParams.get("limit"),
    200,
    MAX_SNAPSHOT_ROWS_LIMIT,
  );
  if (limit === null) {
    return snapshotApiInvalidRequest(
      `limit must be an integer from 1 to ${MAX_SNAPSHOT_ROWS_LIMIT}.`,
    );
  }

  try {
    const client = getSnapshotQueryClient();
    if (!client) return snapshotApiUnavailable();
    const result = await readDatasetSnapshot(client, datasetId, snapshotId, limit);
    if (!result) return snapshotApiNotFound();
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return snapshotApiError(error, "snapshot detail query");
  }
}
