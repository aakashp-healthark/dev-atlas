---
name: Dev Atlas
description: Each lesson set like a living standards document, with a live figure where the diagram would be.
colors:
  paper: "#ffffff"
  paper-2: "#f5f6f7"
  ink: "#15171c"
  ink-2: "#3b3f47"
  muted: "#5b6069"
  faint: "#6f747d"
  rule: "#15171c"
  hair: "#e3e5e9"
  hair-2: "#c9ccd2"
  accent: "#1d4ed8"
  accent-hover: "#1e40af"
  accent-soft: "#e6ecfb"
  on-accent: "#ffffff"
  error: "#b4271f"
  error-soft: "#fbecea"
  good: "#1b6e3f"
  good-soft: "#e5f2ea"
  warn: "#7f5300"
  warn-soft: "#faf1dc"
  part-1: "#0f6b5c"
  part-2: "#5a3e9e"
  part-3: "#8b2b67"
  part-4: "#7a5a00"
  part-5: "#8a3b12"
  part-6: "#44617b"
  paper-dark: "#111317"
  paper-2-dark: "#181b20"
  ink-dark: "#e8e9ec"
  ink-2-dark: "#c3c6cc"
  muted-dark: "#a2a7b0"
  faint-dark: "#8f949d"
  rule-dark: "#e8e9ec"
  hair-dark: "#2a2e35"
  hair-2-dark: "#3f444d"
  accent-dark: "#86a6ff"
  accent-hover-dark: "#adc3ff"
  accent-soft-dark: "#1b2440"
  on-accent-dark: "#0b1020"
  error-dark: "#ff7d6e"
  error-soft-dark: "#3a1c19"
  good-dark: "#6fd39a"
  good-soft-dark: "#15291e"
  warn-dark: "#e9b44c"
  warn-soft-dark: "#2d2412"
  part-1-dark: "#4fc1a8"
  part-2-dark: "#b49cf0"
  part-3-dark: "#e58cc2"
  part-4-dark: "#e0b54a"
  part-5-dark: "#f09a6b"
  part-6-dark: "#9db8cf"
typography:
  display:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif Pro', Georgia, serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif Pro', Georgia, serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  title:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif Pro', Georgia, serif"
    fontSize: "1.6rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  section:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif Pro', Georgia, serif"
    fontSize: "1.35rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif Pro', Georgia, serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.6
  body-small:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif Pro', Georgia, serif"
    fontSize: "0.94rem"
    fontWeight: 400
    lineHeight: 1.6
  numeral:
    fontFamily: "'JetBrains Mono Variable', ui-monospace, 'Cascadia Code', 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "0.85rem"
    fontWeight: 600
    letterSpacing: "0em"
  control:
    fontFamily: "'JetBrains Mono Variable', ui-monospace, 'Cascadia Code', 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "0.8rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "'JetBrains Mono Variable', ui-monospace, 'Cascadia Code', 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.6
  fine:
    fontFamily: "'JetBrains Mono Variable', ui-monospace, 'Cascadia Code', 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "0.72rem"
    fontWeight: 400
    lineHeight: 1.6
  data:
    fontFamily: "'JetBrains Mono Variable', ui-monospace, 'Cascadia Code', 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "1.3rem"
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: "tnum"
rounded:
  none: "0"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  gutter: "32px"
  section: "48px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "8px 14px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.on-accent}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "8px 14px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
  button-quiet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.accent}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "6px 12px"
    height: "36px"
  option-row:
    backgroundColor: "transparent"
    textColor: "{colors.accent}"
    typography: "{typography.control}"
    padding: "8px 0"
    height: "40px"
  input-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "6px 8px"
    height: "36px"
  running-head:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    padding: "0 32px"
    height: "40px"
  running-foot:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    padding: "0 32px"
    height: "38px"
---

# Design System: Dev Atlas

## Overview

