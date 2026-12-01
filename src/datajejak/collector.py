from __future__ import annotations

import csv
import email.utils
import hashlib
import http.client
import io
import json
import re
import threading
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Callable, Iterable, Mapping

from .datasets import DATASETS, TRADE_HEADLINE, DatasetSpec

SOURCE_URL = "https://storage.dosm.gov.my/trade/trade_headline.csv"
DATASET_ID = "trade_headline"
EXPECTED_COLUMNS = TRADE_HEADLINE.expected_columns
NUMERIC_COLUMNS = TRADE_HEADLINE.numeric_columns
EXPECTED_SERIES = TRADE_HEADLINE.expected_series
MAX_CSV_BYTES = 25 * 1024 * 1024
MAX_API_RESPONSE_BYTES = 5 * 1024 * 1024
MAX_DECIMAL_DIGITS = 100
MAX_DECIMAL_EXPONENT = 100
API_MIN_INTERVAL_SECONDS = 16
API_MAX_ATTEMPTS = 3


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
    dataset_id: str = DATASET_ID
    key_columns: tuple[str, ...] = ("date", "series")


def _canonical_decimal(value: str | Decimal) -> str:
    try:
        number = Decimal(value.strip() if isinstance(value, str) else value)
    except (InvalidOperation, ValueError) as exc:
        raise CollectionError(f"Invalid numeric value: {value!r}") from exc
    if not number.is_finite():
        raise CollectionError(f"Non-finite numeric value: {value!r}")
    if number == 0:
        return "0"
    parts = number.as_tuple()
    if (
        len(parts.digits) > MAX_DECIMAL_DIGITS
        or abs(parts.exponent) > MAX_DECIMAL_EXPONENT
        or abs(number.adjusted()) > MAX_DECIMAL_EXPONENT
    ):
        raise CollectionError("Numeric value exceeds supported decimal bounds")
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


def _canonical_row(
    row: Mapping[str, object],
    spec: DatasetSpec | tuple[str, ...],
) -> dict[str, str | None]:
    if isinstance(spec, tuple):
        matching_spec = next(
            (candidate for candidate in DATASETS.values() if candidate.expected_columns == spec),
            None,
        )
        if matching_spec is None:
            raise CollectionError(f"No dataset specification matches columns: {spec!r}")
        spec = matching_spec
    result: dict[str, str | None] = {}
    for column in spec.expected_columns:
        value = row.get(column)
        if value is None or (isinstance(value, str) and value.strip() == ""):
            result[column] = None
        elif column == "date":
            if not isinstance(value, str):
                raise CollectionError(f"Invalid date value: {value!r}")
            result[column] = _normalise_date(value.strip())
        elif column in spec.numeric_columns:
            if isinstance(value, bool):
                raise CollectionError(f"Invalid numeric value: {value!r}")
            result[column] = _canonical_decimal(
                value if isinstance(value, Decimal) else str(value)
            )
        else:
            if not isinstance(value, str):
                raise CollectionError(f"Invalid text value for {column}: {value!r}")
            result[column] = value.strip()
    for column in spec.key_columns:
        if not result.get(column):
            raise CollectionError(f"The {column} key must not be null or empty")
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


