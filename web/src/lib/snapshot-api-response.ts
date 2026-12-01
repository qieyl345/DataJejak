import { SnapshotResponseTooLargeError } from "@/lib/snapshot-api";

const noStoreHeaders = { "Cache-Control": "no-store" };

export function snapshotApiError(error: unknown, operation: string): Response {
  if (error instanceof SnapshotResponseTooLargeError) {
    return Response.json(
      { status: "error", error: "Snapshot response exceeds the allowed size." },
      { status: 413, headers: noStoreHeaders },
    );
  }
  console.error(
    `DataJejak ${operation} failed`,
    error instanceof Error ? error.name : "UnknownError",
  );
  return Response.json(
    { status: "unavailable", error: "Snapshot service is temporarily unavailable." },
    { status: 503, headers: noStoreHeaders },
  );
}

export function snapshotApiUnavailable(): Response {
  return Response.json(
    {
      status: "unconfigured",
      error: "Official snapshot data is not configured for this service.",
    },
    { status: 503, headers: noStoreHeaders },
  );
}

export function snapshotApiInvalidRequest(message: string): Response {
  return Response.json(
    { status: "error", error: message },
    { status: 400, headers: noStoreHeaders },
  );
}

export function snapshotApiNotFound(): Response {
  return Response.json(
    { status: "error", error: "Dataset or snapshot was not found." },
    { status: 404, headers: noStoreHeaders },
  );
}
