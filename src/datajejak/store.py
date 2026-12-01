from __future__ import annotations

import json
import os
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from .collector import CollectionError, DATASET_ID, Dataset


@contextmanager
def advisory_file_lock(path: Path, timeout: float = 30) -> Iterator[None]:
    path.parent.mkdir(parents=True, exist_ok=True)
    handle = path.open("a+b")
    try:
        if os.name == "nt":
            import msvcrt

            handle.seek(0, os.SEEK_END)
            if handle.tell() == 0:
                handle.write(b"\0")
                handle.flush()
            deadline = time.monotonic() + timeout
            while True:
                handle.seek(0)
                try:
                    msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
                    break
                except OSError:
                    if time.monotonic() >= deadline:
                        raise TimeoutError(f"Timed out acquiring collection lock: {path}")
                    time.sleep(0.05)
            try:
                yield
            finally:
                handle.seek(0)
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl

            deadline = time.monotonic() + timeout
            while True:
                try:
                    fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                    break
                except BlockingIOError:
                    if time.monotonic() >= deadline:
                        raise TimeoutError(f"Timed out acquiring collection lock: {path}")
                    time.sleep(0.05)
            try:
                yield
            finally:
                fcntl.flock(handle.fileno(), fcntl.LOCK_UN)
    finally:
        handle.close()


