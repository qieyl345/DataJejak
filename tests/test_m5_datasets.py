from __future__ import annotations

import builtins
import io
import json
import sqlite3
import urllib.error
from dataclasses import replace
from email.message import Message
from pathlib import Path

import pytest

from datajejak.collector import (
    API_MIN_INTERVAL_SECONDS,
    ApiRequestGate,
    CollectionError,
    Dataset,
    Download,
    _canonical_decimal,
    fetch_open_dosm,
    parse_api_json,
)
from datajejak.cli import main
from datajejak.datasets import IPI, LFS_MONTH
from datajejak.postgres_store import PostgresStore
from datajejak.service import Collector
from datajejak.store import SQLiteStore


def _lfs_row(date: str, *, labour_force: str = "100") -> dict[str, object]:
    return {
        "date": date,
        "lf": labour_force,
        "lf_employed": 90,
        "lf_unemployed": 10,
        "lf_outside": 20,
        "p_rate": 60.0,
        "ep_ratio": 54.0,
        "u_rate": 10.0,
    }


def _ipi_rows() -> list[dict[str, object]]:
    return [
        {"series": series, "date": month, "index": value, "index_sa": value}
        for series, values in (
            ("abs", ("100.000", "101")),
            ("growth_yoy", ("1.20", "1.3")),
            ("growth_mom", ("0.10", "0.2")),
        )
        for month, value in zip(("2026-08-01", "2026-09-01"), values)
    ]


def _body(rows: list[dict[str, object]]) -> bytes:
    return json.dumps(rows, separators=(",", ":")).encode()


def test_open_dosm_requests_use_verified_full_dataset_limits():
    assert LFS_MONTH.request_url.endswith(
        "?id=lfs_month&limit=500&sort=date"
    )
    assert IPI.request_url.endswith(
        "?id=ipi&limit=1000&sort=date%2Cseries"
    )


def test_open_dosm_normalizes_decimal_spellings_and_row_order():
    rows = _ipi_rows()
    normal = parse_api_json(_body(rows), None, IPI)
    equivalent_rows = [
        {
            **row,
            "index": f"{float(str(row['index'])):.2f}",
            "index_sa": f"{float(str(row['index_sa'])):.2f}",
        }
        for row in reversed(rows)
    ]
    equivalent = parse_api_json(_body(equivalent_rows), None, IPI)
    assert normal.content_hash == equivalent.content_hash
    assert normal.rows[0]["index"] == "100"
    assert normal.rows[2]["index"] == "1.2"


def test_open_dosm_rejects_duplicate_keys_and_invalid_month_sequences():
    rows = _ipi_rows()
    with pytest.raises(CollectionError, match="Duplicate key"):
        parse_api_json(_body(rows + [rows[0]]), None, IPI)

    gap_rows = [
        row for row in rows
        if row["date"] != "2026-09-01" or row["series"] != "abs"
    ]
    gap_rows.append(
        {"series": "abs", "date": "2026-10-01", "index": 102, "index_sa": 102}
    )
    with pytest.raises(CollectionError, match="contain a gap"):
        parse_api_json(_body(gap_rows), None, IPI)


def test_open_dosm_rejects_partial_empty_and_limit_sized_responses():
    body = _body([_lfs_row("2026-09-01")])
    with pytest.raises(CollectionError, match="Partial API response"):
        parse_api_json(body[:-1], len(body), LFS_MONTH)
    with pytest.raises(CollectionError, match="empty response"):
        parse_api_json(b"", 0, LFS_MONTH)

    one_row_limit = replace(LFS_MONTH, api_limit=1)
    with pytest.raises(CollectionError, match="possibly partial"):
        parse_api_json(body, len(body), one_row_limit)


def test_decimal_exponents_are_bounded_before_canonicalization():
    with pytest.raises(CollectionError, match="decimal bounds"):
        _canonical_decimal("1e1000000000")
    with pytest.raises(CollectionError, match="decimal bounds"):
        _canonical_decimal("1e-1000000000")


def test_api_429_retry_respects_minimum_backoff_without_waiting():
    clock = [0.0]
    delays: list[float] = []

    def sleep(seconds: float) -> None:
        delays.append(seconds)
        clock[0] += seconds

    gate = ApiRequestGate(
        minimum_interval=API_MIN_INTERVAL_SECONDS,
        clock=lambda: clock[0],
        sleep=sleep,
    )
    attempts = 0
    body = _body([_lfs_row("2026-09-01")])

    class FakeResponse(io.BytesIO):
        headers = Message()

        def __enter__(self):
            return self

        def __exit__(self, *args):
            self.close()

    def opener(*args, **kwargs):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            headers = Message()
            headers["Retry-After"] = "0"
            raise urllib.error.HTTPError(
                "https://api.data.gov.my/opendosm",
                429,
                "Too Many Requests",
                headers,
                None,
            )
        return FakeResponse(body)

    result = fetch_open_dosm(LFS_MONTH, gate=gate, opener=opener)
    assert result.body == body
    assert attempts == 2
    assert delays[0] >= API_MIN_INTERVAL_SECONDS


def test_failed_api_collection_does_not_create_snapshot_or_run(tmp_path: Path):
    store = SQLiteStore(tmp_path / "api-failure.sqlite3")

    def failed_download() -> Download:
        raise CollectionError("OpenDOSM API returned HTTP 429 after 3 attempt(s)")

    collector = Collector(store, downloader=failed_download, spec=LFS_MONTH)
    with pytest.raises(CollectionError, match="429"):
        collector.collect()
    assert store.counts() == (0, 0, 0)


