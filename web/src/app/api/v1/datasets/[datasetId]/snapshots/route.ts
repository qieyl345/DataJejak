import {
  isSupportedDatasetId,
  listDatasetSnapshots,
  MAX_SNAPSHOT_LIST_LIMIT,
  parseBoundedLimit,
} from "@/lib/snapshot-api";
import {
  snapshotApiError,
  snapshotApiInvalidRequest,
  snapshotApiNotFound,
  snapshotApiUnavailable,
} from "@/lib/snapshot-api-response";
import { getSnapshotQueryClient } from "@/lib/read-pool";

type RouteContext = {
  params: Promise<{ datasetId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const { datasetId } = await params;
  if (!isSupportedDatasetId(datasetId)) return snapshotApiNotFound();

  const limit = parseBoundedLimit(
    new URL(request.url).searchParams.get("limit"),
    50,
    MAX_SNAPSHOT_LIST_LIMIT,
  );
  if (limit === null) {
    return snapshotApiInvalidRequest(
      `limit must be an integer from 1 to ${MAX_SNAPSHOT_LIST_LIMIT}.`,
    );
  }

  try {
    const client = getSnapshotQueryClient();
    if (!client) return snapshotApiUnavailable();
    const result = await listDatasetSnapshots(client, datasetId, limit);
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return snapshotApiError(error, "snapshot list query");
  }
}