**Creative North Star: "Request for Comments"**

Every lesson is set like a living standards document: a mono header block (Category, Prerequisites, Lesson, Status), a centred serif title, numbered sections, a running head and a running foot, a contents tree with dotted leaders, and a live figure where an RFC would put its ASCII diagram. The figure is the point. It runs the lesson's tested model in simulated time, and the step's two or three sentences say what to watch.

The page is paper and ink. Regions are separated by space and single rules, never by boxes, fills or shadows. Two faces divide the work: a serif with optical sizes for everything a person reads, a fixed-pitch face for everything a person counts or looks up (numbers, data, captions, running heads, controls). Colour is functional and rationed: one blue for what you can press or pull, one red for errors and rejections, one ink per part of the subject for its numbers and its figure's level.

Density sits between a reference document and a lab notebook: tight mono metadata, generous serif reading text, the figure given the widest column. It refuses the category default of rounded cards, chips, pill tabs and a grey sidebar app (decision record: `docs/decisions/0005-redesign-live-figure.md`).

**Key Characteristics:**
- White paper (dark: ink-black paper, its own values, not an inversion), near-black ink, two hairline greys.
- Source Serif 4 for reading, JetBrains Mono for numbering, data, captions, controls and running heads.
- Outline numbering on every heading: part 5, lesson 5.2, step 5.2.3, In depth 5.2.3.1.
- Square everything: radius 0, no shadows, 1px rules only.
- One live figure per lesson with a fixed anatomy (stage, playbar, caption, readouts, settings, table).

## Colors

A monochrome document palette with three rationed signals: pressable blue, error red, and the part's own ink. All values live in `src/styles/tokens.css`; dark values are set twice there (for `prefers-color-scheme: dark` without a stored choice, and for `[data-theme='dark']`).

### Primary
- **Press Blue** (`accent`; hover `accent-hover`; dark `accent-dark`): only on things the reader can press or pull: links, Next, predict options and presets, Go deeper, Play/Replay text, the scrubber thumb, the contents button, focus rings (2px outline, 3px offset, `src/styles/global.css`), the skip link, and the hovered mark and crosshair in the chart. `accent-soft` is the text-selection fill only.

### Secondary
- **Rejection Red** (`error`; dark `error-dark`): errors and rejected requests only: the × marks and dashed return wire in the figure (`--viz-rejected`), a non-zero Rejected readout, `429 Too Many Requests` in the last response, a wrong predict option, a "Watch out" note's label, an error page title. `error-soft` is reserved and rarely used.

### Tertiary
- **Part Inks** (`part-1` to `part-6`, each with a `-dark` value): one ink per part of a subject, applied as `--part` on the shell by `partInk()` in `src/app/numbering.ts` (parts beyond six wrap). The part ink draws the step and section numbers, the current part and lesson number in the contents, the contents' step hairline, the limiter's node outline, its level cells and the chart's level line, the selected preset's mark, and the hairline beside highlighted HTTP headers. It is never a fill behind text.
- **Status inks** (`good`, `warn` with soft pairs): status words only. Good marks a correct predict answer and "Completed"; warn marks the Draft status word. Neither is a decoration colour.

### Neutral
- **Paper** (`paper`) and **Paper Two** (`paper-2`): the ground, and the one hover tint for ink-outlined buttons and inline code.
- **Ink** (`ink`) and **Ink Two** (`ink-2`): text, and secondary text such as notes, captions and the running head. `--viz-allowed` is ink: allowed requests are ink dots.
- **Muted** (`muted`) and **Faint** (`faint`): metadata labels (dt), counts, axis labels; unvisited marks and planned lessons.
- **Rule** (`rule`, same value as ink): the heavy single rules that frame a region: running head and foot, the stage's top and bottom, readout header rules, the In depth section rule, table heads, the drawer edge.
- **Hairline** (`hair`) and **Hairline Two** (`hair-2`): column dividers and region separators (`hair`); dotted leaders, option separators, control borders and the chart's window edges (`hair-2`).

