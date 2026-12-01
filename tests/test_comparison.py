from __future__ import annotations

import hashlib
import json
from decimal import Decimal

from datajejak.collector import EXPECTED_COLUMNS, Dataset
from datajejak.comparison import calculate_impacts, compare_snapshots


def _row(date: str, series: str = "abs", **values: str | None) -> dict[str, str | None]:
    row: dict[str, str | None] = {column: "0" for column in EXPECTED_COLUMNS}
    row.update({"date": date, "series": series})
    row.update(values)
    return row


def _snapshot(*rows: dict[str, str | None], columns=EXPECTED_COLUMNS) -> Dataset:
    canonical_rows = tuple(dict(row) for row in rows)
    serialized = json.dumps(
        {"columns": sorted(columns), "rows": sorted(canonical_rows, key=lambda row: (row["date"], row["series"]))},
        sort_keys=True,
        separators=(",", ":"),
    ).encode()
    return Dataset(tuple(columns), canonical_rows, hashlib.sha256(serialized).hexdigest())


def _changes(comparison, kind: str):
    return tuple(change for change in comparison.changes if change.kind == kind)


def test_new_period_is_classified_separately():
    previous = _snapshot(_row("2024-01-01", exports="100"))
    current = _snapshot(_row("2024-01-01", exports="100"), _row("2024-02-01", exports="110"))
    result = compare_snapshots(previous, current)
    assert result.status == "changed"
    assert [change.key for change in _changes(result, "new_period")] == [("2024-02-01", "abs")]


def test_historical_backfill_is_detected_before_existing_coverage():
    previous = _snapshot(_row("2024-03-01"), _row("2024-04-01"))
    current = _snapshot(
        _row("2024-01-01"),
        _row("2024-02-01"),
        _row("2024-03-01"),
        _row("2024-04-01"),
    )
    result = compare_snapshots(previous, current)
    assert [change.key for change in _changes(result, "historical_backfill")] == [
        ("2024-01-01", "abs"),
        ("2024-02-01", "abs"),
    ]


def test_revised_value_reports_changed_columns():
    previous = _snapshot(_row("2024-01-01", exports="100"))
    current = _snapshot(_row("2024-01-01", exports="125"))
    result = compare_snapshots(previous, current)
    revised = _changes(result, "revised")
    assert len(revised) == 1
    assert revised[0].changed_columns == ("exports",)
    assert revised[0].previous["exports"] == "100"
    assert revised[0].current["exports"] == "125"


def test_removed_key_is_reported():
    previous = _snapshot(_row("2024-01-01"), _row("2024-02-01"))
    current = _snapshot(_row("2024-01-01"))
    removed = _changes(compare_snapshots(previous, current), "removed")
    assert [change.key for change in removed] == [("2024-02-01", "abs")]


def test_reappearing_key_is_restored_when_seen_in_older_history():
    original = _snapshot(_row("2024-01-01"), _row("2024-02-01"))
    previous = _snapshot(_row("2024-01-01"))
    current = _snapshot(_row("2024-01-01"), _row("2024-02-01"))
    restored = _changes(compare_snapshots(previous, current, history=(original,)), "restored")
    assert [change.key for change in restored] == [("2024-02-01", "abs")]


def test_schema_change_is_explicit_and_does_not_fake_a_value_revision():
    previous_columns = (*EXPECTED_COLUMNS, "legacy_metric")
    previous_row = {**_row("2024-01-01", exports="100"), "legacy_metric": "7"}
    previous = _snapshot(previous_row, columns=previous_columns)
    current_columns = (*EXPECTED_COLUMNS, "confidence")
    current_row = {**_row("2024-01-01", exports="100"), "confidence": "0.95"}
    current = _snapshot(current_row, columns=current_columns)
    result = compare_snapshots(previous, current)
    assert result.status == "changed"
    assert result.schema_change.added_columns == ("confidence",)
    assert result.schema_change.removed_columns == ("legacy_metric",)
    assert _changes(result, "revised") == ()


def test_initial_snapshot_is_a_no_change_baseline():
    current = _snapshot(_row("2024-01-01"))
    result = compare_snapshots(None, current)
    assert result.status == "baseline"
    assert result.changes == ()
    assert result.schema_change.added_columns == ()


def test_identical_comparisons_are_idempotent():
    current = _snapshot(_row("2024-01-01", exports="100"))
    first = compare_snapshots(current, current)
    repeated = compare_snapshots(current, current)
    assert first == repeated
    assert first.status == "unchanged"
    assert first.changes == ()


def test_zero_baseline_has_undefined_percent_and_growth_uses_points():
    previous = _snapshot(
        _row("2024-01-01", exports="0"),
        _row("2024-01-01", "growth_mom", exports="1.25"),
    )
    current = _snapshot(
        _row("2024-01-01", exports="25"),
        _row("2024-01-01", "growth_mom", exports="1.75"),
    )
    level = calculate_impacts(previous, current, "exports", series="abs").points[0]
    rate = calculate_impacts(previous, current, "exports", series="growth_mom").points[0]
    assert level.absolute_change == Decimal("25")
    assert level.percent_change is None
    assert rate.percent_change is None
    assert rate.percentage_point_change == Decimal("0.50")


def test_missing_metric_value_is_reported_without_coercion():
    previous = _snapshot(_row("2024-01-01", exports=None))
    current = _snapshot(_row("2024-01-01", exports="25"))
    report = calculate_impacts(previous, current, "exports", series="abs")
    assert report.points == ()
    assert report.missing_values == (("2024-01-01", "abs"),)


def test_impacts_use_only_matching_periods_and_reverse_direction():
    previous = _snapshot(
        _row("2024-01-01", exports="100"),
        _row("2024-02-01", exports="200"),
    )
    current = _snapshot(
        _row("2024-01-01", exports="90"),
        _row("2024-03-01", exports="300"),
    )
    forward = calculate_impacts(previous, current, "exports", series="abs")
    reverse = calculate_impacts(current, previous, "exports", series="abs")
    assert [point.key for point in forward.points] == [("2024-01-01", "abs")]
    assert forward.points[0].absolute_change == Decimal("-10")
    assert forward.points[0].percent_change == Decimal("-10")
    assert forward.unmatched_previous == (("2024-02-01", "abs"),)
    assert forward.unmatched_current == (("2024-03-01", "abs"),)
    assert reverse.points[0].absolute_change == Decimal("10")
    assert reverse.points[0].percent_change == Decimal(100) * Decimal(10) / Decimal(90)
