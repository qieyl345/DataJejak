from __future__ import annotations

import csv
import io

import pytest

from datajejak.collector import EXPECTED_COLUMNS


@pytest.fixture
def csv_bytes():
    rows = []
    starts = {"abs": 1, "growth_mom": 2, "growth_yoy": 3}
    for series, start_month in starts.items():
        for month in range(start_month, 5):
            rows.append(
                {
                    "series": series,
                    "date": f"2024-{month:02d}-01",
                    "exports": "123.00",
                    "exports_domestic": "100",
                    "re_exports": "23.0",
                    "imports": "80",
                    "imports_retained": "57",
                    "total": "203.00",
                    "balance": "43.0",
                }
            )
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=EXPECTED_COLUMNS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return output.getvalue().encode()
