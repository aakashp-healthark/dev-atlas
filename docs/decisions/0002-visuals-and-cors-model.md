# 0002 — Animated diagrams, syntax colours and the CORS model

Date: 2026-12-05
Status: accepted

## Context

Milestone M3 turns the static CORS visuals into interactive ones: an animated sequence diagram, syntax-coloured code, and a playground backed by a simulated browser. The plan proposed SVG diagrams driven by `requestAnimationFrame`, and Shiki for code.

## Decisions

### Sequence diagrams are HTML and CSS, not SVG

The diagram is a CSS grid: one column per actor, one row per message. Arrows span from the centre of one column to the centre of another, and labels wrap inside that span.

- Labels in these lessons are long (`fetch('https://api.shop.example/orders')`, header lists). HTML text wraps and reflows; SVG text does not, so an SVG version would need manual measuring and line breaking.
- The markup is an ordered list of messages, so screen readers get the sequence as text without a separate description.
- Animation is CSS (`clip-path` reveal and a travelling dot), triggered by a `data-state` change. React only advances a counter on a timer. No animation loop is needed.
- With `prefers-reduced-motion: reduce`, the diagram starts with every message shown and CSS animations are off.

Revisit if a lesson needs free-form geometry (network topologies, packet flows); that would be a different widget, likely SVG.

### Shiki for syntax colours

| Package | Why |
|---|---|
| `shiki` | Accurate TextMate-grammar highlighting with VS Code themes. |

How it is used:

- `shiki/core` with the JavaScript regex engine, so no WebAssembly file is shipped.
- Shiki, both themes and each grammar are dynamic imports. The main bundle does not grow; the first code block loads about 60 KB gzipped (core, engine, themes) plus its grammar.
- `codeToTokens` with `github-light` and `github-dark` and `defaultColor: false`. Each token carries both colours as CSS variables, and the stylesheet picks one for the active theme, so switching themes needs no re-highlighting.
- Tokens are rendered as React elements. There is still no HTML string anywhere in the app (see decision 0001).
- The block renders plain text first, with the same layout, so nothing shifts when colours arrive, and highlighting failures fall back to plain text.

### The CORS model lives in `src/models/cors/`

- `fetch.ts` implements the browser's CORS rules, one function per algorithm in the WHATWG Fetch standard (safelisted methods and headers, forbidden headers, the CORS check, the preflight checks, exposed response headers). Tests in `tests/models/cors-fetch.test.ts` check each rule, including the edge cases (case-sensitive methods, `Authorization` and the wildcard, the 1024-byte safelist limit, combined header values).
- `simulate.ts` runs a scenario through a simulated server and browser, and returns a message trace (valid `sequence` data), the raw HTTP exchanges and what the page's JavaScript sees.
- `scenario.ts` holds the zod schema for scenarios. Lessons give playground presets as partial scenarios; every field has a default.
- Left out on purpose: redirects, the preflight cache, upload listeners, Private Network Access, and cookie rules such as `SameSite` (the playground says so).

### Playground widget

`{ widget: 'playground', data: { model: 'cors', presets } }`. The `model` field lets later lessons add other simulators (rate limiting) under the same widget name. The playground component is loaded lazily, so the simulator is only fetched on steps that use it. Steps with a playground use a full-width layout.

## Consequences

- Main bundle: about 123 KB gzipped, up from about 120 KB at M2.
- The `http` grammar embeds several others and weighs about 40 KB gzipped; it is only fetched by a step that shows HTTP as code.
- Static `sequence` data in lessons and the simulator are separate. They can disagree; a future test could run the simulator on the lesson's scenarios and compare.