def _validated_dataset(
    raw_rows: Iterable[Mapping[str, object]],
    spec: DatasetSpec,
) -> Dataset:
    rows: list[dict[str, str | None]] = []
    seen: set[tuple[str, ...]] = set()
    for raw in raw_rows:
        if set(raw) != set(spec.expected_columns):
            raise CollectionError(
                f"Unexpected fields for {spec.dataset_id}: {sorted(raw)!r}"
            )
        row = _canonical_row(raw, spec)
        key = tuple(str(row[column]) for column in spec.key_columns)
        if key in seen:
            raise CollectionError(f"Duplicate key {spec.key_columns!r}: {key}")
        seen.add(key)
        rows.append(row)

    if not rows:
        raise CollectionError(f"{spec.dataset_id} source contains no data rows")

    series_dates: dict[str, list[str]] = {}
    for row in rows:
        series = str(row.get("series") or "")
        series_dates.setdefault(series, []).append(str(row["date"]))
    if spec.expected_series is not None and set(series_dates) != spec.expected_series:
        raise CollectionError(
            f"Expected series {sorted(spec.expected_series)}, got {sorted(series_dates)}"
        )
    latest_dates: set[str] = set()
    for series, dates in series_dates.items():
        ordered_dates = sorted(dates)
        if spec.monthly and any(
            right != _month_after(left)
            for left, right in zip(ordered_dates, ordered_dates[1:])
        ):
            raise CollectionError(
                f"Monthly dates for {series or spec.dataset_id} contain a gap"
            )
        latest_dates.add(ordered_dates[-1])
    if spec.expected_series is not None and len(latest_dates) != 1:
        raise CollectionError(
            f"{spec.dataset_id} series do not share the same latest month"
        )

    return Dataset(
        spec.expected_columns,
        tuple(rows),
        _content_hash(spec.expected_columns, rows),
        spec.dataset_id,
        spec.key_columns,
    )


def parse_csv(
    body: bytes,
    content_length: int | None = None,
    spec: DatasetSpec = TRADE_HEADLINE,
) -> Dataset:
    if len(body) > MAX_CSV_BYTES:
        raise CollectionError(f"CSV response exceeds the {MAX_CSV_BYTES}-byte limit")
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
        if set(raw_columns) != set(spec.expected_columns):
            raise CollectionError(f"Unexpected CSV columns: {raw_columns!r}")
        raw_rows: list[Mapping[str, object]] = []
        for line_number, raw in enumerate(reader, start=2):
            if None in raw or any(value is None for value in raw.values()):
                raise CollectionError(f"Malformed or partial CSV row at line {line_number}")
            raw_rows.append(raw)
    except (UnicodeDecodeError, csv.Error) as exc:
        raise CollectionError(f"Could not parse source CSV: {exc}") from exc

    return _validated_dataset(raw_rows, spec)


