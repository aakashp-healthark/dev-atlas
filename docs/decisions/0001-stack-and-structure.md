# 0001 — Stack, dependencies and structure

Date: 2026-12-02
Status: accepted

## Context

Milestones M1 and M2 needed a lesson schema, an app shell and a first lesson. The project rules ask for a recorded reason for every dependency.

## Decisions

### Runtime dependencies

| Package | Why |
|---|---|
| `react`, `react-dom` | UI. Familiar; typed components for widgets. |
| `react-router` | Deep links to every lesson and step (`/:subject/:lesson/:step`). |
| `zod` | Validates lesson data at load time and in tests, with readable errors. Also validates stored progress so corrupted localStorage cannot break the app. |

### Development dependencies

| Package | Why |
|---|---|
| `vite`, `@vitejs/plugin-react` | Build and dev server. |
| `typescript` | Strict typing, including lesson data. |
| `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event` | Schema, engine and player tests. |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals` | Linting, including React Hooks rules. |
| `prettier`, `eslint-config-prettier` | Formatting, without lint conflicts. |
| `@types/node` | Types for `vite.config.ts`. |

Not added yet, planned for when a lesson needs them: Shiki (syntax colours, M3; added in [decision 0002](0002-visuals-and-cors-model.md)) and MiniSearch (search, M5).

### Routes

`/:subject/:lesson/:step` instead of `/:subject/:part/:lesson/:step` from the first draft of the plan. Lesson ids are unique within a subject, so the part adds nothing to the URL, and lessons can move between parts without breaking links.

- `/` home
- `/:subject` subject outline
- `/:subject/:lesson` lesson overview
- `/:subject/:lesson/:n` step `n` (1-based)
- `/:subject/:lesson/wrap-up` alternatives, review cards, sources, completion

### Lesson loading

Each lesson is a separate chunk loaded with a dynamic import, validated with zod, and cached. Pages read it with React's `use()` inside `Suspense`, with an error boundary that shows schema errors.

### Text rendering

Lesson text uses a small Markdown subset rendered to React elements, never to HTML strings. A course about XSS should not have an HTML injection path of its own.

### Styling

CSS modules plus CSS custom properties in `src/styles/tokens.css`. Light and dark themes; the inline script in `index.html` applies a saved theme before first paint. System fonts only, so no font requests.

## Consequences

- The main bundle includes zod (about 120 KB gzipped for the whole app shell at M2). Acceptable for now; revisit if load time matters.
- Adding a widget means touching the schema, `src/widgets/` and `VisualStage`; adding a lesson touches only content files.
