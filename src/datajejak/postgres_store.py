from __future__ import annotations

import json
from datetime import date, datetime, timezone
from typing import Any

from .collector import CollectionError, Dataset


class PostgresStore:
    def __init__(self, database_url: str):
        if not database_url.strip():
            raise ValueError("A PostgreSQL writer connection string is required")
        self._database_url = database_url

    def _connect(self):
        try:
            import psycopg
        except ImportError as exc:
            raise CollectionError(
                "PostgreSQL support is optional; install it with "
                "python -m pip install -e '.[postgres]'"
            ) from exc
        return psycopg

    @staticmethod
    def _latest_rows(cursor: Any, dataset_id: str) -> dict[tuple[str, str], dict[str, str | None]]:
        cursor.execute(
            """SELECT snapshot_id FROM datajejak_collection_runs
               WHERE dataset_id = %s ORDER BY run_id DESC LIMIT 1""",
            (dataset_id,),
        )
        latest = cursor.fetchone()
        if latest is None:
            return {}
        cursor.execute(
            """SELECT observation_date::text, series, row_data
               FROM datajejak_snapshot_rows WHERE snapshot_id = %s""",
            (latest[0],),
        )
        return {
            (str(row_date), str(series)): row_data
            for row_date, series, row_data in cursor.fetchall()
        }

    def record_success(self, dataset: Dataset, source_url: str) -> tuple[str, int]:
        psycopg = self._connect()
        dataset_id = dataset.dataset_id
        collected_at = datetime.now(timezone.utc)
        current = {
            (str(row["date"]), str(row.get("series") or "")): row
            for row in dataset.rows
        }
        try:
            with psycopg.connect(self._database_url, connect_timeout=10) as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))",
                        (dataset_id,),
                    )
                    previous = self._latest_rows(cursor, dataset_id)
                    missing = set(previous) - set(current)
                    if missing:
                        example = sorted(missing)[0]
                        raise CollectionError(
                            f"Refusing snapshot that removes {len(missing)} prior keys; "
                            f"first missing key: {example}"
                        )

                    cursor.execute(
                        """INSERT INTO datajejak_snapshots
                           (dataset_id, content_hash, columns_json, row_count, source_url, collected_at)
                           VALUES (%s, %s, %s::jsonb, %s, %s, %s)
                           ON CONFLICT (dataset_id, content_hash) DO NOTHING
                           RETURNING snapshot_id""",
                        (
                            dataset_id,
                            dataset.content_hash,
                            json.dumps(dataset.columns),
                            len(dataset.rows),
                            source_url,
                            collected_at,
                        ),
                    )
                    inserted = cursor.fetchone()
                    if inserted is None:
                        cursor.execute(
                            """SELECT snapshot_id FROM datajejak_snapshots
                               WHERE dataset_id = %s AND content_hash = %s""",
                            (dataset_id, dataset.content_hash),
                        )
                        existing = cursor.fetchone()
                        if existing is None:
                            raise CollectionError(
                                "PostgreSQL did not return the existing snapshot after a conflict"
                            )
                        snapshot_id = int(existing[0])
                        outcome = "unchanged"
                    else:
                        snapshot_id = int(inserted[0])
                        cursor.executemany(
                            """INSERT INTO datajejak_snapshot_rows
                               (snapshot_id, series, observation_date, row_data)
                               VALUES (%s, %s, %s, %s::jsonb)""",
                            [
                                (
                                    snapshot_id,
                                    str(row.get("series") or ""),
                                    date.fromisoformat(str(row["date"])),
                                    json.dumps(row, sort_keys=True, separators=(",", ":")),
                                )
                                for row in dataset.rows
                            ],
                        )
                        outcome = "created"

                    cursor.execute(
                        """INSERT INTO datajejak_collection_runs
                           (dataset_id, snapshot_id, content_hash, row_count, source_url, outcome, collected_at)
                           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                        (
                            dataset_id,
                            snapshot_id,
                            dataset.content_hash,
                            len(dataset.rows),
                            source_url,
                            outcome,
                            collected_at,
                        ),
                    )
                    return outcome, snapshot_id
        except psycopg.Error as exc:
            sqlstate = exc.sqlstate or "unknown"
            raise CollectionError(
                f"PostgreSQL collection failed (SQLSTATE {sqlstate})"
            ) from exc

    def counts(self) -> tuple[int, int, int]:
        psycopg = self._connect()
        try:
            with psycopg.connect(self._database_url, connect_timeout=10) as connection:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT COUNT(*) FROM datajejak_snapshots")
                    snapshots = int(cursor.fetchone()[0])
                    cursor.execute("SELECT COUNT(*) FROM datajejak_snapshot_rows")
                    rows = int(cursor.fetchone()[0])
                    cursor.execute("SELECT COUNT(*) FROM datajejak_collection_runs")
                    runs = int(cursor.fetchone()[0])
            return snapshots, rows, runs
        except psycopg.Error as exc:
            sqlstate = exc.sqlstate or "unknown"
            raise CollectionError(
                f"PostgreSQL status query failed (SQLSTATE {sqlstate})"
            ) from exc

    def latest_snapshot(self, dataset_id: str = "trade_headline") -> dict[str, object] | None:
        psycopg = self._connect()
        try:
            with psycopg.connect(self._database_url, connect_timeout=10) as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """SELECT content_hash, row_count, source_url, collected_at
                           FROM datajejak_snapshots WHERE dataset_id = %s
                           ORDER BY snapshot_id DESC LIMIT 1""",
                        (dataset_id,),
                    )
                    record = cursor.fetchone()
            if record is None:
                return None
            return {
                "content_hash": record[0].strip(),
                "row_count": int(record[1]),
                "source_url": record[2],
                "collected_at": record[3].isoformat(),
            }
        except psycopg.Error as exc:
            sqlstate = exc.sqlstate or "unknown"
            raise CollectionError(
                f"PostgreSQL status query failed (SQLSTATE {sqlstate})"
            ) from exc

    def last_run(self, dataset_id: str = "trade_headline") -> dict[str, object] | None:
        psycopg = self._connect()
        try:
            with psycopg.connect(self._database_url, connect_timeout=10) as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """SELECT content_hash, row_count, outcome, collected_at
                           FROM datajejak_collection_runs WHERE dataset_id = %s
                           ORDER BY run_id DESC LIMIT 1""",
                        (dataset_id,),
                    )
                    record = cursor.fetchone()
            if record is None:
                return None
            return {
                "content_hash": record[0].strip(),
                "row_count": int(record[1]),
                "outcome": record[2],
                "collected_at": record[3].isoformat(),
            }
        except psycopg.Error as exc:
            sqlstate = exc.sqlstate or "unknown"
            raise CollectionError(
                f"PostgreSQL status query failed (SQLSTATE {sqlstate})"
            ) from exc
