import "server-only";
import { Pool } from "pg";
import type { SnapshotQueryClient } from "@/lib/snapshot-api";

let readPool: Pool | null = null;

export function getReadPool(): Pool | null {
  const connectionString = process.env.DATAJEJAK_READ_DATABASE_URL;
  if (!connectionString) return null;
  if (!/^postgres(?:ql)?:\/\//i.test(connectionString)) {
    throw new Error("DATAJEJAK_READ_DATABASE_URL must be a PostgreSQL connection URL.");
  }
  if (!readPool) {
    readPool = new Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 10_000,
      query_timeout: 6_000,
      statement_timeout: 5_000,
      options: "-c default_transaction_read_only=on",
      application_name: "DataJejak read-only API",
    });
    readPool.on("error", (error: NodeJS.ErrnoException) => {
      console.error("DataJejak read pool error", error.code ?? error.name);
    });
  }
  return readPool;
}

export function getSnapshotQueryClient(): SnapshotQueryClient | null {
  const pool = getReadPool();
  if (!pool) return null;
  return {
    async query(text, values) {
      const result = await pool.query(text, values);
      return { rows: result.rows.map((row) => row) };
    },
  };
}
