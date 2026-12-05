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
| `figure` | yes | `{ model, title }`: the lesson's one live figure, see "The live figure" |
| `steps` | yes | the lesson itself, see below |
| `alternatives` | no | approaches compared in the wrap-up and in `compare` visuals |
| `reviewCards` | yes | 3 to 6 `{ q, a }` questions for later review |
| `sources` | yes | `{ id, title, url }`; https only |

## Steps

Each step is one screen. The lesson's live figure fills the middle column; the step's words, its prediction, its comparisons and the pager sit beside it. On a phone the figure comes first and the words follow.

| Field | Required | Notes |
|---|---|---|
| `kind` | yes | see "Step kinds" |
| `short` | yes | contents label, one to three words, max 22 characters |
| `title` | yes | the step heading |
| `body` | yes | at most three sentences in 1 to 3 paragraphs (or a list of at most five items), each paragraph at most 360 characters, in the Markdown subset below |
| `callout` | no | `{ kind: 'warn' \| 'tip' \| 'insight', text }`, shown as a note |
| `figure` | step 1: yes | the figure's state at this step, see "The live figure"; left out, the step keeps the previous step's figure |
| `predict` | no | `{ question, options, answer, explain }`; `answer` is a 0-based option index |
| `deeper` | no | `{ body, visuals }`: depth on demand, shown under the figure when the reader asks |
| `sources` | no | ids from `lesson.sources` that back this step's claims |

The first sentence says what to watch or try in the figure ("Watch the level line: …"); at most two more give the one idea of the step. `tests/content/lessons.test.ts` counts the sentences. Longer explanation, tables, code and raw HTTP go in `deeper`: `deeper.body` takes paragraphs of any length, `deeper.visuals` takes any of the widgets below.

### Step kinds

`setup`, `problem`, `attack`, `defense`, `mechanism`, `technique`, `tradeoff`, `insight`, `practice`, `quiz`, `recap`.

The kind names the step in the overview's contents. A typical arc: setup, problem, mechanism, defence, a new problem the defence creates, a better technique, trade-offs, practice, recap.

### Depth layers

Cover all six layers somewhere in the lesson:

1. **Intuition**: the problem in one picture
2. **Mechanism**: message by message, or tick by tick
3. **Edge cases and failure modes**: where it breaks and what breaking looks like
4. **Alternatives and trade-offs**: a `tradeoff` step, with `compare` / `alternatives` under `deeper`
5. **In practice**: a `practice` step with correct code and a common mistake
6. **Recap**: a `recap` step, review cards and sources

## The live figure

Every lesson runs one simulation, from a tested model in `src/models/`. The lesson names it once; each step that changes it says what it shows.

```ts
figure: { model: 'rate-limit', title: 'Requests through a limiter' },
steps: [
  {
    // …
    figure: {
      state: { algorithm: 'fixed-window', limit: 10, windowSeconds: 10, rate: 2 },
      caption: 'Fixed window, 10 requests per 10 seconds; the client sends 2 per second.',
      controls: ['limit', 'windowSeconds', 'rate'],
      presets: [
        { label: 'A slower client', note: 'What to notice', state: { algorithm: 'fixed-window', rate: 1 } },
      ],
    },
  },
],
```

- `model` picks the figure. `rate-limit` runs `src/models/rate-limit/` (fields and defaults in `scenario.ts`); `cors` runs `src/models/cors/` (in `scenario.ts`, as `{ request, server }`).
- `state` is a partial scenario: anything left out takes the model's default, so `{}` is a complete scenario. The schema checks every state against the model.
- `caption` is one sentence, set under the figure as "Figure n:". Say what the figure runs, not what to conclude.
- `controls` lists the settings the reader may change at this step. Show only the ones the step is about. Rate limiting: `algorithm`, `limit`, `windowSeconds`, `burst`, `traffic`, `rate`, `instances`, `store`. CORS: `pageOrigin`, `method`, `contentType`, `headers`, `credentials`, `mode`, `allowOrigin`, `allowCredentials`, `allowMethods`, `allowHeaders`, `exposeHeaders`, `maxAge`, `optionsStatus`, `status`, `corsOnErrors`.
- `presets` are listed beside the step under "Compare", as other states to try. A preset may name the step's own state; it then stands for the step's default. Presets in one step must all differ (the validation test checks), and each `note` must be true of its state.
- The figure plays the run in simulated time: rate limiting at about 2.5 times real speed, CORS one message at a time. The reader can pause (Space), replay (R) and scrub. Readouts and the last response are computed from the model, so they are never written by hand.
- A step without `figure` keeps the previous step's figure, and the reader's settings with it.
- Traffic and requests are deterministic, so any number the text, a caption or a `predict` states can be checked. Add a test to `tests/content/` when you write one.

## Widgets

These go in `deeper.visuals`.

### `sequence`: who sends what to whom

```ts
{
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
{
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
{ widget: 'code', data: { language: 'ts', code: `...`, highlight: [7, 16], caption: '...' } }
```

`highlight` uses 1-based line numbers; the validation test checks they exist. Use a template literal and start the code right after the opening backtick so line numbers match.

### `scene`: where requests go

```ts
{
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
- **Predict before reveal.** At least two `predict` questions per lesson. Ask about something the figure has not already shown where possible.
- **One idea per step.** If a step needs more than three sentences, split it or move the detail to `deeper`.
- **Simulate, then explain.** Write the body as what to watch in the figure. If the figure cannot show the idea, ask whether the step belongs in this lesson.

## Checking a lesson

```
npm run validate     schema, figure states, presets, outline ids, prerequisites, code highlight lines
npm run dev          read it in the browser
```

A lesson is done when it meets the definition of done in [PLAN.md](PLAN.md#definition-of-done-for-a-lesson) and its `status` is `reviewed`.