### Named Rules
**The One Blue Rule.** Blue means "you can press or pull this". Data, diagrams, current-position marks and decoration never use it.

**The Shape-Too Rule.** Allowed and rejected are told apart by shape as well as colour (ink dot, red ×), so nothing depends on colour alone.

**The Own-Ink Rule.** A part's ink marks that part's numbers and its figure's level, and nothing else on the page.

## Typography

**Display Font:** Source Serif 4 Variable (with Source Serif Pro, Georgia, serif), self-hosted through `@fontsource-variable/source-serif-4/opsz.css` with `font-optical-sizing: auto`.
**Body Font:** the same serif.
**Label/Mono Font:** JetBrains Mono Variable (with ui-monospace, Cascadia Code, SF Mono, Menlo, Consolas), self-hosted through `@fontsource-variable/jetbrains-mono`. Ligatures are off for code (`font-variant-ligatures: none`) so `!==` and `=>` show their real characters.

Both faces are bundled because the Content Security Policy allows fonts only from the site itself (decision 0005).

**Character:** a bookish serif that changes its cut with size, against a plain engineering mono that carries every number. The pairing is the standards document itself: prose in one voice, apparatus in the other.

### Hierarchy
- **Display** (700, 2.75rem, 1.1, -0.015em, centred): title page and subject index titles (`src/pages/Pages.module.css`).
- **Headline** (700, 2.5rem, 1.1, centred; 2rem under 760px): the lesson title under the header block (`src/player/Lesson.module.css`). On a phone step page it is visually hidden; the step heading leads.
- **Title** (600, 1.6rem, 1.2): the step heading, `h2`, with its number inline.
- **Section** (600, 1.35rem): overview and wrap-up sections, In depth, page sections; phone step name. Alternative names step down to 1.1rem.
- **Body** (400, 17px, 1.6): all reading text, step prose, predict question (0.97rem). Notes, explanations and pro/con text at 0.92 to 0.94rem. Subtitles cap at 58ch, leads at 62ch.
- **Numeral** (mono 600, 0.85rem in step headings; 0.95rem in section headings): outline numbers in the part ink.
- **Control** (mono, 0.8rem): buttons, predict options, presets, contents tree, table-of-contents numbers.
- **Label** (mono, 0.75rem): running head and foot, header block, figure caption, playbar, block titles such as "Predict" and "Try it" (600, ink), last response.
- **Fine** (mono, 0.7 to 0.72rem): sources, readout labels and notes, chart legend, control labels, kind tags.
- **Data** (mono 600, 1.3rem, tabular figures): readout values.
- **In-figure SVG text**: node names 14px 600, node subtitles and data 12px, axis labels 10px.

### Named Rules
**The Two Voices Rule.** If a person reads it as prose, it is serif. If a person counts it, looks it up or presses it, it is mono.

**The Inline Number Rule.** A heading's number sits on its first line, in mono and the part ink (`5.2.3 Fixed window`). Nothing is set above a heading: no eyebrow, no kicker, no step label.

## Layout

Three regimes, set in `src/player/Lesson.module.css` and `src/styles/tokens.css`:

- **1200px and wider:** three columns, contents 300px / figure column / step words 380px (`--nav-w`, `--aside-w`), with hairlines either side of the middle column. Contents and words columns are sticky between the 40px running head and the 38px running foot and scroll on their own. The token block narrows these to 260 / 340 and the gutter to 24px below 1180px, which only matters once the contents have left the grid.
- **760 to 1199px:** two columns (figure / words at `--aside-w`), the contents move into a left `<dialog>` drawer (`min(360px, 88vw)`, ruled right edge) opened from a mono bar under the running head that also shows "Step n of m".
- **Under 760px:** one column, figure first. A phone-only step name (number plus title) sits above the figure; the words, predict and presets follow below a hairline. Back and Next move into the running foot with "Step n of m" between them; the header block hides on step pages. Gutter 16px under 640px.

