---
version: 1
slug: "web-src-app-page-tsx"
primary_target: "web/src/app/page.tsx"
related_targets: ["web/src/app/datasets/trade_headline/page.tsx","web/src/app/compare/page.tsx","web/src/app/impact/page.tsx","web/src/app/citation/page.tsx","web/src/app/demo/page.tsx","web/src/app/demo/impact/page.tsx","web/src/app/demo/citation/page.tsx"]
---

## Scope and mode

Operate: Overview, Dataset, Compare, Impact, Citation, and isolated Demo routes help a reader locate a source record, identify a saved version, inspect aligned differences, and reproduce a reference.

## Visitor and task

For students, researchers, and analysts reproducing a figure: start at the official dataset index, open its source record, choose two saved snapshots, calculate only unit-valid differences across matching periods, and cite the exact captured content.

## Proof and content

Use the DOSM `trade_headline` record and attribution on official routes. Until a read-only snapshot service is configured, show official values, impacts, and citations as unavailable. The Demo routes use fictional names and synthetic snapshots to demonstrate comparisons, period impacts, citations, and export; every screen is visibly marked and never shares official data.

## Constraints

No login, no causal explanations for changes, keyboard-operable controls, text labels beyond color, and a usable 360px viewport. Calculate only on matching periods, make missing periods explicit, restrict aggregations to valid units, bound CSV exports, and escape formula-like text. Keep wide tables internally scrollable with an explicit small-screen cue.

## Direction and memorable moment

Archive Index, continued from M3 without changing its visual world. Treat versions as immutable records: an accessible fan of snapshot cards sets an earlier/later pair; impact, citation, and export tools carry those exact snapshot identities forward.

## Unresolved

The official web snapshot service remains unconfigured. Preserve the honest unavailable state until a read-only data source is connected.
