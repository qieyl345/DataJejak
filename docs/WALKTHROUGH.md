# DataJejak M5 setup and walkthrough

DataJejak is an independent, non-endorsed project for retaining and comparing
observed monthly data snapshots from DOSM/OpenDOSM. Its output describes
differences between snapshots; it does not infer a cause. Detection time is
not publication time.

## Local offline setup

Requirements: Python 3.11+, Node.js 20.9+, and npm.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[test]"
python -m pytest -q

Push-Location web
npm ci
npx playwright install chromium
npm run lint
npm run typecheck
npm run test:e2e
npm run build
Pop-Location
```

The web demo and its fictional `Paper Kite Studio` snapshots work without a
database. Every demo route is labelled `SYNTHETIC DEMO`; those records never
enter the official dataset registry or collector.

## Collector and storage

Local collection defaults to the ignored SQLite database
`data/datajejak.sqlite3`:

```powershell
python -m datajejak.cli collect --dataset trade_headline
python -m datajejak.cli collect --dataset lfs_month
python -m datajejak.cli collect --dataset ipi
python -m datajejak.cli collect-all
python -m datajejak.cli status --dataset ipi
```

For PostgreSQL, install the optional driver:

```powershell
python -m pip install -e ".[postgres]"
```

An administrator applies `migrations/001_initial.sql` followed by
`migrations/002_multidataset_roles.sql`. Create distinct login principals and
grant the non-login groups to them:

```sql
GRANT datajejak_collector TO datajejak_ci_login;
GRANT datajejak_reader TO datajejak_web_login;
```

Provide the corresponding connection strings only through the target
environment:

| Variable | Consumer | Permission |
| --- | --- | --- |
| `DATAJEJAK_WRITER_DATABASE_URL` | Local collector or scheduled GitHub Action | Member of `datajejak_collector`; never set in the web deployment |
| `DATAJEJAK_READ_DATABASE_URL` | Next.js server API | Member of `datajejak_reader`; SELECT-only |

Use the provider's pooled PostgreSQL connection for app traffic where
available. Do not paste credentials into source, issue comments, command
arguments, or chat. Keep local credentials in an ignored environment file or
process environment. The GitHub workflow reads only the repository secret
named `DATAJEJAK_WRITER_DATABASE_URL`; it checks that the secret exists before
running and never falls back to local SQLite. The repository currently has a
secret configured under this name; its value is not read or displayed here.

The workflow first checks that the secret is non-empty using a shell check, so
that a missing secret produces actionable repository Settings guidance even
from a clean checkout. It then installs the package and PostgreSQL extra before
calling `python -m datajejak.cli check-writer-config` to validate the URL
scheme. Neither check displays the supplied value or creates a local SQLite
database. These checks do not test network access or credential validity.

## Read-only snapshot API

When `DATAJEJAK_READ_DATABASE_URL` is configured with the migrated schema and
reader role, the Next.js server exposes:

```text
GET /api/v1/datasets/{datasetId}/snapshots?limit=50
GET /api/v1/datasets/{datasetId}/snapshots/{snapshotId}?limit=200
```

Registered datasets only: `trade_headline`, `lfs_month`, and `ipi`. List
limits are 1–100; detail row limits are 1–500. Responses are `no-store`,
parameterized, and capped at 1 MiB. Decimal observations are JSON strings, not JavaScript floating-point values.
The response includes a `hasMore` or `hasMoreRows` flag to signal truncation.
The current API returns only the newest first slice; it does not yet expose a
cursor or offset for retrieving subsequent slices.

With no read URL, valid official snapshot requests return an explicit
`unconfigured` 503. Invalid datasets and identifiers are rejected before
database access. The existing official product pages are also intentionally
unconfigured; the new endpoints do not imply that official values are
available in the UI.

## CI and scheduled collection

`.github/workflows/ci.yml` runs Python tests, web lint and type-check, Playwright
end-to-end tests, and a production build on pull requests and pushes to
`main`. The CI workflow requests only repository-content read permission.

`.github/workflows/collect.yml` runs daily at 02:17 UTC and supports
`workflow_dispatch`. Before enabling it, apply both migrations, create separate
writer and reader logins, and add the writer URL as the repository secret
`DATAJEJAK_WRITER_DATABASE_URL`. The collector uses serial dataset processing,
a 16-second per-process OpenDOSM request gate, bounded 429 retries, and a
workflow concurrency group. The secret value is never part of a workflow
file. Recent scheduled runs have failed at the required-secret preflight, so
no source fetch or database write has been attempted.

## Secure Vercel setup (not yet configured)

To make the official web app live after the database is ready:

1. Import the private `qieyl345/DataJejak` repository in the user's Vercel
   account and set the project root directory to `web/`; retain the existing
   Next.js build settings (`npm ci`, `npm run build`).
2. Set `DATAJEJAK_READ_DATABASE_URL` only in the Vercel server environment,
   using a pooled connection string for a login role that is a member of
   `datajejak_reader`. Do not add `DATAJEJAK_WRITER_DATABASE_URL` to Vercel.
3. Keep preview and production environment values separate. Use a reader-only
   principal and the intended database branch for each environment.
4. Deploy only after the migration and role membership are verified; then
   check the `/api/v1/datasets/.../snapshots` endpoints. The official pages
   intentionally remain `unconfigured` until a later UI/API integration
   milestone; they must never fall back to synthetic data.

No Vercel project or environment variables are configured, and no deployment
has been performed. Never paste connection strings into chat or commit them.

## Architecture

The diagram shows intended code boundaries, not a deployed system:

```mermaid
flowchart LR
  dosm["DOSM CSV"] --> collector["Python collector"]
  api["OpenDOSM API"] --> collector
  collector --> sqlite["Local SQLite (ignored)"]
  collector --> writer["PostgreSQL collector role"]
  schedule["GitHub daily/manual workflow"] --> collector
  writer --> db[("PostgreSQL snapshots, rows, run history")]
  db --> reader["Next.js read-only route handler"]
  reader --> ui["Official API clients / future UI integration"]
  demo["Synthetic fixture data"] --> demoUI["Separate labelled demo UI"]
