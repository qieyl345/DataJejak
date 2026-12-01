import { expect, test } from "@playwright/test";
import {
  isSnapshotId,
  isSupportedDatasetId,
  listDatasetSnapshots,
  MAX_SNAPSHOT_RESPONSE_BYTES,
  parseBoundedLimit,
  readDatasetSnapshot,
  SnapshotResponseTooLargeError,
  type SnapshotQueryClient,
} from "../../src/lib/snapshot-api";

test("official API query inputs are allow-listed and bounded", async () => {
  expect(isSupportedDatasetId("ipi")).toBe(true);
  expect(isSupportedDatasetId("ipi'; DROP TABLE datajejak_snapshots; --")).toBe(false);
  expect(isSnapshotId("42")).toBe(true);
  expect(isSnapshotId("9223372036854775807")).toBe(true);
  expect(isSnapshotId("9223372036854775808")).toBe(false);
  expect(parseBoundedLimit(null, 50, 100)).toBe(50);
  expect(parseBoundedLimit("100", 50, 100)).toBe(100);
  expect(parseBoundedLimit("101", 50, 100)).toBeNull();
  expect(parseBoundedLimit("1; DROP TABLE", 50, 100)).toBeNull();
});

test("snapshot listing parameterizes dataset filters and caps returned rows", async () => {
  const calls: Array<{ text: string; values: unknown[] }> = [];
  const client: SnapshotQueryClient = {
    async query(text, values) {
      calls.push({ text, values });
      return {
        rows: [1, 2].map((id) => ({
          snapshot_id: String(id),
          content_hash: "a".repeat(64),
          row_count: "1",
          source_url: "https://storage.dosm.gov.my/ipi/ipi.csv",
          collected_at: "2026-12-01T00:00:00.000Z",
        })),
      };
    },
  };

  const result = await listDatasetSnapshots(client, "ipi", 1);
  expect(calls).toHaveLength(1);
  expect(calls[0]?.text).toContain("WHERE dataset_id = $1");
  expect(calls[0]?.text).toContain("LIMIT $2");
  expect(calls[0]?.text).not.toContain("ipi");
  expect(calls[0]?.values).toEqual(["ipi", 2]);
  expect(result.snapshots).toHaveLength(1);
  expect(result.hasMore).toBe(true);
});

test("snapshot detail preserves decimal strings and parameterizes identifiers", async () => {
  const calls: Array<{ text: string; values: unknown[] }> = [];
  const client: SnapshotQueryClient = {
    async query(text, values) {
      calls.push({ text, values });
      if (calls.length === 1) {
        return {
          rows: [
            {
              snapshot_id: "42",
              dataset_id: "ipi",
              content_hash: "b".repeat(64),
              columns_json: ["date", "series", "value"],
              row_count: 1,
              source_url: "https://api.data.gov.my/opendosm?id=ipi",
              collected_at: new Date("2026-12-01T00:00:00.000Z"),
            },
          ],
        };
      }
      return {
        rows: [{ row_data: { date: "2026-09-01", value: "1.2300" } }],
      };
    },
  };

  const result = await readDatasetSnapshot(client, "ipi", "42", 1);
  expect(result?.rows[0]?.value).toBe("1.2300");
  expect(calls[0]?.values).toEqual(["ipi", "42"]);
  expect(calls[1]?.values).toEqual(["ipi", "42", 2]);
  expect(calls.every(({ text }) => !text.includes("ipi"))).toBe(true);
});

test("snapshot payloads exceeding the response budget are rejected", async () => {
  const client: SnapshotQueryClient = {
    async query(text) {
      if (text.includes("SELECT r.row_data")) {
        return {
          rows: [
            { row_data: { value: "x".repeat(MAX_SNAPSHOT_RESPONSE_BYTES + 1) } },
          ],
        };
      }
      if (text.includes("datajejak_snapshots")) {
        return {
          rows: [
            {
              snapshot_id: "42",
              dataset_id: "ipi",
              content_hash: "c".repeat(64),
              columns_json: ["value"],
              row_count: 1,
              source_url: "https://api.data.gov.my/opendosm?id=ipi",
              collected_at: "2026-12-01T00:00:00.000Z",
            },
          ],
        };
      }
      return { rows: [] };
    },
  };

  await expect(readDatasetSnapshot(client, "ipi", "42", 1)).rejects.toBeInstanceOf(
    SnapshotResponseTooLargeError,
  );
});

test("official snapshot routes validate requests and clearly report unconfigured data", async ({
  request,
}) => {
  const unknownDataset = await request.get("/api/v1/datasets/not-real/snapshots");
  expect(unknownDataset.status()).toBe(404);

  const badLimit = await request.get("/api/v1/datasets/ipi/snapshots?limit=0");
  expect(badLimit.status()).toBe(400);

  const badSnapshotId = await request.get(
    "/api/v1/datasets/ipi/snapshots/not-a-number",
  );
  expect(badSnapshotId.status()).toBe(400);

  const noDatabase = await request.get("/api/v1/datasets/ipi/snapshots");
  expect(noDatabase.status()).toBe(503);
  expect(await noDatabase.json()).toMatchObject({ status: "unconfigured" });
  expect(noDatabase.headers()["cache-control"]).toBe("no-store");
});