The running head (`src/app/Layout.module.css`) is one ruled line: brand, centred breadcrumb (subject · part · lesson, trimmed at 900px and 640px), theme toggle. The running foot carries "Dev Atlas · Lesson 5.2", the keys (← → step, R replay, Space pause) and `[Step n of m]`.

Spacing rhythm: 4 / 8 / 12 / 16 / 24 px inside components, 28px column top padding, 40px horizontal padding in the figure column, 48px between sections, 32px page gutter. Title and subject pages are a single 820px column.

### Named Rules
**The Figure-First Rule.** At every width the figure gets the widest column and the first screen; on a phone it comes before the step's words.

## Elevation & Depth

Flat. There are no shadows; depth is conveyed by single rules, sticky regions with a paper background (running head, foot, playbar, pager, table head), and the dialog backdrop (ink at 45%). Inline code uses an inset 1px box-shadow as a hairline border, not as elevation.

### Named Rules
**The Single Rule Rule.** Regions are separated by space and one rule. A heavy rule (`rule`) frames; a hairline (`hair`) divides; a dotted `hair-2` line leads or separates rows. Never two borders, never a box around content.

## Shapes

Square and ruled. Radius is 0 everywhere (`--radius` and `--radius-sm` are 0; inputs and the scrubber thumb set `border-radius: 0` explicitly). Borders are 1px; the only exception is the `kbd` key cap's 2px bottom. A coloured left border is at most 1px: the contents' step hairline in the part ink, a note's `hair-2` rule, a highlighted HTTP header's part-ink hairline. The scrubber is a 1px ink track with a 4×18px blue bar for a thumb. Circles appear only as data marks (allowed dots) and the "open" icon.

## Components