def test_writer_preflight_reports_exact_secret_setup_without_echoing_url(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
):
    local_database = tmp_path / "must-not-be-created.sqlite3"
    monkeypatch.delenv("DATAJEJAK_WRITER_DATABASE_URL", raising=False)
    monkeypatch.setenv("DATAJEJAK_DB", str(local_database))
    assert main(["check-writer-config"]) == 1
    missing = capsys.readouterr().err
    assert "DATAJEJAK_WRITER_DATABASE_URL" in missing
    assert "Settings > Secrets and variables > Actions" in missing
    assert "datajejak_collector" in missing
    assert not local_database.exists()

    dummy_url = "postgresql://unit-test-user@localhost/unit-test-db"
    monkeypatch.setenv("DATAJEJAK_WRITER_DATABASE_URL", dummy_url)
    assert main(["check-writer-config"]) == 0
    valid = capsys.readouterr().out
    assert "configuration is present" in valid
    assert dummy_url not in valid


def test_writer_preflight_rejects_non_postgresql_url_without_echoing_value(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
):
    dummy_url = "sqlite:///not-a-writer"
    monkeypatch.setenv("DATAJEJAK_WRITER_DATABASE_URL", dummy_url)
    assert main(["check-writer-config"]) == 1
    error = capsys.readouterr().err
    assert "must be a PostgreSQL connection URL" in error
    assert dummy_url not in error


def test_missing_postgres_driver_has_an_install_command(
    monkeypatch: pytest.MonkeyPatch,
):
    original_import = builtins.__import__

    def reject_psycopg(name, *args, **kwargs):
        if name == "psycopg":
            raise ModuleNotFoundError("No module named 'psycopg'")
        return original_import(name, *args, **kwargs)

    monkeypatch.setattr(builtins, "__import__", reject_psycopg)
    with pytest.raises(
        CollectionError,
        match=r"python -m pip install -e '\.\[postgres\]'",
    ):
        PostgresStore("postgresql://unit-test-user@localhost/unit-test-db")._connect()


def test_local_sqlite_fixture_collection_never_needs_writer_configuration(
    tmp_path: Path,
):
    payload = _body([_lfs_row("2026-09-01")])
    store = SQLiteStore(tmp_path / "fixture-dry-run.sqlite3")
    collector = Collector(
        store,
        downloader=lambda: Download(payload, len(payload)),
        spec=LFS_MONTH,
    )

    result = collector.collect()

    assert result.outcome == "created"
    assert result.row_count == 1
    assert store.counts() == (1, 1, 1)


def test_collection_workflow_checks_secret_then_installs_before_cli_preflight():
    workflow = (
        Path(__file__).parents[1] / ".github" / "workflows" / "collect.yml"
    ).read_text(encoding="utf-8")
    missing_secret_check = workflow.index(
        'if [ -z "${DATAJEJAK_WRITER_DATABASE_URL:-}" ]; then'
    )
    package_install = workflow.index('python -m pip install ".[postgres]"')
    cli_preflight = workflow.index(
        "python -m datajejak.cli check-writer-config"
    )
    collection = workflow.index("python -m datajejak.cli collect-all")

    assert missing_secret_check < package_install < cli_preflight < collection


def test_existing_sqlite_store_migrates_to_dataset_scoped_hashes(tmp_path: Path):
    database = tmp_path / "existing.sqlite3"
    connection = sqlite3.connect(database)
    connection.executescript(
        """
        CREATE TABLE snapshots (
            snapshot_id INTEGER PRIMARY KEY,
            dataset_id TEXT NOT NULL,
            content_hash TEXT NOT NULL UNIQUE,
            columns_json TEXT NOT NULL,
            row_count INTEGER NOT NULL CHECK (row_count > 0),
            source_url TEXT NOT NULL,
            collected_at TEXT NOT NULL
        );
        CREATE TABLE snapshot_rows (
            snapshot_id INTEGER NOT NULL REFERENCES snapshots(snapshot_id),
            series TEXT NOT NULL,
            date TEXT NOT NULL,
            row_json TEXT NOT NULL,
            PRIMARY KEY (snapshot_id, date, series)
        );
        CREATE TABLE collection_runs (
            run_id INTEGER PRIMARY KEY,
            dataset_id TEXT NOT NULL,
            snapshot_id INTEGER NOT NULL REFERENCES snapshots(snapshot_id),
            content_hash TEXT NOT NULL,
            row_count INTEGER NOT NULL CHECK (row_count > 0),
            source_url TEXT NOT NULL,
            outcome TEXT NOT NULL CHECK (outcome IN ('created', 'unchanged')),
            collected_at TEXT NOT NULL
        );
        INSERT INTO snapshots VALUES (1, 'trade_headline', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '[]', 1, 'https://example.test/trade.csv', '2026-12-01T00:00:00Z');
        INSERT INTO snapshot_rows VALUES (1, 'abs', '2026-09-01', '{"date":"2026-09-01","series":"abs"}');
        INSERT INTO collection_runs VALUES (1, 'trade_headline', 1, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 1, 'https://example.test/trade.csv', 'created', '2026-12-01T00:00:00Z');
        """
    )
    connection.close()

    store = SQLiteStore(database)
    assert store.counts() == (1, 1, 1)
    same_hash_other_dataset = Dataset(
        columns=("date", "value"),
        rows=({"date": "2026-09-01", "value": "1.25"},),
        content_hash="a" * 64,
        dataset_id="lfs_month",
        key_columns=("date",),
    )
    outcome, _ = store.record_success(
        same_hash_other_dataset,
        "https://api.data.gov.my/opendosm?id=lfs_month",
    )
    assert outcome == "created"
    assert store.counts() == (2, 2, 2)
