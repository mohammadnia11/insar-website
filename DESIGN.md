---
name: SARV
description: Bilingual (English and Persian) marketing site for a satellite InSAR ground-motion company, styled as a printed deformation atlas.
colors:
  paper: "#ffffff"
  ink: "#0c1424"
  ink-2: "#37435a"
  ink-3: "#566177"
  rule: "#e1e5ec"
  rule-2: "#c7cfdb"
  wash: "#f3f5f9"
  night: "#0a101c"
  night-2: "#111a2c"
  night-3: "#1a2440"
  night-rule: "#27324c"
  night-ink: "#edf1f8"
  night-ink-2: "#aab4c8"
  lapis: "#1f3c98"
  lapis-deep: "#13286b"
  lapis-ink: "#0b1a48"
  lapis-light: "#4c74e8"
  lapis-tint: "#e9eefb"
  turquoise: "#0fa3a0"
  turquoise-deep: "#0a7a78"
  turquoise-tint: "#e3f5f4"
  saffron: "#f2a516"
  pomegranate: "#d3263a"
  pomegranate-deep: "#ab1b2d"
typography:
  display:
    fontFamily: "Archivo Variable, Archivo, system-ui, sans-serif"
    fontSize: "clamp(40px, 5.3vw, 74px)"
    fontWeight: 640
    lineHeight: 1.02
    letterSpacing: "-0.022em"
    fontVariation: "'wdth' 112"
  headline:
    fontFamily: "Archivo Variable, Archivo, system-ui, sans-serif"
    fontSize: "clamp(30px, 3.4vw, 48px)"
    fontWeight: 640
    lineHeight: 1.06
    letterSpacing: "-0.022em"
    fontVariation: "'wdth' 112"
  title:
    fontFamily: "Archivo Variable, Archivo, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 640
    lineHeight: 1.2
    letterSpacing: "-0.012em"
    fontVariation: "'wdth' 106"
  body:
    fontFamily: "Archivo Variable, Archivo, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.62
  body-fa:
    fontFamily: "Vazirmatn Variable, Vazirmatn, Tahoma, sans-serif"
    fontSize: "16.5px"
    fontWeight: 400
    lineHeight: 1.9
  headline-fa:
    fontFamily: "Vazirmatn Variable, Vazirmatn, Tahoma, sans-serif"
    fontSize: "clamp(28px, 3vw, 42px)"
    fontWeight: 760
    lineHeight: 1.4
    letterSpacing: "0"
  label:
    fontFamily: "Archivo Variable, Archivo, system-ui, sans-serif"
    fontSize: "14.5px"
    fontWeight: 600
    lineHeight: 1.4
  value-mono:
    fontFamily: "Martian Mono Variable, ui-monospace, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
    fontVariation: "'wdth' 87.5"
rounded:
  sm: "3px"
  md: "6px"
  lg: "12px"
  pill: "999px"
spacing:
  gutter: "max(5vw, 16px)"
  wrap: "1240px"
  band: "clamp(64px, 8vw, 120px)"
  head-gap: "clamp(36px, 5vw, 64px)"
components:
  button-primary:
    backgroundColor: "{colors.lapis}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "0 22px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.lapis-deep}"
  button-light:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 22px"
    height: "48px"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "0 22px"
    height: "48px"
  button-ink-hover:
    backgroundColor: "{colors.lapis-ink}"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "11px 14px"
    height: "48px"
  chip:
    backgroundColor: "{colors.wash}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  placeholder-chip:
    backgroundColor: "{colors.saffron}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 0.22em"
---

# Design System: SARV

## Overview

**Creative North Star: "The Deformation Atlas"**

Every section is a plate from a printed ground-motion atlas: a map or diagram with its collar,
legend and scale, set on white paper or on a night plate. The site sells measurement, so the
pictures are measurements: velocity maps, interferogram fringes, cross-sections, time series.
Each visual is built from code (SVG at build time, canvas in the browser) and labelled as
synthetic until real project data replaces it.

The voice is calm engineering authority for asset owners and geotechnical engineers: exact
numbers with their uncertainty, no hype, no stock photography. Colour comes from two places that
happen to agree: Persian tilework (lapis, turquoise, saffron, pomegranate) and the diverging ramp
of a velocity map, where blue is stable and red is moving.

