# Lesson format

How to write a Dev Atlas lesson. The schema in `src/content/schema.ts` is the source of truth; this guide explains it. If the two disagree, fix whichever is wrong in the same change.

## Where lessons live

```
src/content/subjects/<subject>/
  outline.ts                 parts and lesson titles, in study order
  index.ts                   loaders: one line per written lesson
  <NN-part-id>/<lesson>.ts   one file per lesson
```

To add a lesson:

1. Make sure the lesson id is listed in `outline.ts`.
2. Create `<NN-part-id>/<lesson-id>.ts` exporting a `LessonInput` as default.
3. Add a loader to `index.ts`: `'<lesson-id>': () => import('./<NN-part-id>/<lesson-id>')`.
4. Run `npm run validate`.

Lessons without a loader appear as "Planned" in the app.

## Lesson fields

| Field | Required | Notes |
|---|---|---|
| `id` | yes | kebab-case, same as the outline id |
| `title` | yes | full title, e.g. "Cross-Origin Resource Sharing (CORS)" |
| `summary` | yes | one sentence, shown under the title |
| `level` | yes | `beginner`, `intermediate` or `advanced` |
| `minutes` | yes | honest estimate for a careful first read |
| `prerequisites` | no | lesson ids from the same subject's outline |
| `goals` | yes | `{ text, step }`; `step` is the 0-based index where the goal is taught |
| `status` | yes | `draft` until checked against the sources, then `reviewed` |
| `metrics` | no | `{ key, label }` declarations for the metrics panel |
| `steps` | yes | the lesson itself, see below |
| `alternatives` | no | approaches compared in the trade-off step and the wrap-up |
| `reviewCards` | yes | 3 to 6 `{ q, a }` questions for later review |
| `sources` | yes | `{ id, title, url }`; https only |

## Steps

Each step is one screen: text on the left, a visual on the right.

| Field | Required | Notes |
|---|---|---|
| `kind` | yes | see "Step kinds" |
| `short` | yes | tab label, one or two words, max 18 characters |
| `title` | yes | the step heading |
| `body` | yes | paragraphs in the Markdown subset below |
| `callout` | no | `{ kind: 'warn' \| 'tip' \| 'insight', text }` |
| `changes` | no | what this step changed; each line starts with `+ `, `- ` or `~ ` |
| `metrics` | no | values for declared metric keys; a string, number or `null` |
| `visual` | yes | `{ widget, data }`, see "Widgets" |
| `predict` | no | `{ question, options, answer, explain }`; `answer` is a 0-based option index |
| `sources` | no | ids from `lesson.sources` that back this step's claims |

### Step kinds

`setup`, `problem`, `attack`, `defense`, `mechanism`, `technique`, `tradeoff`, `insight`, `practice`, `quiz`, `recap`.

Each kind has its own colour in the step tabs. A typical arc: setup, problem, mechanism, defence, a new problem the defence creates, a better technique, trade-offs, practice, recap.

### Depth layers

Cover all six layers somewhere in the lesson:

1. **Intuition**: the problem in one picture
2. **Mechanism**: message by message, or tick by tick
3. **Edge cases and failure modes**: where it breaks and what breaking looks like
4. **Alternatives and trade-offs**: a `tradeoff` step with `compare` / `alternatives`
5. **In practice**: a `practice` step with correct code and a common mistake
6. **Recap**: a `recap` step, review cards and sources

## Widgets

### `sequence`: who sends what to whom

```ts
visual: {
  widget: 'sequence',
  data: {
    actors: [{ id: 'page', label: 'Shop page', sub: 'https://shop.example', kind: 'page' }, …],
    messages: [
      { from: 'browser', to: 'api', label: 'GET /orders', detail: 'Origin: https://shop.example' },
      { from: 'browser', to: 'page', label: 'TypeError', kind: 'internal', status: 'blocked', highlight: true },
    ],
  },
}
```

- Actor kinds: `page`, `browser`, `server`, `attacker`, `proxy`, `cache`.
- Message kinds: `request` (default), `response`, `preflight`, `internal` (inside the browser), `note` (a self-message such as a cache hit).
- Statuses: `ok` (default), `blocked` (stopped by the browser), `failed` (an error), `danger` (worked, but should not have).
- `highlight` marks the messages this step is about.
- Define shared actors once at the top of the lesson file and reuse them.
- The diagram plays the messages one at a time, with Play, Step and Show all controls. With reduced motion it shows them all at once. Keep labels short: they wrap inside the span between the two actors.

### `request`: raw HTTP

```ts
visual: {
  widget: 'request',
  data: {
    request: { line: 'GET /orders HTTP/1.1', headers: [{ name: 'Origin', value: 'https://shop.example', highlight: true, note: 'Added by the browser' }] },
    response: { line: 'HTTP/1.1 200 OK', headers: [...], body: '...' },
    verdict: { allowed: true, text: 'Why the browser allows or blocks this' },
  },
}
```

Either `request` or `response` may be omitted, but not both.

