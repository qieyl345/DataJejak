# Product

<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
Students, researchers, and analysts who need to reproduce a figure they used
earlier.

## Product Purpose
DataJejak helps readers inspect official datasets and compare saved versions
so they can understand which values changed and reproduce an earlier figure.

## Positioning
DataJejak presents source attribution and snapshot-to-snapshot differences
without changing the official data or claiming why a change occurred.

## Operating Context
Readers revisit data used in assignments, research, analysis, or reports.
They need to locate a dataset, identify the snapshot used before, and compare
it with another snapshot.

## Capabilities and Constraints
- M1 collects DOSM's monthly `trade_headline` dataset and records local
  snapshots and successful runs.
- M2 compares snapshots and identifies new periods, historical backfills,
  revisions, removals, restorations, schema changes, and numeric impacts.
- M3 provides Overview, Dataset, Compare, and a separately isolated Demo mode.
- M4 adds unit-valid impact summaries, stable snapshot citations, and bounded
  comparison CSV export to the synthetic demo; official routes remain
  unavailable until a read-only snapshot service is connected.
- The requested API is read-only and requires no login.
- No Neon credentials are configured. Real-data UI must report unavailable or
  unconfigured data rather than inventing live values.
- Demo data is synthetic, fictional, and must never be mixed with official
  data; every demo screen is labelled `SYNTHETIC DEMO`.
- Preserve source attribution and avoid causal claims about observed changes.
- The approved implementation stack is Next.js, strict TypeScript, Recharts,
  and Tailwind CSS.

## Brand Commitments
Use the DataJejak name only. The user confirmed that no existing logo, palette,
or other brand assets are known.

## Evidence on Hand
The official DOSM CSV and catalogue are the source of truth for
`trade_headline`. No configured live database or customer proof is available.
Do not present synthetic data as an official observation.

## Product Principles
- Make every figure traceable to a named source and selected snapshot.
- Separate observed change from explanations or causal claims.
- Keep synthetic examples unmistakably separate from official data.
- Report unavailable data and missing periods explicitly.

## Accessibility & Inclusion
M3/M4 must support keyboard interaction, remain usable at 360px viewport
width, and label changes with text in addition to color.