The page alternates full-width bands, each with its own shape rather than a repeated card grid:
night hero plate, white index, lapis explainer, wash estimator, night process route, turquoise
call to action. English is the root locale. A complete Persian version mirrors every layout
right to left; it is switched off for now (`SITE.persian`) but kept in sync.

**Key Characteristics:**
- Full-bleed bands in a deliberate rhythm (night, white, lapis, wash, turquoise), never two dark bands in a row.
- Data plates as the imagery: maps, fringes, profiles and charts drawn in code.
- Archivo set expanded (112% width) for titles, normal width for text; Vazirmatn for Persian.
- Martian Mono only for measured values, units, coordinates and IDs.
- Uncertainty shown next to numbers; demo data labelled as synthetic.

## Colors

White paper and night plates carry the page; lapis fields lead, turquoise supports, saffron marks
attention, pomegranate marks what moves.

### Primary
- **Lapis** (#1f3c98): primary buttons, links, focus ring on light, range and checkbox accents.
- **Lapis Deep** (#13286b): lapis bands (the "How it works" explainer), primary button hover.
- **Lapis Ink** (#0b1a48) and **Lapis Light** (#4c74e8): text on lapis tint, highlights on dark.

### Secondary
- **Turquoise** (#0fa3a0): the final call-to-action band, tick bullets, positive verdicts.
- **Turquoise Deep** (#0a7a78): turquoise text on white where contrast needs it.

### Tertiary
- **Saffron** (#f2a516): placeholder chips, note dots, focus ring on dark surfaces, text selection.
- **Pomegranate** (#d3263a): subsidence, alerts, the "moving" end of every velocity ramp.

### Neutral
- **Paper** (#ffffff) and **Wash** (#f3f5f9): light surfaces; wash marks interactive bands.
- **Ink** (#0c1424), **Ink 2** (#37435a), **Ink 3** (#566177): text, secondary text, captions.
- **Rule** (#e1e5ec) and **Rule 2** (#c7cfdb): hairlines and input borders.
- **Night** (#0a101c) through **Night 3** (#1a2440), **Night Rule** (#27324c): map plates and dark bands.
- **Night Ink** (#edf1f8) and **Night Ink 2** (#aab4c8): text on night.

### Named Rules
**The Ramp Rule.** Blue to turquoise means stable, saffron means watch, pomegranate means
moving. Never use pomegranate for decoration or for a call to action.

**The Sector Key Rule.** The industries cross-section is a 3D block diagram (oblique: the ground top recedes by (24, -30), lit from the upper left; buildings, houses, bridge and train are boxes; measured points spread over the depth) drawn as a grey line plate until a sector is chosen;
colour is the selection. The chosen stretch develops into full colour (coloured strata under a soft-edged
mask, objects in their own colours), the satellite flies along its dotted orbit to look sideways at it,
a turquoise radar beam follows the terrain, the ground line and zone bar take the sector colour, and
the measured points pop in on the velocity ramp with a tag on the fastest one. Government and research
uses a wide swath over the whole plate, all points and every zone bar. A mouse over a stretch gives
a 40% glimpse of its colour. Each sector owns one colour, used for its selected tab, its ground line,
its zone bar and the accents of its panel: rail lapis (#1f3c98), water turquoise deep (#0a7a78),
cities #3a5fd6, dams #17709b, mining saffron (#f2a516, ink text), energy persimmon (#c4501b),
property aubergine (#7a3fa0), government ink. Unselected tabs stay white with grey icons.

**The Saffron Means Unfinished Rule.** Saffron highlight with an underline belongs only to
`[[placeholder]]` chips while `draft` is true; do not reuse that treatment for emphasis.

## Typography

**Display and body (Latin):** Archivo Variable with a width axis. Titles at 112% width give the
atlas collar feel; body copy stays at 100%.
**Persian:** Vazirmatn Variable, heavier (760) for headings with taller line height (1.4), body
at 16.5px with 1.9 line height. No negative tracking in Persian.
**Values:** Martian Mono Variable at 87.5% width, 13px, for numbers with units, coordinates,
IDs and axis labels. Never for sentences.
**Brand only:** Noto Kufi Arabic is loaded only on the brand page for the Persian wordmark.

### Hierarchy
- **Display** (640, clamp 40–74px, 1.02, −0.022em): one per page, in the opening plate.
- **Headline** (640, clamp 30–48px, 1.06): section titles, balanced wrapping.
- **Title** (640, 21px, 1.2, 106% width): item and card titles.
- **Lead** (17–19.5px, Ink 2, max 60ch): the paragraph beside a section title.
- **Body** (400, 17px, 1.62).
- **Label** (600, 14.5px, Ink 2): form labels; hints at 14px Ink 3.

## Layout

Content sits in a 1240px wrap with gutters of max(5vw, 16px). Bands pad vertically by
clamp(64px, 8vw, 120px). Section heads use a two-column grid (title 1.05fr, lead 1fr, 64px gap)
that collapses to one column below 860px. Wide diagrams (the radar explainer) keep a minimum
width of 760px and scroll horizontally on phones instead of shrinking past legibility. All
spacing uses logical properties (`inset-inline`, `padding-inline-end`) so the Persian pages
mirror without overrides; directional icons flip with `scaleX(-1)` under `[dir='rtl']`.

## Elevation & Depth

Mostly flat: depth comes from tonal bands (paper, wash, night, lapis) and hairline rules.

**Shadow Vocabulary**
- `0 1px 2px rgb(12 20 36 / 0.06), 0 12px 32px -12px rgb(12 20 36 / 0.22)`: the one lifted
  surface style, for floating panels such as the portal mock and estimator results.
- `0 1px 2px rgb(12 20 36 / 0.1), 0 0 0 1px #e1e5ec`: the selected option in a segmented control.

## Shapes

Small, consistent radii: 3px for chips inside text and focus outlines, 6px for buttons and
inputs, 12px for panels, photos and plates, 999px for status chips. Bullets are 10px squares
rotated 45° (turquoise). Placeholder frames (client logos, team photos) use a 1.5px dashed
Rule 2 border so they read as "to be supplied".

## Components

**Buttons.** Confident and plain. 48px high (40px small), 6px radius, 620 weight at 104% width.
Variants: primary (lapis), light (white on dark bands), ink, and ghost (current colour border).
Hover darkens one step; active nudges down 1px. Focus is a 3px lapis outline, saffron on dark.

**Inputs and selects.** 48px, 1.5px Rule 2 border, 6px radius; hover darkens the border to
Ink 3; focus turns it lapis with a 3px lapis halo at 22%. Unit suffixes sit inside the field at
the inline end. Custom select arrow flips side in RTL.

**Segmented control.** Radio group in a wash track with 9px radius; the checked option becomes a
white tile with a hairline and soft shadow.

**Range.** 6px track filled in lapis up to the value (fill runs right to left in RTL), 22px white
thumb with a lapis ring.

**Chips.** Pills on wash with a hairline for tags and filters.

**Signature: map plates.** Night panels with a legend, scale bar and caption. Types: velocity
point clouds, interferogram fringes with decorrelation patches, cross-sections, profiles, and a
before/after comparison slider (raw points versus building damage categories).

**Signature: feasibility estimator.** Form on wash beside a night results panel: verdict,
recommended data, method, first-results window, update cadence, and a canvas preview of point
density for one square kilometre.

## Do's and Don'ts

### Do:
- **Do** show a measured value with its unit and, where it matters, its uncertainty.
- **Do** label synthetic or illustrative visuals as such in a caption.
- **Do** keep the band rhythm: never place two night bands next to each other.
- **Do** keep `fa.ts` in step with `en.ts`, and check the Persian layout in RTL whenever it is switched on.
- **Do** keep Martian Mono for values and Archivo or Vazirmatn for language.

### Don't:
- **Don't** use stock photography, gradient text, emoji icons or decorative glows.
- **Don't** add eyebrow labels or 01/02/03 numbering above section titles.
- **Don't** build sections as repeated identical card grids; give each band its own shape.
- **Don't** use pomegranate for anything but movement, risk or alerts.
- **Don't** name competitors on the page; compare against "common practice".
- **Don't** show a form as sent unless the endpoint actually accepted it.
