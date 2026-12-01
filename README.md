# DataJejak: trade_headline snapshots and web interface

M1 is a Python collection/comparison foundation for DOSM's `trade_headline`
monthly trade-in-goods dataset. It creates a local SQLite baseline and a
successful-run history, validates source responses before persistence, and
includes a PostgreSQL/Neon schema migration for a later configured database.
The M1 milestone has no frontend, deployment, or live Neon connection.

## Verified source

- CSV: <https://storage.dosm.gov.my/trade/trade_headline.csv>
- Catalogue: <https://open.dosm.gov.my/data-catalogue/trade_headline>
- Columns: `series`, `date`, `exports`, `exports_domestic`, `re_exports`,
  `imports`, `imports_retained`, `total`, `balance`
- The catalogue defines three series (`abs`, `growth_yoy`, `growth_mom`),
  monthly dates on day 1, and RM amounts/rates. Its most recent two months
  are provisional and may be revised.

## Setup and commands

Python 3.11+ is required. SQLite collection uses the standard library;
PostgreSQL collection is optional.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[test]"
pytest
python -m datajejak.cli collect
python -m datajejak.cli collect --dataset lfs_month
python -m datajejak.cli collect --dataset ipi
python -m datajejak.cli collect-all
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

## M2 comparisons

`datajejak.comparison.compare_snapshots(previous, current, history=())`
classifies new periods, historical backfills, revised values, removals, and
restorations; it reports schema additions/removals independently. Pass older
snapshots (excluding `previous`) in `history` to identify restored keys.
Comparisons are deterministic and in-memory; they do not create or mutate
collection snapshots.

`calculate_impacts(previous, current, column, series=None)` returns per-key
changes only for matching `(date, series)` periods and separately identifies
unmatched periods. Level-series percent changes use the previous value as the
denominator; a zero baseline has undefined (`None`) percent change. Growth
series report percentage-point change instead of percent change. Nullable
values and metrics missing from either schema are reported, not coerced.

## M1/M2 limitations

The collector currently expects DOSM's three known series and one common
latest month. Comparisons are not persisted, and the engine does not configure
Neon, run migrations, or serve official web data. Successful collection runs
are recorded; rejected runs are surfaced on stderr but are not logged as
successful collection events.

## M3-M4 web interface

The Next.js app is in `web/`. Official-source Overview, Dataset, Compare,
Impact, and Citation routes retain an explicit `unconfigured` state until a
read-only snapshot service is connected. They do not read the local SQLite
baseline or substitute demo values. The separately labelled synthetic demo
demonstrates matching-period total or average changes, missing months,
direction reversals, stable citations, and bounded CSV comparisons. Rate
series are averaged in percentage points rather than summed. CSV exports
carry attribution and snapshot hashes and escape formula-like text.

```powershell
cd web
npm ci
npx playwright install chromium # once per machine
npm run dev
npm run lint
npm run typecheck
npm run test:e2e
npm run build
```

The synthetic demo works without database credentials. It is not a Vercel
deployment and does not configure Neon.

## M5: verified datasets, API, and operations

The registry now includes `trade_headline`, `lfs_month`, and `ipi`.
`trade_headline` uses the official full CSV; `lfs_month` and `ipi` use the
OpenDOSM API. The new API collectors validate exact fields, monthly key
continuity, null/key rules, decimal values, duplicate keys, content length,
response size, and the API's configured row limit before writing. OpenDOSM
requests are spaced by at least 16 seconds per process and retry HTTP 429 up to
three attempts while respecting `Retry-After`. A successful unchanged fetch
records a run without duplicating snapshot content.

For PostgreSQL collection, install the optional driver and configure the writer
connection outside the repository:

```powershell
python -m pip install -e ".[postgres]"
$env:DATAJEJAK_WRITER_DATABASE_URL = "<writer connection string>"
python -m datajejak.cli collect-all
```

Apply `migrations/001_initial.sql` and then
`migrations/002_multidataset_roles.sql` with a database administrator. The
migrations create non-login `datajejak_reader` and `datajejak_collector` group
roles; assign separate login principals to those groups. The web app reads only
with `DATAJEJAK_READ_DATABASE_URL`. Do not reuse the writer URL for the web app.
The versioned read API lists snapshots at
`/api/v1/datasets/{datasetId}/snapshots` and reads one at
`/api/v1/datasets/{datasetId}/snapshots/{snapshotId}`. List responses default
to 50 snapshots (maximum 100); detail responses default to 200 rows (maximum
500), preserve decimal values as strings, and are capped at 1 MiB. Both routes
are read-only and use parameterized SQL.

CI runs the Python suite, web lint/type-check, Playwright tests, and a
production build. The daily/manual collector workflow requires the GitHub
repository secret `DATAJEJAK_WRITER_DATABASE_URL`; it fails closed if absent
and serializes overlapping runs. Add the writer secret only after migrations
and least-privilege role membership have been configured. No secret values
belong in this repository.

See [docs/DECISIONS.md](docs/DECISIONS.md) for verified source evidence and
tradeoffs, and [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) for setup, workflow
configuration, and the current verification matrix. No Neon connection,
scheduled run, or Vercel deployment is claimed.
