from __future__ import annotations

import csv
import hashlib
import http.client
import io
import json
import re
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Callable, Iterable, Mapping

SOURCE_URL = "https://storage.dosm.gov.my/trade/trade_headline.csv"
DATASET_ID = "trade_headline"
EXPECTED_COLUMNS = (
    "series",
    "date",
    "exports",
    "exports_domestic",
    "re_exports",
    "imports",
    "imports_retained",
    "total",
    "balance",
)
NUMERIC_COLUMNS = EXPECTED_COLUMNS[2:]
EXPECTED_SERIES = frozenset({"abs", "growth_yoy", "growth_mom"})


class CollectionError(RuntimeError):
    """Raised when a source response cannot safely become a snapshot."""


@dataclass(frozen=True)
class Download:
    body: bytes
    content_length: int | None = None


@dataclass(frozen=True)
class Dataset:
    columns: tuple[str, ...]
    rows: tuple[dict[str, str | None], ...]
    content_hash: str


def _canonical_decimal(value: str | Decimal) -> str:
    try:
        number = Decimal(value.strip() if isinstance(value, str) else value)
    except (InvalidOperation, ValueError) as exc:
        raise CollectionError(f"Invalid numeric value: {value!r}") from exc
    if not number.is_finite():
        raise CollectionError(f"Non-finite numeric value: {value!r}")
    if number == 0:
        return "0"
    canonical = format(number, "f")
    return canonical.rstrip("0").rstrip(".") if "." in canonical else canonical


def _normalise_date(value: str) -> str:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise CollectionError(f"Invalid ISO date: {value!r}")
    try:
        parsed = date.fromisoformat(value)
    except ValueError as exc:
        raise CollectionError(f"Invalid ISO date: {value!r}") from exc
    if parsed.day != 1:
        raise CollectionError(f"Expected first-of-month date, got {value!r}")
    return parsed.isoformat()


def _month_after(value: str) -> str:
    year, month = map(int, value[:7].split("-"))
    if month == 12:
        return f"{year + 1:04d}-01-01"
    return f"{year:04d}-{month + 1:02d}-01"


def _canonical_row(row: Mapping[str, str | None], columns: Iterable[str]) -> dict[str, str | None]:
    result: dict[str, str | None] = {}
    for column in columns:
        value = row.get(column)
        if value is None or value.strip() == "":
            result[column] = None
        elif column == "date":
            result[column] = _normalise_date(value.strip())
        elif column in NUMERIC_COLUMNS:
            result[column] = _canonical_decimal(value)
        else:
            result[column] = value.strip()
    if not result.get("series"):
        raise CollectionError("The series key must not be null or empty")
    if not result.get("date"):
        raise CollectionError("The date key must not be null or empty")
    return result


def _content_hash(columns: Iterable[str], rows: Iterable[Mapping[str, str | None]]) -> str:
    ordered_columns = tuple(sorted(columns))
    payload = {
        "columns": ordered_columns,
        "rows": sorted(
            (tuple(row[column] for column in ordered_columns) for row in rows),
            key=lambda values: tuple((value is not None, value or "") for value in values),
        ),
    }
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def parse_csv(body: bytes, content_length: int | None = None) -> Dataset:
    if content_length is not None and len(body) != content_length:
        raise CollectionError(f"Partial response: expected {content_length} bytes, received {len(body)}")
    if not body:
        raise CollectionError("The source returned an empty response")
    try:
        text = body.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text, newline=""))
        raw_columns = reader.fieldnames or []
        if len(raw_columns) != len(set(raw_columns)):
            raise CollectionError("The CSV contains duplicate column names")
        if set(raw_columns) != set(EXPECTED_COLUMNS):
            raise CollectionError(f"Unexpected CSV columns: {raw_columns!r}")
        rows: list[dict[str, str | None]] = []
        seen: set[tuple[str, str]] = set()
        for line_number, raw in enumerate(reader, start=2):
            if None in raw or any(value is None for value in raw.values()):
                raise CollectionError(f"Malformed or partial CSV row at line {line_number}")
            row = _canonical_row(raw, EXPECTED_COLUMNS)
            key = (row["date"], row["series"])
            if key in seen:
                raise CollectionError(f"Duplicate (date, series) key: {key}")
            seen.add(key)
            rows.append(row)
    except (UnicodeDecodeError, csv.Error) as exc:
        raise CollectionError(f"Could not parse source CSV: {exc}") from exc

    if not rows:
        raise CollectionError("The source CSV contains no data rows")
    series_dates: dict[str, list[str]] = {}
    for row in rows:
        series_dates.setdefault(str(row["series"]), []).append(str(row["date"]))
    if set(series_dates) != EXPECTED_SERIES:
        raise CollectionError(f"Expected all three DOSM series, got {sorted(series_dates)}")
    latest_dates: set[str] = set()
    for series, dates in series_dates.items():
        ordered_dates = sorted(dates)
        if any(right != _month_after(left) for left, right in zip(ordered_dates, ordered_dates[1:])):
            raise CollectionError(f"Monthly dates for {series} contain a gap")
        latest_dates.add(ordered_dates[-1])
    if len(latest_dates) != 1:
        raise CollectionError("DOSM series do not share the same latest month")

    columns = tuple(raw_columns)
    return Dataset(columns, tuple(rows), _content_hash(columns, rows))


def fetch_csv(url: str = SOURCE_URL, timeout: float = 30) -> Download:
    request = urllib.request.Request(url, headers={"User-Agent": "DataJejak/0.1.0"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read()
            header = response.headers.get("Content-Length")
            return Download(body, int(header) if header is not None else None)
    except urllib.error.HTTPError as exc:
        raise CollectionError(f"Source returned HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise CollectionError(f"Could not fetch source: {exc.reason}") from exc
    except (TimeoutError, OSError, http.client.HTTPException) as exc:
        raise CollectionError(f"Could not fetch complete source response: {exc}") from exc


def compare_rows(
    previous: Mapping[tuple[str, str], Mapping[str, str | None]],
    current: Mapping[tuple[str, str], Mapping[str, str | None]],
) -> dict[str, tuple[tuple[str, str], ...]]:
    old_keys, new_keys = set(previous), set(current)
    added = new_keys - old_keys
    removed = old_keys - new_keys
    changed = {
        key for key in old_keys & new_keys
        if any(previous[key].get(column) != current[key].get(column) for column in EXPECTED_COLUMNS)
    }
    return {
        "added": tuple(sorted(added)),
        "changed": tuple(sorted(changed)),
        "removed": tuple(sorted(removed)),
    }


Downloader = Callable[[], Download]
