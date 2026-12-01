# DataJejak M1: trade_headline collector

M1 is a Python collection/comparison foundation for DOSM's `trade_headline`
monthly trade-in-goods dataset. It creates a local SQLite baseline and a
successful-run history, validates source responses before persistence, and
includes a PostgreSQL/Neon schema migration for a later configured database.
There is no frontend, deployment, GitHub repository, or live Neon connection
in this milestone.

## Verified source

- CSV: <https://storage.dosm.gov.my/trade/trade_headline.csv>
- Catalogue: <https://open.dosm.gov.my/data-catalogue/trade_headline>
- Columns: `series`, `date`, `exports`, `exports_domestic`, `re_exports`,
  `imports`, `imports_retained`, `total`, `balance`
- The catalogue defines three series (`abs`, `growth_yoy`, `growth_mom`),
  monthly dates on day 1, and RM amounts/rates. Its most recent two months
  are provisional and may be revised.

## Setup and commands

Python 3.11+ is required. The collector uses only the standard library.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[test]"
pytest
python -m datajejak.cli collect
python -m datajejak.cli status
```

By default, the SQLite baseline is `data/datajejak.sqlite3`; override it with
`--db <path>` or `DATAJEJAK_DB`. The database and advisory lock file are
created on demand. A successful unchanged fetch adds a run-history record
without duplicating the content-addressed snapshot.

## Safety and representation

- The response is checked for an empty body, declared byte-length mismatch,
  exact column set, malformed rows, valid first-of-month dates, all three
  series, consecutive monthly observations, and a shared latest month.
- `(date, series)` is unique. Numeric fields are parsed as `Decimal`, stored
  in canonical text locally (and `NUMERIC` in PostgreSQL), and null remains
  distinct from zero.
- SHA-256 covers sorted column names and normalized, sorted rows, so row
  order and equivalent decimal spellings do not change the digest.
- A cross-process advisory file lock serializes local writes. Snapshot rows
  and success history are committed in one SQLite transaction. Existing
  observations may be revised or extended, but no successful snapshot may
  remove a key from the previous snapshot.
- Failed or invalid downloads never reach the write transaction. There is no
  destructive cleanup path.

The local store is the M1 baseline implementation. `migrations/001_initial.sql`
defines the equivalent Postgres tables and numeric columns; it was not run
because no `DATABASE_URL` was supplied. No credentials are needed to run the
local collector.

## M1 limitations

The collector currently expects DOSM's three known series and one common
latest month. It does not configure Neon, run migrations, export web-ready
data, or include the approved Next.js/Recharts frontend or CI/Vercel setup.
`compare_rows` is the row-level comparison primitive; user-facing revision
interpretation is outside M1. Successful runs are recorded; rejected runs
are surfaced on stderr but are not stored as successful collection events.
