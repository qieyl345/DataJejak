---
name: "DataJejak"
description: "A cool-grey accession index for tracing official data and snapshot changes"
colors:
  index-paper: "#e9eef1"
  card-stock: "#f5f7f7"
  graphite-ink: "#172b38"
  muted-graphite: "#4d5d67"
  registration-rule: "#aab8c0"
  registration-rule-light: "#cbd4d9"
  cobalt-rule: "#236a9a"
  cobalt-deep: "#174e72"
  lime-tab: "#c5d66d"
  old-chart-rule: "#687780"
  warning: "#704900"
  negative: "#8c332b"
  positive: "#285d46"
  focus: "#8b4b00"
  hover-deep: "#0e3c5a"
  notice-stock: "#e3e8e7"
  disabled-stock: "#d7dfe3"
  demo-hover: "#dfe7ea"
  white: "#ffffff"
typography:
  display:
    fontFamily: "Arial, \"Segoe UI\", sans-serif"
    fontSize: "clamp(2.35rem, 5.5vw, 4.5rem)"
    fontWeight: 750
    lineHeight: 0.98
    letterSpacing: "-0.055em"
  headline:
    fontFamily: "Arial, \"Segoe UI\", sans-serif"
    fontSize: "clamp(1.35rem, 2.2vw, 1.8rem)"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Arial, \"Segoe UI\", sans-serif"
    fontSize: "1rem"
    fontWeight: 700
  body:
    fontFamily: "Arial, \"Segoe UI\", sans-serif"
    fontSize: "16px"
    lineHeight: 1.55
  compact:
    fontFamily: "Arial, \"Segoe UI\", sans-serif"
    fontSize: "0.88rem"
    lineHeight: 1.55
  support:
    fontFamily: "Arial, \"Segoe UI\", sans-serif"
    fontSize: "0.76rem"
    lineHeight: 1.55
  mono-support:
    fontFamily: "\"Cascadia Mono\", Consolas, monospace"
    fontSize: "0.78rem"
    fontFeature: "tabular-nums"
  label:
    fontFamily: "\"Cascadia Mono\", Consolas, monospace"
    fontSize: "0.68rem"
    fontWeight: 650
    letterSpacing: "0.07em"
  mono:
    fontFamily: "\"Cascadia Mono\", Consolas, monospace"
    fontSize: "0.72rem"
    fontFeature: "tabular-nums"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  nav-default:
    backgroundColor: "transparent"
    textColor: "{colors.graphite-ink}"
    typography: "{typography.body}"
    rounded: "0px"
    padding: "8px 13px"
    height: "42px"
  nav-active:
    backgroundColor: "{colors.graphite-ink}"
    textColor: "{colors.white}"
    typography: "{typography.body}"
    rounded: "0px"
    padding: "8px 13px"
    height: "42px"
  button-primary:
    backgroundColor: "{colors.cobalt-deep}"
    textColor: "{colors.white}"
    typography: "{typography.body}"
    rounded: "0px"
    padding: "8px 13px"
    height: "44px"
  field:
    backgroundColor: "{colors.card-stock}"
    textColor: "{colors.graphite-ink}"
    rounded: "0px"
    height: "44px"
  role-button:
    backgroundColor: "transparent"
    textColor: "{colors.graphite-ink}"
    typography: "{typography.compact}"
    rounded: "0px"
    padding: "7px 10px"
    height: "42px"
---

# Design System: DataJejak

## Overview

**Creative North Star: "The Accession Index"**

The shipped interface presents an accession ledger rather than a conventional dashboard. Cool-grey stock, graphite ink, cobalt rulework and charts, lime locator tabs, and a small circular pivot mark establish the archive index. Source records, snapshot IDs, capture dates, and aligned values remain visible before interpretation.

Official data and synthetic examples are operationally distinct. Official overview content reports source truth and explicitly shows when the web snapshot service is unconfigured. The demo is a clearly labelled fictional archive with a three-card fan, highlighted Earlier/Later role buttons, and a side-by-side earlier/later record dock.

