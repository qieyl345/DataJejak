# DataJejak web

The Next.js interface provides official-source Overview, Dataset, Compare,
Impact, and Citation pages alongside a separate synthetic demo. Official
snapshot-backed values remain `unconfigured` until a read-only snapshot
service is connected; the web API does not serve the local SQLite baseline.
The demo demonstrates unit-valid matching-period impact summaries, stable
citations, and attributed, bounded CSV export. Demo fixtures are fictional
and isolated under `/api/demo`.

## Run locally

```powershell
npm ci
npx playwright install chromium # once per machine
npm run dev
```

## Checks

```powershell
npm run lint
npx tsc --noEmit
npm run test:e2e
npm run build
```

The demo needs no database credentials. No deployment is configured.
