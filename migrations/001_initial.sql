BEGIN;

CREATE TABLE IF NOT EXISTS datajejak_snapshots (
    snapshot_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    dataset_id TEXT NOT NULL,
    content_hash CHAR(64) NOT NULL UNIQUE,
    columns_json JSONB NOT NULL,
    row_count INTEGER NOT NULL CHECK (row_count > 0),
    source_url TEXT NOT NULL,
    collected_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS datajejak_snapshot_rows (
    snapshot_id BIGINT NOT NULL REFERENCES datajejak_snapshots(snapshot_id),
    series TEXT NOT NULL,
    observation_date DATE NOT NULL,
    exports NUMERIC,
    exports_domestic NUMERIC,
    re_exports NUMERIC,
    imports NUMERIC,
    imports_retained NUMERIC,
    total NUMERIC,
    balance NUMERIC,
    PRIMARY KEY (snapshot_id, observation_date, series)
);

CREATE TABLE IF NOT EXISTS datajejak_collection_runs (
    run_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    dataset_id TEXT NOT NULL,
    snapshot_id BIGINT NOT NULL REFERENCES datajejak_snapshots(snapshot_id),
    content_hash CHAR(64) NOT NULL,
    row_count INTEGER NOT NULL CHECK (row_count > 0),
    source_url TEXT NOT NULL,
    outcome TEXT NOT NULL CHECK (outcome IN ('created', 'unchanged')),
    collected_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS datajejak_runs_by_snapshot
    ON datajejak_collection_runs(snapshot_id);

COMMIT;
