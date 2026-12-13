# DataJejak M5 decisions and evidence

## Project boundary

DataJejak is an independent project. It is not affiliated with, endorsed by,
or operated by the Department of Statistics Malaysia (DOSM). DOSM and
OpenDOSM remain the authoritative sources; this project records observed
snapshot differences and does not infer their causes.

## Dataset admission

The additional monthly datasets were checked against their OpenDOSM catalogue
pages and official CSVs on 2026-12-01 before being enabled:

No M0 assessment artifact was present in the checkout, so the recorded
admission evidence comes from these fresh source checks.

| Dataset | Official CSV | Catalogue / licence | Observed file evidence | Key and coverage |
| --- | --- | --- | --- | --- |
| `lfs_month` | [CSV](https://storage.dosm.gov.my/labour/lfs_month.csv) | [Catalogue](https://open.dosm.gov.my/data-catalogue/lfs_month) · CC BY 4.0 | 10,922 bytes; 201 data rows | `date` unique; no nulls or monthly gaps; data through 2026-09 |
| `ipi` | [CSV](https://storage.dosm.gov.my/ipi/ipi.csv) | [Catalogue](https://open.dosm.gov.my/data-catalogue/ipi) · CC BY 4.0 | 13,583 bytes; 410 data rows | `(date, series)` unique; no nulls or monthly gaps within each series; data through 2026-09 |

Both catalogues list DOSM as publisher, monthly frequency, CC BY 4.0, and a
next update date of 2026-12-11. The OpenDOSM API returned all 201 and 410 rows
respectively during the source check. `lfs_month` has columns `date`, `lf`,
`lf_employed`, `lf_unemployed`, `lf_outside`, `p_rate`, `ep_ratio`, and
`u_rate`. The four labour-force size columns are counts in thousands of
persons; the three rate columns are ratios as defined by the catalogue. DOSM
notes a methodology reference break between 2010 Census-aligned data through
2024 and 2020 Census-aligned data from 2025, and independently rounded
categories may not sum exactly to related totals.

`ipi` has columns `series`, `date`, `index`, and `index_sa`; its index is
2015=100, with `index_sa` seasonally adjusted. Series are `abs`, `growth_yoy`,
and `growth_mom`. Series begin at different historical months, so continuity
is checked within each series rather than across series. DOSM notes that the
most recent year may be revised.

`trade_headline` remains the original monthly trade baseline, collected from
the [official CSV](https://storage.dosm.gov.my/trade/trade_headline.csv) and
described by its [catalogue](https://open.dosm.gov.my/data-catalogue/trade_headline),
which identifies DOSM as publisher and CC BY 4.0 as its licence. Its declared
columns and series remain pinned in the collector registry.

The two new datasets use the OpenDOSM JSON endpoint with exact expected
columns, typed decimal normalization, key uniqueness, first-of-month dates,
and per-series monthly continuity checks. The verified requests ask for up to 500 `lfs_month` rows
and 1,000 `ipi` rows; each parser refuses a response that reaches its requested
limit, because it may be truncated. The collector also checks declared content length, a 5 MiB response
cap, empty responses, and malformed values before a write transaction.

## Rate limit and retries

OpenDOSM documents a limit of four requests per minute and can return HTTP
429. The collector spaces requests by at least 16 seconds within a process,
retries 429 responses up to three attempts, honors `Retry-After` (bounded to
five minutes), and applies bounded exponential backoff if that header is
unusable. `collect-all` runs datasets serially. The scheduled/manual GitHub
workflow uses a shared concurrency group so overlapping workflow runs do not
double-submit. The in-process gate is not a distributed limiter for unrelated
machines; independent local operators should not run collectors concurrently.

## Storage and query boundaries

- SQLite remains the local default, and its operational database stays under
  the Git-ignored `data/` directory.
- PostgreSQL collection uses `DATAJEJAK_WRITER_DATABASE_URL` and the optional
  `postgres` extra. PostgreSQL advisory transaction locks serialize runs per
  dataset; successful snapshots and run history share one transaction.
- The web server uses only `DATAJEJAK_READ_DATABASE_URL`. Migration 002
  defines `datajejak_reader` and `datajejak_collector` as non-login group
  roles with distinct grants; deployment must assign distinct login roles.
- The versioned snapshot API allow-lists registered dataset IDs, validates
  positive numeric snapshot IDs, parameterizes every SQL value, limits lists
  and rows, sets short query timeouts, disables caching, and rejects JSON
  responses larger than 1 MiB. Decimal values are stored and returned as
  strings. Migration 002 casts legacy PostgreSQL `NUMERIC` values to text
  while constructing row JSON to avoid JavaScript number precision loss.
- The currently implemented API provides snapshot listing and detail. The
  existing Overview, Dataset, Compare, Impact, and Citation official pages
  retain their explicit `unconfigured` state; no local SQLite data is exposed
  to the web app and no live values are claimed.

## Data interpretation and synthetic content

The M3/M4 demonstration is isolated from official datasets and is visibly
labelled `SYNTHETIC DEMO`. Its fictional `Paper Kite Studio` records are for
testing UI and calculations only; they are not DOSM observations. Collection
time is not publication time. Differences show only what changed between
captured responses; they do not establish why a source value changed.

## Assistance and attribution

GitHub Copilot assisted with code, tests, and draft documentation. The
official source metadata and measurements above were checked against the
linked DOSM/OpenDOSM catalogue and files; synthetic examples are explicitly
fictional. AI assistance did not create or verify official observations.
Dataset attribution and CC BY 4.0 links are shown in project metadata and
exports where applicable.

## Verification matrix

| Check | Result | Evidence / limitation |
| --- | --- | --- |
| Official `lfs_month` and `ipi` metadata, CSV sizes, row counts, and key checks | PASS | Source checks recorded above on 2026-12-01 |
| Python collector and comparison suite | PASS | `python -m pytest -q`; 34 tests passed, including missing-secret, missing-driver, and SQLite fixture preflight cases |
| Versioned read API input, SQL parameterization, precision, and response bounds | PASS | 5 focused API tests and full Playwright suite; no database credentials required |
| Web lint, TypeScript, full end-to-end suite, and production build | PASS | `npm run lint`, `npm run typecheck`, `npm run test:e2e` (10 passed), `npm run build` |
| Offline validation failures remaining | PASS | None in the final run |
| Live PostgreSQL migration, role membership, and API queries | NOT VERIFIED | No database credentials supplied; migrations were not applied |
| Daily GitHub scheduled collection | NOT VERIFIED | Recent schedules fail at required-secret preflight; no dataset fetch or database write occurs until the repository writer secret is configured |
| Vercel deployment and live Neon data | NOT VERIFIED | No deployment or production database configured |
