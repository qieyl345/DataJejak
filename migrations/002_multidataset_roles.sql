BEGIN;

ALTER TABLE datajejak_snapshot_rows
    ADD COLUMN IF NOT EXISTS row_data JSONB NOT NULL DEFAULT '{}'::jsonb;

UPDATE datajejak_snapshot_rows
SET row_data = jsonb_build_object(
        'date', observation_date,
        'series', NULLIF(series, ''),
        'exports', exports::text,
        'exports_domestic', exports_domestic::text,
        're_exports', re_exports::text,
        'imports', imports::text,
        'imports_retained', imports_retained::text,
        'total', total::text,
        'balance', balance::text
    )
WHERE row_data = '{}'::jsonb;

ALTER TABLE datajejak_snapshots
    DROP CONSTRAINT IF EXISTS datajejak_snapshots_content_hash_key;
ALTER TABLE datajejak_snapshots
    DROP CONSTRAINT IF EXISTS datajejak_snapshots_dataset_hash_unique;

ALTER TABLE datajejak_snapshots
    ADD CONSTRAINT datajejak_snapshots_dataset_hash_unique
    UNIQUE (dataset_id, content_hash);

CREATE INDEX IF NOT EXISTS datajejak_runs_by_dataset_latest
    ON datajejak_collection_runs(dataset_id, run_id DESC);
CREATE INDEX IF NOT EXISTS datajejak_rows_by_snapshot_date
    ON datajejak_snapshot_rows(snapshot_id, observation_date, series);

DO $$
BEGIN
    CREATE ROLE datajejak_reader NOLOGIN;
EXCEPTION WHEN duplicate_object THEN
    NULL;
END
$$;

DO $$
BEGIN
    CREATE ROLE datajejak_collector NOLOGIN;
EXCEPTION WHEN duplicate_object THEN
    NULL;
END
$$;

ALTER ROLE datajejak_reader NOLOGIN;
ALTER ROLE datajejak_collector NOLOGIN;

REVOKE ALL ON datajejak_snapshots,
    datajejak_snapshot_rows,
    datajejak_collection_runs
    FROM PUBLIC;

GRANT SELECT ON datajejak_snapshots,
    datajejak_snapshot_rows,
    datajejak_collection_runs
    TO datajejak_reader;

GRANT SELECT, INSERT ON datajejak_snapshots,
    datajejak_snapshot_rows,
    datajejak_collection_runs
    TO datajejak_collector;

GRANT USAGE, SELECT ON SEQUENCE
    datajejak_snapshots_snapshot_id_seq,
    datajejak_collection_runs_run_id_seq
    TO datajejak_collector;

COMMIT;
