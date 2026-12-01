---
version: 1
slug: "web-src-app-page-tsx"
primary_target: "web/src/app/page.tsx"
related_targets: ["web/src/app/datasets/trade_headline/page.tsx","web/src/app/compare/page.tsx","web/src/app/demo/page.tsx"]
---

## Scope and mode

Operate: the Overview, Dataset, Compare, and isolated Demo routes help a reader locate a source record, identify a saved version, and inspect aligned differences.

## Visitor and task

For students, researchers, and analysts reproducing a figure: start at the official dataset index, open its source record, then choose two saved snapshots and compare values.

## Proof and content

Use the DOSM `trade_headline` record and attribution on official routes. Until a read-only snapshot service is configured, show the official values and history as unavailable. The Demo route uses fictional names and synthetic snapshots to demonstrate comparison; it is visibly marked and never shares official data.

## Constraints

No login, no causal explanations for changes, keyboard-operable controls, text labels beyond color, and a usable 360px viewport. Keep wide tables internally scrollable with an explicit small-screen cue.

## Direction and memorable moment

Archive Index, continued as the assigned direction rather than a user-selected choice. Treat versions as immutable records: an accessible fan of snapshot cards sets an earlier/later pair that docks above the comparison chart and table.

## Unresolved

The official web snapshot service remains unconfigured. Preserve the honest unavailable state until a read-only data source is connected.