**Key Characteristics:**
- Cool-grey index stock with graphite text and registration rules
- Cobalt in rulework, chart lines, links, and the earlier-record dock
- Lime in index tabs and the later-record dock
- A small circular cobalt pivot mark
- Monospace dates, IDs, keys, stamps, and tabular values

## Colors

The palette is cool and archival, with cobalt and lime locator roles plus amber, red, and green for unconfigured and change states.

### Primary
- **Cobalt Rule** (#236a9a): Links, chart rulework, earlier-record dock top rule, and the snapshot pivot mark.
- **Cobalt Deep** (#174e72): Primary actions and active demo navigation.

### Secondary
- **Lime Tab** (#c5d66d): Snapshot and record locator tabs, plus the later-record dock top rule.
- **Old Chart Rule** (#687780): Dashed prior-series chart line.

### Tertiary
- **Positive Green** (#285d46): Positive and restored change labels.
- **Negative Red** (#8c332b): Removed change labels.
- **Warning Amber** (#704900): Unconfigured and caution stamps.
- **Locator Focus** (#8b4b00): Keyboard focus outline.

### Neutral
- **Index Paper** (#e9eef1): Page background.
- **Card Stock** (#f5f7f7): Input fields and record cards.
- **Graphite Ink** (#172b38): Primary text, active states, and outer rules.
- **Muted Graphite** (#4d5d67): Secondary prose and metadata.
- **Registration Rule** (#aab8c0): Component boundaries and row rules.
- **Registration Rule Light** (#cbd4d9): Light table and card separators.
- **Notice Stock** (#e3e8e7): Warning notice surface.
- **Disabled Stock** (#d7dfe3): Disabled action fill.
- **Hover Deep** (#0e3c5a): Primary-action hover.
- **Demo Hover** (#dfe7ea): Demo-tab hover.
- **White** (#ffffff): Text on graphite and deep-cobalt active states.

### Named Rules
**The Source Separation Rule.** Official-record surfaces retain DOSM/source attribution and unconfigured truth; synthetic fixture surfaces use their own banner and `FICTIONAL` markers. Cobalt and lime locate records and do not imply official status.

## Typography

**Display Font:** Arial, "Segoe UI", sans-serif
**Body Font:** Arial, "Segoe UI", sans-serif
**Label/Mono Font:** "Cascadia Mono", Consolas, monospace

The system uses a sans/mono pairing. Sans serif carries narrative copy and controls; monospace carries traceable identifiers and tabular values.

### Hierarchy
- **Display** (750, clamp(2.35rem, 5.5vw, 4.5rem), line-height 0.98): Page titles.
- **Headline** (700, clamp(1.35rem, 2.2vw, 1.8rem), line-height 1.15): Section headings.
- **Title** (700, 1rem): Card and block titles.
- **Body** (400, 16px, line-height 1.55): Reading copy and controls.
- **Compact** (400–650, 0.88rem, line-height 1.55): Section helper copy, subtle helper copy, snapshot role buttons, demo banner copy, and footer labels.
- **Support** (400, 0.76rem): Snapshot-card descriptive copy.
- **Mono Support** (400–700, 0.78rem): Snapshot capture dates and compact value labels.
- **Label** (650, 0.68–0.72rem, 0.04–0.07em letter spacing, uppercase): Table headers, fields, stamps, and impact labels.
- **Mono** (500–700, 0.72rem): IDs, keys, values, and record codes.

### Named Rules
**The Traceability Type Rule.** Dates, snapshot IDs, keys, and values use monospace tabular figures. Narrative prose remains in the sans-serif face.

## Layout

The frame reserves up to 56px horizontal padding and 16px minimum on narrow screens. The site header uses a rule-backed grid, and content is capped at 1280px.

The official overview places the Dataset index before the unconfigured notice. Detail pages use a 1.55:0.75 split until 760px.

The snapshot form uses a three-card pivot fan, then docks two side-by-side selected-record cards with a 24px connector. At 760px and below, navigation becomes a two-column grid, dataset and history tables remain horizontally scrollable with explicit cues, and snapshot cards become a 83vw–360px horizontally snapping rail with no fan angle or offset.

## Elevation & Depth

Depth is flat and organizational. Rules, stock contrast, lime/cobalt top registers, and selected-state fills establish hierarchy. Snapshot cards alone use small hard shadows.

### Shadow Vocabulary
- **Snapshot Rest** (`box-shadow: 2px 3px 0 rgb(23 43 56 / 10%)`): Card separation in the archive fan.
- **Snapshot Selected** (`box-shadow: 3px 6px 0 rgb(23 43 56 / 16%)`): Selected cards lift from the fan.

### Named Rules
**The Flat Ledger Rule.** Borders and tonal contrast carry structure; only snapshot cards use hard offset shadows.

## Shapes

Controls, cards, tables, stamps, and notices are square-cornered. The desktop fan is formed through CSS variables: the left card uses `-4deg` around `50% 0`, the right card uses `4deg`, and the center card uses `0deg`. Card offsets are 8px, -5px, and 8px respectively. Selected cards retain a `-4px` lift and stronger hard shadow. Mobile resets every fan angle and offset to `0deg` and `0px`, leaving a horizontal scroll rail.

Borders are consistently one pixel except for 4–5px card top registers and the 14px circular pivot mark. There are no soft cards or pill controls.

## Components

### Buttons
- **Shape:** Square, 0px radius.
- **Primary:** Cobalt-deep background, white text, 44px minimum height, 8px 13px padding.
- **Hover:** #0e3c5a.
- **Focus:** 3px amber outline with 3px offset.
- **Disabled:** Registration-rule border, disabled-stock fill, muted text.
- **Role Button:** 42px 0.88rem control, 1px registration border, graphite selected fill and white text.

### Chips / Stamps
- **Style:** Inline border, monospace 0.7rem, 3px 7px padding, uppercase.
- **Record Tab:** Lime stock with graphite text.
- **Status:** Amber, green, or red according to meaning.

### Cards / Containers
- **Snapshot Card:** Card stock, lime top register, 16px padding, hard rest shadow, and transform-origin at `50% 0`.
- **Selected Snapshot:** Cobalt top rule, stronger hard shadow, and CSS-variable lift of `-4px` desktop or `-3px` mobile.
- **Selected-Record Dock:** Two card-stock cards with a 24px connector; earlier card has a cobalt top rule and later card has lime. Both show role, label, snapshot ID, and capture date.
- **Table:** Graphite top/bottom rule, muted monospace headers, 16px 12px cells.

### Inputs / Fields
- **Style:** 44px minimum height, 1px graphite border, card-stock fill, square corners.
- **Label:** Monospace, muted, uppercase, 0.72rem.
- **Disabled:** Registration-rule border and muted text.
- **Focus:** 3px amber outline with 3px offset.

### Navigation
- **Desktop:** Header grid, 42px text links, 4px gaps, right-aligned.
- **Active:** Graphite fill and white text.
- **Demo:** Cobalt border, deep-cobalt active fill.
- **Mobile:** Two-column grid below 760px.

### Snapshot Fan
- **Character:** A three-card pivoted fan whose 14px circular cobalt mark is centered above the deck.
- **Desktop Angles:** Left `-4deg`, center `0deg`, right `4deg`; offsets 8px, -5px, 8px.
- **Selection:** Earlier/Later role buttons set immutable IDs. Selected cards keep cobalt rulework and lift without changing their fan angle.
- **Dock:** The pair remains two-column beneath the fan and exposes role, label, ID, and capture date.
- **Mobile:** Angles and offsets reset to zero and cards scroll in a snap rail.

## Do's and Don'ts

### Do:
- **Do** lead the official overview with the Dataset index and source attribution.
- **Do** show an explicit unconfigured state after the official dataset index.
- **Do** label synthetic demo data as `SYNTHETIC DEMO` or `FICTIONAL`.
- **Do** use monospace for snapshot IDs, capture dates, keys, and values.
- **Do** show mobile table and fan scroll cues.
- **Do** preserve text labels for change meanings and role selection.
- **Do** use 44px primary targets and 42px snapshot-role targets.

### Don't:
- **Don't** present synthetic values as official observations.
- **Don't** move official source truth behind demo or loading copy.
- **Don't** infer why a source changed; keep change labels observational.
- **Don't** add rounded panels or soft ambient shadows.
- **Don't** expand lime or cobalt into broad background fields.