class SQLiteStore:
    def __init__(self, path: Path):
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.lock_path = path.with_suffix(path.suffix + ".lock")
        self._initialise()

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.path, timeout=30, isolation_level=None)
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA busy_timeout = 30000")
        return connection

    @contextmanager
    def _managed_connection(self) -> Iterator[sqlite3.Connection]:
        connection = self._connect()
        try:
            yield connection
        finally:
            connection.close()

    def _initialise(self) -> None:
        with self._managed_connection() as connection:
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS snapshots (
                    snapshot_id INTEGER PRIMARY KEY,
                    dataset_id TEXT NOT NULL,
                    content_hash TEXT NOT NULL,
                    columns_json TEXT NOT NULL,
                    row_count INTEGER NOT NULL CHECK (row_count > 0),
                    source_url TEXT NOT NULL,
                    collected_at TEXT NOT NULL,
                    UNIQUE (dataset_id, content_hash)
                );
                CREATE TABLE IF NOT EXISTS snapshot_rows (
                    snapshot_id INTEGER NOT NULL REFERENCES snapshots(snapshot_id),
                    series TEXT NOT NULL,
                    date TEXT NOT NULL,
                    row_json TEXT NOT NULL,
                    PRIMARY KEY (snapshot_id, date, series)
                );
                CREATE TABLE IF NOT EXISTS collection_runs (
                    run_id INTEGER PRIMARY KEY,
                    dataset_id TEXT NOT NULL,
                    snapshot_id INTEGER NOT NULL REFERENCES snapshots(snapshot_id),
                    content_hash TEXT NOT NULL,
                    row_count INTEGER NOT NULL CHECK (row_count > 0),
                    source_url TEXT NOT NULL,
                    outcome TEXT NOT NULL CHECK (outcome IN ('created', 'unchanged')),
                    collected_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS collection_runs_by_snapshot
                    ON collection_runs(snapshot_id);
                """
            )
            schema = connection.execute(
                "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'snapshots'"
            ).fetchone()[0]
            if "CONTENT_HASH TEXT NOT NULL UNIQUE" in schema.upper():
                connection.execute("PRAGMA foreign_keys = OFF")
                try:
                    connection.execute("BEGIN IMMEDIATE")
                    connection.execute(
                        """CREATE TABLE snapshots_new (
                               snapshot_id INTEGER PRIMARY KEY,
                               dataset_id TEXT NOT NULL,
                               content_hash TEXT NOT NULL,
                               columns_json TEXT NOT NULL,
                               row_count INTEGER NOT NULL CHECK (row_count > 0),
                               source_url TEXT NOT NULL,
                               collected_at TEXT NOT NULL,
                               UNIQUE (dataset_id, content_hash)
                           )"""
                    )
                    connection.execute(
                        """INSERT INTO snapshots_new
                           (snapshot_id, dataset_id, content_hash, columns_json,
                            row_count, source_url, collected_at)
                           SELECT snapshot_id, dataset_id, content_hash, columns_json,
                                  row_count, source_url, collected_at
                           FROM snapshots"""
                    )
                    connection.execute("DROP TABLE snapshots")
                    connection.execute(
                        "ALTER TABLE snapshots_new RENAME TO snapshots"
                    )
                    connection.commit()
                except BaseException:
                    connection.rollback()
                    raise
                finally:
                    connection.execute("PRAGMA foreign_keys = ON")

    def latest_rows(
        self,
        connection: sqlite3.Connection,
        dataset_id: str = DATASET_ID,
    ) -> dict[tuple[str, str], dict[str, str | None]]:
        latest = connection.execute(
            """SELECT snapshot_id FROM collection_runs
               WHERE dataset_id = ? ORDER BY run_id DESC LIMIT 1""",
            (dataset_id,),
        ).fetchone()
        if latest is None:
            return {}
        records = connection.execute(
            "SELECT date, series, row_json FROM snapshot_rows WHERE snapshot_id = ?",
            (latest[0],),
        ).fetchall()
        return {(row_date, series): json.loads(payload) for row_date, series, payload in records}

    def record_success(self, dataset: Dataset, source_url: str) -> tuple[str, int]:
        dataset_id = dataset.dataset_id
        collected_at = datetime.now(timezone.utc).isoformat()
        with advisory_file_lock(self.lock_path):
            connection = self._connect()
            try:
                connection.execute("BEGIN IMMEDIATE")
                previous = self.latest_rows(connection, dataset_id)
                current = {
                    (str(row["date"]), str(row.get("series") or "")): row
                    for row in dataset.rows
                }
                missing = set(previous) - set(current)
                if missing:
                    example = sorted(missing)[0]
                    raise CollectionError(
                        f"Refusing snapshot that removes {len(missing)} prior keys; first missing key: {example}"
                    )

                existing = connection.execute(
                    "SELECT snapshot_id FROM snapshots WHERE dataset_id = ? AND content_hash = ?",
                    (dataset_id, dataset.content_hash),
                ).fetchone()
                if existing:
                    snapshot_id = int(existing[0])
                    outcome = "unchanged"
                else:
                    cursor = connection.execute(
                        """INSERT INTO snapshots
                           (dataset_id, content_hash, columns_json, row_count, source_url, collected_at)
                           VALUES (?, ?, ?, ?, ?, ?)""",
                        (
                            dataset_id,
                            dataset.content_hash,
                            json.dumps(dataset.columns),
                            len(dataset.rows),
                            source_url,
                            collected_at,
                        ),
                    )
                    snapshot_id = int(cursor.lastrowid)
                    connection.executemany(
                        "INSERT INTO snapshot_rows (snapshot_id, series, date, row_json) VALUES (?, ?, ?, ?)",
                        [
                            (
                                snapshot_id,
                                str(row.get("series") or ""),
                                str(row["date"]),
                                json.dumps(row, sort_keys=True, separators=(",", ":")),
                            )
                            for row in dataset.rows
                        ],
                    )
                    outcome = "created"

                connection.execute(
                    """INSERT INTO collection_runs
                       (dataset_id, snapshot_id, content_hash, row_count, source_url, outcome, collected_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (dataset_id, snapshot_id, dataset.content_hash, len(dataset.rows), source_url, outcome, collected_at),
                )
                connection.commit()
                return outcome, snapshot_id
            except BaseException:
                connection.rollback()
                raise
            finally:
                connection.close()

    def counts(self) -> tuple[int, int, int]:
        with self._managed_connection() as connection:
            snapshots = connection.execute("SELECT COUNT(*) FROM snapshots").fetchone()[0]
            rows = connection.execute("SELECT COUNT(*) FROM snapshot_rows").fetchone()[0]
            runs = connection.execute("SELECT COUNT(*) FROM collection_runs").fetchone()[0]
        return int(snapshots), int(rows), int(runs)

    def latest_snapshot(self, dataset_id: str = DATASET_ID) -> dict[str, object] | None:
        with self._managed_connection() as connection:
            record = connection.execute(
                """SELECT content_hash, row_count, source_url, collected_at
                   FROM snapshots WHERE dataset_id = ? ORDER BY snapshot_id DESC LIMIT 1""",
                (dataset_id,),
            ).fetchone()
        if record is None:
            return None
        return {
            "content_hash": record[0],
            "row_count": int(record[1]),
            "source_url": record[2],
            "collected_at": record[3],
        }
    def last_run(self, dataset_id: str = DATASET_ID) -> dict[str, object] | None:
        with self._managed_connection() as connection:
            record = connection.execute(
                """SELECT content_hash, row_count, outcome, collected_at
                   FROM collection_runs WHERE dataset_id = ? ORDER BY run_id DESC LIMIT 1""",
                (dataset_id,),
            ).fetchone()
        if record is None:
            return None
        return {
            "content_hash": record[0],
            "row_count": int(record[1]),
            "outcome": record[2],
            "collected_at": record[3],
        }
