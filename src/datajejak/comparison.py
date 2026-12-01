from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from typing import Literal, Sequence

from .collector import Dataset

ChangeKind = Literal["new_period", "historical_backfill", "revised", "removed", "restored"]
ComparisonStatus = Literal["baseline", "unchanged", "changed"]
Key = tuple[str, str]


@dataclass(frozen=True)
class SchemaChange:
    added_columns: tuple[str, ...] = ()
    removed_columns: tuple[str, ...] = ()


@dataclass(frozen=True)
class RowChange:
    key: Key
    kind: ChangeKind
    previous: dict[str, str | None] | None
    current: dict[str, str | None] | None
    changed_columns: tuple[str, ...] = ()


@dataclass(frozen=True)
class Comparison:
    status: ComparisonStatus
    previous_hash: str | None
    current_hash: str
    schema_change: SchemaChange
    changes: tuple[RowChange, ...]


@dataclass(frozen=True)
class ImpactPoint:
    key: Key
    previous: Decimal
    current: Decimal
    absolute_change: Decimal
    percent_change: Decimal | None
    percentage_point_change: Decimal | None


@dataclass(frozen=True)
class ImpactReport:
    column: str
    series: str | None
    points: tuple[ImpactPoint, ...]
    unmatched_previous: tuple[Key, ...]
    unmatched_current: tuple[Key, ...]
    missing_values: tuple[Key, ...]
    missing_columns: tuple[str, ...]


def _index(dataset: Dataset) -> dict[Key, dict[str, str | None]]:
    if not {"date", "series"}.issubset(dataset.columns):
        raise ValueError("A comparable dataset must include date and series columns")
    rows: dict[Key, dict[str, str | None]] = {}
    for row in dataset.rows:
        date_value, series_value = row.get("date"), row.get("series")
        if not date_value or not series_value:
            raise ValueError("Comparable rows must have non-null date and series keys")
        key = (date_value, series_value)
        if key in rows:
            raise ValueError(f"Duplicate (date, series) key: {key}")
        rows[key] = dict(row)
    return rows


def compare_snapshots(
    previous: Dataset | None,
    current: Dataset,
    history: Sequence[Dataset] = (),
) -> Comparison:
    """Compare two snapshots; history contains snapshots older than `previous`."""
    current_rows = _index(current)
    if previous is None:
        return Comparison(
            status="baseline",
            previous_hash=None,
            current_hash=current.content_hash,
            schema_change=SchemaChange(),
            changes=(),
        )

    previous_rows = _index(previous)
    previous_columns, current_columns = set(previous.columns), set(current.columns)
    schema_change = SchemaChange(
        added_columns=tuple(sorted(current_columns - previous_columns)),
        removed_columns=tuple(sorted(previous_columns - current_columns)),
    )
    prior_keys: set[Key] = set()
    for older in history:
        prior_keys.update(_index(older))

    latest_by_series: dict[str, str] = {}
    for date_value, series in previous_rows:
        latest_by_series[series] = max(date_value, latest_by_series.get(series, date_value))

    changes: list[RowChange] = []
    for key in sorted(current_rows.keys() - previous_rows.keys()):
        if key in prior_keys:
            kind: ChangeKind = "restored"
        elif key[1] in latest_by_series and key[0] > latest_by_series[key[1]]:
            kind = "new_period"
        else:
            kind = "historical_backfill"
        changes.append(RowChange(key, kind, None, current_rows[key]))

    for key in sorted(previous_rows.keys() - current_rows.keys()):
        changes.append(RowChange(key, "removed", previous_rows[key], None))

    shared_columns = sorted((previous_columns & current_columns) - {"date", "series"})
    for key in sorted(previous_rows.keys() & current_rows.keys()):
        before, after = previous_rows[key], current_rows[key]
        changed_columns = tuple(column for column in shared_columns if before.get(column) != after.get(column))
        if changed_columns:
            changes.append(RowChange(key, "revised", before, after, changed_columns))

    changes.sort(key=lambda change: (change.key, change.kind))
    changed = bool(changes or schema_change.added_columns or schema_change.removed_columns)
    return Comparison(
        status="changed" if changed else "unchanged",
        previous_hash=previous.content_hash,
        current_hash=current.content_hash,
        schema_change=schema_change,
        changes=tuple(changes),
    )


def calculate_impacts(
    previous: Dataset,
    current: Dataset,
    column: str,
    series: str | None = None,
) -> ImpactReport:
    """Calculate changes only for date/series keys present in both snapshots."""
    if column in {"date", "series"}:
        raise ValueError("Impact column must be a numeric measure")
    previous_rows = _index(previous)
    current_rows = _index(current)
    missing_columns = (
        (column,) if column not in previous.columns or column not in current.columns else ()
    )
    previous_keys = {
        key for key in previous_rows if series is None or key[1] == series
    }
    current_keys = {
        key for key in current_rows if series is None or key[1] == series
    }
    matched_keys = previous_keys & current_keys
    points: list[ImpactPoint] = []
    missing_values: list[Key] = []

    if not missing_columns:
        for key in sorted(matched_keys):
            before_value = previous_rows[key].get(column)
            after_value = current_rows[key].get(column)
            if before_value is None or after_value is None:
                missing_values.append(key)
                continue
            try:
                before, after = Decimal(before_value), Decimal(after_value)
            except InvalidOperation as exc:
                raise ValueError(f"Column {column!r} contains a non-numeric value at {key}") from exc
            if not before.is_finite() or not after.is_finite():
                raise ValueError(f"Column {column!r} contains a non-finite value at {key}")
            absolute_change = after - before
            is_rate = key[1] in {"growth_yoy", "growth_mom"}
            percent_change = None if is_rate or before == 0 else absolute_change * 100 / before
            percentage_point_change = absolute_change if is_rate else None
            points.append(
                ImpactPoint(
                    key=key,
                    previous=before,
                    current=after,
                    absolute_change=absolute_change,
                    percent_change=percent_change,
                    percentage_point_change=percentage_point_change,
                )
            )

    return ImpactReport(
        column=column,
        series=series,
        points=tuple(points),
        unmatched_previous=tuple(sorted(previous_keys - current_keys)),
        unmatched_current=tuple(sorted(current_keys - previous_keys)),
        missing_values=tuple(missing_values),
        missing_columns=missing_columns,
    )
