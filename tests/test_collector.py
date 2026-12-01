from __future__ import annotations

import csv
import io
import sqlite3
import threading
import time
import urllib.error
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest

from datajejak.collector import (
    CollectionError,
    Download,
    EXPECTED_COLUMNS,
    _canonical_decimal,
    _canonical_row,
    parse_csv,
)
from datajejak.service import Collector
from datajejak.store import SQLiteStore


def _rewrite_csv(
    body: bytes,
    *,
    reverse_rows: bool = False,
    number: str | None = None,
    reverse_columns: bool = False,
) -> bytes:
    rows = list(csv.DictReader(io.StringIO(body.decode())))
    if number is not None:
        rows[0]["exports"] = number
    if reverse_rows:
        rows.reverse()
    columns = list(EXPECTED_COLUMNS)
    if reverse_columns:
        columns.reverse()
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=columns, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return output.getvalue().encode()


def _collector(tmp_path: Path, body: bytes, downloader=None) -> tuple[Collector, SQLiteStore]:
    store = SQLiteStore(tmp_path / "test.sqlite3")
    fetch = downloader or (lambda: Download(body, len(body)))
    return Collector(store, downloader=fetch, source_url="https://example.test/data.csv"), store


def test_hash_ignores_row_order_and_equivalent_decimal_spellings(csv_bytes):
    normal = parse_csv(csv_bytes)
    reordered = parse_csv(
        _rewrite_csv(csv_bytes, reverse_rows=True, number="1.23E+2", reverse_columns=True)
    )
    assert normal.content_hash == reordered.content_hash


def test_blank_numeric_values_normalise_to_null(csv_bytes):
    rows = list(csv.DictReader(io.StringIO(csv_bytes.decode())))
    rows[0]["balance"] = ""
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=EXPECTED_COLUMNS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    dataset = parse_csv(output.getvalue().encode())
    assert dataset.rows[0]["balance"] is None
    assert _canonical_row({**dataset.rows[0], "balance": None}, EXPECTED_COLUMNS) == dataset.rows[0]


def test_hash_normalises_nulls_and_preserves_decimal_precision(csv_bytes):
    rows = list(csv.DictReader(io.StringIO(csv_bytes.decode())))
    rows[0]["balance"] = ""
    blank = io.StringIO(newline="")
    writer = csv.DictWriter(blank, fieldnames=EXPECTED_COLUMNS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    rows[0]["balance"] = " "
    whitespace = io.StringIO(newline="")
    writer = csv.DictWriter(whitespace, fieldnames=EXPECTED_COLUMNS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    rows[0]["balance"] = "0"
    zero = io.StringIO(newline="")
    writer = csv.DictWriter(zero, fieldnames=EXPECTED_COLUMNS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    assert parse_csv(blank.getvalue().encode()).content_hash == parse_csv(whitespace.getvalue().encode()).content_hash
    assert parse_csv(blank.getvalue().encode()).content_hash != parse_csv(zero.getvalue().encode()).content_hash
    assert _canonical_decimal("123456789012345678901234567890.00") == "123456789012345678901234567890"


def test_duplicate_date_series_key_is_rejected_without_snapshot(tmp_path, csv_bytes):
    rows = list(csv.DictReader(io.StringIO(csv_bytes.decode())))
    rows.append(rows[0])
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=EXPECTED_COLUMNS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    collector, store = _collector(tmp_path, output.getvalue().encode())
    with pytest.raises(CollectionError, match="Duplicate"):
        collector.collect()
    assert store.counts() == (0, 0, 0)


def test_empty_response_creates_no_snapshot_or_run(tmp_path):
    collector, store = _collector(tmp_path, b"")
    with pytest.raises(CollectionError, match="empty"):
        collector.collect()
    assert store.counts() == (0, 0, 0)


def test_partial_response_creates_no_snapshot_or_run(tmp_path, csv_bytes):
    collector, store = _collector(tmp_path, csv_bytes)
    collector.downloader = lambda: Download(csv_bytes[:-5], len(csv_bytes))
    with pytest.raises(CollectionError, match="Partial response"):
        collector.collect()
    assert store.counts() == (0, 0, 0)


def test_http_429_creates_no_snapshot_or_run(tmp_path, monkeypatch):
    def too_many_requests(*args, **kwargs):
        raise urllib.error.HTTPError("https://example.test/data.csv", 429, "Too Many Requests", {}, None)

    monkeypatch.setattr("datajejak.collector.urllib.request.urlopen", too_many_requests)
    store = SQLiteStore(tmp_path / "429.sqlite3")
    collector = Collector(store)
    with pytest.raises(CollectionError, match="429"):
        collector.collect()
    assert store.counts() == (0, 0, 0)


def test_repeated_success_records_each_run_but_deduplicates_snapshot(tmp_path, csv_bytes):
    collector, store = _collector(tmp_path, csv_bytes)
    first = collector.collect()
    second = collector.collect()
    assert first.outcome == "created"
    assert second.outcome == "unchanged"
    assert first.snapshot_id == second.snapshot_id
    assert store.counts() == (1, len(parse_csv(csv_bytes).rows), 2)


def test_transaction_rolls_back_snapshot_if_run_insert_fails(tmp_path, csv_bytes):
    collector, store = _collector(tmp_path, csv_bytes)
    connection = store._connect()
    try:
        connection.execute(
            """CREATE TRIGGER reject_run_history BEFORE INSERT ON collection_runs
               BEGIN SELECT RAISE(ABORT, 'simulated run-history write failure'); END"""
        )
    finally:
        connection.close()
    with pytest.raises(sqlite3.IntegrityError, match="simulated"):
        collector.collect()
    assert store.counts() == (0, 0, 0)


def test_overlapping_runs_serialize_and_both_are_recorded(tmp_path, csv_bytes):
    entered = threading.Event()

    def slow_download():
        entered.set()
        time.sleep(0.1)
        return Download(csv_bytes, len(csv_bytes))

    store_path = tmp_path / "shared.sqlite3"
    collectors = [Collector(SQLiteStore(store_path), slow_download, "https://example.test/data.csv") for _ in range(2)]
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(collector.collect) for collector in collectors]
        assert entered.wait(1)
        results = [future.result(timeout=5) for future in futures]
    assert sorted(result.outcome for result in results) == ["created", "unchanged"]
    assert collectors[0].store.counts() == (1, len(parse_csv(csv_bytes).rows), 2)


def test_missing_prior_keys_are_rejected_without_removing_snapshot(tmp_path, csv_bytes):
    collector, store = _collector(tmp_path, csv_bytes)
    collector.collect()
    truncated = _rewrite_csv(csv_bytes)
    rows = list(csv.DictReader(io.StringIO(truncated.decode())))
    rows = [row for row in rows if not (row["series"] == "abs" and row["date"] == "2024-01-01")]
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=EXPECTED_COLUMNS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    collector.downloader = lambda: Download(output.getvalue().encode(), len(output.getvalue().encode()))
    with pytest.raises(CollectionError, match="removes"):
        collector.collect()
    assert store.counts() == (1, len(parse_csv(csv_bytes).rows), 1)