### `compare`: tables

- `{ source: 'table', columns, rows: [{ cells, tone? }] }`: every row needs one cell per column. `tone` is `good`, `bad` or `neutral`. The first cell renders as the row heading.
- `{ source: 'alternatives' }`: renders `lesson.alternatives`. The lesson must have alternatives.

### `code`: a listing

```ts
visual: { widget: 'code', data: { language: 'ts', code: `...`, highlight: [7, 16], caption: '...' } }
```

`highlight` uses 1-based line numbers; the validation test checks they exist. Use a template literal and start the code right after the opening backtick so line numbers match.

### `playground`: an editable simulation

```ts
visual: {
  widget: 'playground',
  data: {
    model: 'cors',
    presets: [
      { label: 'No CORS headers', note: 'What to notice or try', scenario: {} },
      {
        label: 'JSON PUT',
        scenario: {
          request: { method: 'PUT', contentType: 'application/json' },
          server: { allowOrigin: 'allowlist', allowMethods: 'GET, POST', allowHeaders: 'content-type' },
        },
      },
    ],
  },
}
```

- `model` picks the simulator. `cors` runs `src/models/cors/`; its scenario fields and defaults are in `src/models/cors/scenario.ts`.
- A preset is a partial scenario: anything left out takes its default, so `{}` is a complete scenario.
- `note` tells the reader what to notice or change. Phrase it as a task or a question.
- Each preset should show something different; the validation test fails if two presets give the same result.
- Steps with a playground use the full page width. Keep their text short.

### `simulator`: requests over time

```ts
visual: {
  widget: 'simulator',
  data: {
    model: 'rate-limit',
    controls: ['algorithm', 'traffic'],
    presets: [
      {
        label: 'Sliding log',
        note: 'What to notice or try',
        scenario: { algorithm: 'sliding-log', limit: 10, windowSeconds: 10, traffic: 'boundary' },
      },
    ],
  },
}
```

- `model: 'rate-limit'` runs `src/models/rate-limit/`; scenario fields and defaults are in `scenario.ts`. As with the playground, a preset is a partial scenario and each preset must give a different result.
- `controls` lists the settings the reader may change: `algorithm`, `limit`, `windowSeconds`, `burst`, `traffic`, `rate`, `instances`, `store`. Leave it out to show them all. Show only the ones the step is about.
- Traffic is deterministic, so any number the step's text or `predict` states can be checked in a test. Add one to `tests/content/` when you do.
- Steps with a simulator use the full page width.

### `scene`: where requests go

```ts
visual: {
  widget: 'scene',
  data: {
    columns: 4,
    rows: 3,
    nodes: [
      { id: 'app', label: 'Mobile app', kind: 'client', col: 0, row: 0 },
      { id: 'edge', label: 'CDN / WAF', sub: 'per IP', kind: 'edge', col: 1, row: 1 },
      { id: 'api', label: 'API', kind: 'server', col: 3, row: 1 },
    ],
    links: [{ from: 'app', to: 'edge' }, { from: 'edge', to: 'api' }],
    flows: [
      { path: ['app', 'edge', 'api'], label: 'A normal request' },
      { path: ['app', 'edge'], label: 'Over the limit', status: 'blocked', start: 1.2 },
    ],
  },
}
```

- `kind` sets a node's look: `client`, `attacker`, `edge`, `gateway`, `server`, `store`. `col` and `row` count from 0.
- A flow is one request travelling along `path`. `status` is `ok` (default), `blocked`, `failed`, or `danger` (gets through but should not). `start` delays it, in seconds, within the loop.
- Each flow's `label` is also listed as text below the scene, so write it as a short description of the request.

New widgets are added to the schema and to `src/widgets/` only when a lesson needs one.

## Text: the Markdown subset

- `**bold**`, `*emphasis*`, `` `code` ``, `[link](https://…)`
- A paragraph whose lines all start with `- ` becomes a bulleted list.
- Nothing else. Lesson text is never rendered as HTML, so `<tags>` show up literally.
- Use backticks for header names, values, URLs and code. A bare `*` outside backticks may be read as emphasis.

## Writing rules

- **Original.** Write from the sources; never copy text, diagrams or code from another course.
- **No real systems.** Use reserved example domains (`*.example`) and invented data. Never describe an employer's or client's systems.
- **Every claim has a source.** Cite on the step; prefer specs, MDN, RFCs and OWASP over blogs.
- **Precise over simple.** When a simplification is wrong in an edge case, say so in that step or a later one.
- **Predict before reveal.** At least two `predict` questions per lesson. Ask about something the visual does not already give away where possible.
- **One idea per step.** If a step needs more than three or four paragraphs, split it.

## Checking a lesson

```
npm run validate     schema, outline ids, prerequisites, code highlight lines
npm run dev          read it in the browser
```

A lesson is done when it meets the definition of done in [PLAN.md](PLAN.md#definition-of-done-for-a-lesson) and its `status` is `reviewed`.
