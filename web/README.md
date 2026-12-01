# DataJejak web

The Next.js interface provides official-source Overview, Dataset, and Compare
pages alongside a separate synthetic demo. The official web API reports
`unconfigured` until a read-only snapshot service is connected; it does not
serve the local SQLite baseline. Demo fixtures are fictional and isolated
under `/api/demo`.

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