```

No live database, role grant, GitHub scheduled run, or Vercel deployment is
represented by this diagram. A fresh desktop/mobile screenshot is not included
because M5 has no live official UI connection; the existing demo remains
available locally and explicitly synthetic.

## Evidence and status

| Area | Status | Evidence |
| --- | --- | --- |
| `lfs_month` and `ipi` source, licence, cadence, CSV sizes, key uniqueness | PASS | DOSM/OpenDOSM catalogue, API, and CSV checks recorded in [DECISIONS.md](DECISIONS.md) |
| Python tests | PASS | `python -m pytest -q`; 34 passed |
| Read API parameterization, validation, decimal-safe representation, bounds | PASS | 5 focused tests and full suite; no database connection required |
| Web lint and type-check | PASS | `npm run lint`; `npm run typecheck` |
| Full Playwright E2E suite | PASS | `npm run test:e2e`; 10 passed |
| Production build | PASS | `npm run build` |
| Offline validation failures remaining | PASS | None in the final run |
| Live PostgreSQL migration, role membership, and read queries | NOT VERIFIED | No database credentials supplied |
| Scheduled GitHub collection | NOT VERIFIED | Recent runs stop at secret preflight; repository writer secret and first successful collection are absent |
| Vercel deployment | NOT VERIFIED | No deployment configured |

## Limitations

- `DATAJEJAK_READ_DATABASE_URL` and `DATAJEJAK_WRITER_DATABASE_URL` are
  implementation hooks only; neither has been configured or verified against a
  live database.
- The reader API currently lists and returns bounded snapshot records. It
  does not yet back the Overview, comparison, impact, citation, or export
  pages.
- Request spacing is process-local; only the scheduled GitHub workflow has a
  cross-run concurrency guard.
- The collector refuses responses that hit the requested row limit, but a
  provider-side truncation below that limit without a mismatched content
  length cannot be independently ruled out by the generic API protocol.
- DOSM values may be revised, especially recent provisional months. A detected
  difference records an observation, not the time DOSM published a revision
  or the reason for it.
- The demo's fictional values are not estimates, official statistics, or
  suitable for substantive analysis.