### Buttons
Rectangular, mono, decisive (`src/styles/ui.module.css`, `.back` and `.next` in `Lesson.module.css`).
- **Shape:** square corners (0), 1px border, 40px minimum height, 8px 14px padding.
- **Primary:** blue fill, white text (`on-accent`); used once per screen for the forward action (Next). Hover deepens to `accent-hover`.
- **Secondary:** paper fill, 1px ink border, ink text (Back, the wrap-up's completion button); hover fills `paper-2`.
- **Quiet:** paper fill, 1px `hair-2` border, blue text (Go deeper, Play/Pause/Replay at 32px high); hover turns the border blue.
- **Text rows:** predict options and presets are full-width blue mono rows divided by dotted hairlines, 40px minimum; hover underlines. After an answer the correct row turns `good` and bold, a wrong pick `error`, the rest `faint`. The running preset turns ink and bold with a part-ink mark.

### Inputs / Fields
- **Style:** 1px `hair-2` border, paper fill, square, mono 0.8rem, 36px minimum (`.select`, `.input` in `src/widgets/Figure.module.css`). Labels are mono 0.7rem muted above the field.
- **Focus:** the global 2px blue outline. Hover darkens the border to `ink-2`.
- **Checkboxes:** native, 16px, `accent-color` blue.

### Navigation
- **Contents tree** (`src/app/ContentsTree.tsx`, `Contents.module.css`): mono 0.8rem. Parts: number in part ink, title, dotted leader, `done/total` count. The reader's part opens to its lessons (code, title; planned lessons faint with a dash icon); the open lesson opens to its steps behind a 1px part-ink hairline, each with a seen (check), current (filled triangle) or unseen (small circle) mark.
- **Pager:** Back (secondary) and Next (primary) at the foot of the words column, sticky to its bottom; on phones, in the running foot.

### Notes
A 1px `hair-2` left rule, 14px indent, 0.94rem ink-2 text, with an inline mono label ("Note:", "Tip:", "Watch out:" in red).

### Live figure (signature)
One per lesson, shared frame in `src/widgets/FigureParts.tsx`, styles in `Figure.module.css`, drawings in `RateLimitFlow.tsx`, `RateLimitChart.tsx`, `SequenceDiagram.tsx`. In order:
1. **Stage** between two heavy rules: the drawing (rate limiting: client, limiter, API boxes; the limiter outlined in part ink with a row of level cells; rejections return as a red dashed wire and ×), then its timeline (requests row, level line in part ink, dashed limit line, window edges), then the key.
2. **Playbar**, sticky above the running foot while a tall drawing scrolls: Play/Pause/Replay, a 1px time scrubber, a mono clock `t / T s`.
3. **Caption**, centred mono 0.75rem: "**Figure n:** text". `n` is the number of the step that set the figure's state.
4. **Readouts**: a one-row `dl` table, mono labels over a heavy rule, values at 1.3rem tabular; a non-zero rejection count turns red with an optional flag.
5. **Last response**: one mono line under a hairline (request, status, headers).
6. **Try it**: presets ("As described" first) and settings groups, each a fieldset under a hairline with a mono 600 title.
7. **Table**: a `details` disclosure with the full request table, sticky ruled head, 320px max height.

CORS swaps the drawing for a generated sequence diagram and holds its verdict until the sequence has played.

**Motion.** `usePlayback` (`src/engine/playback.ts`) advances simulated time on `requestAnimationFrame` (frames capped at 100ms), autoplays on mount and when the scenario changes, and stops at the end. With reduced motion it starts at the end state and does not play on its own; CSS transitions collapse to 0.01ms. `usePlaybackKeys`: Space pauses or resumes, R replays, both ignored while focus is in a control, link or summary. ← and → move between steps.

### Icons
`src/ui/Icon.tsx` only: SVG line icons on a 16-unit grid, 1.5 stroke, round caps, `currentColor`, decorative (`aria-hidden`). Set: done, here, open, planned, chevrons, arrows, play, pause, replay, check, cross, menu, close, sun, moon. Sizes 12 to 16px.

## Do's and Don'ts

### Do:
- **Do** take every colour from `src/styles/tokens.css` and give it both a light and a dark value; dark is designed, not inverted.
- **Do** keep blue for pressable or pullable things, red for errors and rejections, and the part ink (`var(--part)`) for that part's numbers and figure level.
- **Do** set numbers inline on a heading's first line in mono and part ink: part 5, lesson 5.2, step 5.2.3, In depth 5.2.3.1, Figure n.
- **Do** separate regions with space and one 1px rule: `rule` to frame, `hair` to divide, dotted `hair-2` for leaders and row separators.
- **Do** put numbers, data, captions, controls and running heads in JetBrains Mono with tabular figures; reading text in Source Serif 4 at 17px / 1.6.
- **Do** build new figures inside `FigureFrame`: stage, playbar, numbered caption, readouts, settings, table, driven by `usePlayback` so reduced motion and the R / Space keys come for free.
- **Do** encode allowed and rejected by shape as well as colour, and give every figure a text equivalent.
- **Do** draw icons as SVG paths added to `src/ui/Icon.tsx`.
- **Do** keep controls at least 36px high (40px for buttons and option rows).

### Don't:
- **Don't** use cards, filled panels, chips, pills or tabs; don't box content.
- **Don't** round a corner: radius is 0.
- **Don't** add a shadow for depth.
- **Don't** use a coloured left border wider than 1px.
- **Don't** set a label, eyebrow or kicker above a heading.
- **Don't** use blue for data, diagrams, the current position or decoration.
- **Don't** use text glyphs or emoji as icons.
- **Don't** set display text in a system font, or load fonts from a third party (the CSP forbids it).
- **Don't** use hex values outside `tokens.css`, or reach for the older aliases (`--surface`, `--border`, `--text`, `--danger`, `--radius-sm`) in new code.