def _reject_duplicate_json_keys(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise CollectionError(f"Duplicate JSON field: {key}")
        result[key] = value
    return result


def parse_api_json(
    body: bytes,
    content_length: int | None,
    spec: DatasetSpec,
) -> Dataset:
    if len(body) > MAX_API_RESPONSE_BYTES:
        raise CollectionError(
            f"OpenDOSM response exceeds the {MAX_API_RESPONSE_BYTES}-byte limit"
        )
    if content_length is not None and len(body) != content_length:
        raise CollectionError(
            f"Partial API response: expected {content_length} bytes, received {len(body)}"
        )
    if not body:
        raise CollectionError("OpenDOSM returned an empty response")
    try:
        payload = json.loads(
            body.decode("utf-8-sig"),
            parse_float=Decimal,
            parse_int=Decimal,
            object_pairs_hook=_reject_duplicate_json_keys,
        )
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise CollectionError(f"Could not parse OpenDOSM JSON: {exc}") from exc
    if isinstance(payload, dict) and isinstance(payload.get("data"), list):
        records = payload["data"]
    elif isinstance(payload, list):
        records = payload
    else:
        raise CollectionError("OpenDOSM returned an unexpected response shape")
    if len(records) >= spec.api_limit:
        raise CollectionError(
            f"OpenDOSM returned the {spec.api_limit}-row request limit; refusing a possibly partial dataset"
        )
    if not all(isinstance(record, dict) for record in records):
        raise CollectionError("OpenDOSM returned a non-object data row")
    return _validated_dataset(records, spec)


class ApiRequestGate:
    def __init__(
        self,
        minimum_interval: float = API_MIN_INTERVAL_SECONDS,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self.minimum_interval = minimum_interval
        self._clock = clock
        self._sleep = sleep
        self._lock = threading.Lock()
        self._last_request: float | None = None

    def wait(self) -> None:
        with self._lock:
            now = self._clock()
            if self._last_request is not None:
                delay = self.minimum_interval - (now - self._last_request)
                if delay > 0:
                    self._sleep(delay)
            self._last_request = self._clock()

    def backoff(self, seconds: float) -> None:
        with self._lock:
            self._sleep(max(seconds, self.minimum_interval))
            self._last_request = self._clock()


_api_request_gate = ApiRequestGate()


def _retry_after_seconds(value: str | None, attempt: int) -> float:
    if value:
        if value.isdigit():
            return min(max(float(value), API_MIN_INTERVAL_SECONDS), 300)
        try:
            retry_at = email.utils.parsedate_to_datetime(value)
            if retry_at.tzinfo is None:
                retry_at = retry_at.replace(tzinfo=timezone.utc)
            return min(
                max((retry_at - datetime.now(timezone.utc)).total_seconds(), API_MIN_INTERVAL_SECONDS),
                300,
            )
        except (TypeError, ValueError, OverflowError):
            pass
    return min(60 * (2 ** (attempt - 1)), 300)


def fetch_csv(url: str = SOURCE_URL, timeout: float = 30) -> Download:
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": "DataJejak/0.1.0",
            "Accept-Encoding": "identity",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            header = response.headers.get("Content-Length")
            content_length = int(header) if header is not None else None
            if content_length is not None and content_length > MAX_CSV_BYTES:
                raise CollectionError(
                    f"CSV response exceeds the {MAX_CSV_BYTES}-byte limit"
                )
            body = response.read(MAX_CSV_BYTES + 1)
            if len(body) > MAX_CSV_BYTES:
                raise CollectionError(
                    f"CSV response exceeds the {MAX_CSV_BYTES}-byte limit"
                )
            return Download(body, content_length)
    except urllib.error.HTTPError as exc:
        raise CollectionError(f"Source returned HTTP {exc.code}") from exc
    except urllib.error.URLError as exc:
        raise CollectionError(f"Could not fetch source: {exc.reason}") from exc
    except (TimeoutError, OSError, http.client.HTTPException) as exc:
        raise CollectionError(f"Could not fetch complete source response: {exc}") from exc
    except ValueError as exc:
        raise CollectionError("Source returned an invalid Content-Length header") from exc


def fetch_open_dosm(
    spec: DatasetSpec,
    timeout: float = 30,
    gate: ApiRequestGate | None = None,
    opener: Callable[..., object] | None = None,
) -> Download:
    if spec.transport != "opendosm":
        raise CollectionError(f"{spec.dataset_id} is not configured for the OpenDOSM API")
    request = urllib.request.Request(
        spec.request_url,
        headers={
            "User-Agent": "DataJejak/0.1.0",
            "Accept": "application/json",
            "Accept-Encoding": "identity",
        },
    )
    request_gate = gate or _api_request_gate
    open_url = opener or urllib.request.urlopen
    for attempt in range(1, API_MAX_ATTEMPTS + 1):
        request_gate.wait()
        try:
            with open_url(request, timeout=timeout) as response:
                header = response.headers.get("Content-Length")
                content_length = int(header) if header is not None else None
                if content_length is not None and content_length > MAX_API_RESPONSE_BYTES:
                    raise CollectionError(
                        f"OpenDOSM response exceeds the {MAX_API_RESPONSE_BYTES}-byte limit"
                    )
                body = response.read(MAX_API_RESPONSE_BYTES + 1)
                if len(body) > MAX_API_RESPONSE_BYTES:
                    raise CollectionError(
                        f"OpenDOSM response exceeds the {MAX_API_RESPONSE_BYTES}-byte limit"
                    )
                return Download(body, content_length)
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt < API_MAX_ATTEMPTS:
                delay = _retry_after_seconds(exc.headers.get("Retry-After"), attempt)
                request_gate.backoff(delay)
                continue
            raise CollectionError(
                f"OpenDOSM API returned HTTP {exc.code} after {attempt} attempt(s)"
            ) from exc
        except urllib.error.URLError as exc:
            raise CollectionError(f"Could not fetch OpenDOSM data: {exc.reason}") from exc
        except (TimeoutError, OSError, http.client.HTTPException) as exc:
            raise CollectionError(f"Could not fetch complete OpenDOSM response: {exc}") from exc
        except ValueError as exc:
            raise CollectionError("OpenDOSM returned an invalid Content-Length header") from exc
    raise CollectionError("OpenDOSM request exhausted its retry attempts")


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
