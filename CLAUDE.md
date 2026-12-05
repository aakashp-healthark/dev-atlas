# Dev Atlas

Personal, interactive learning platform. Each lesson is built around one live simulation, with short steps beside it, predict-before-reveal questions, depth on demand and comparisons of alternatives. First subject: Web Dev Fundamentals. Later: System Design, DevOps, AI/ML.

## Read first

- [docs/PLAN.md](docs/PLAN.md): goals, principles, curriculum, lesson schema, widget catalogue, stack, milestones.
- [docs/lesson-format.md](docs/lesson-format.md): how to write a lesson. The schema in `src/content/schema.ts` is the source of truth.
- [docs/decisions/](docs/decisions/): why each dependency and structural choice was made.

## Status

M0 to M3 are done. Deployed at https://dev-atlas-nine.vercel.app (Vercel, production from `main`). M4 in progress: the rate limiting lesson (draft) is written, and the app was redesigned around one live figure per lesson ([decision 0005](docs/decisions/0005-redesign-live-figure.md)): both lessons use the new format. The event loop lesson and code tracer are next.

## Layout

- `src/content/`: schema, subject registry, lessons (data only)
- `src/engine/`: storage, theme, progress, Markdown subset, hooks, reduced motion, syntax highlighting
- `src/models/`: simulated browsers, servers and networks (pure functions, unit-tested)
- `src/app/`: layout and running head, contents tree, paths and section numbering
- `src/player/`: lesson shell, overview, step view, wrap-up; `figures.ts` maps a lesson's figure model to its component
- `src/widgets/`: live figures (`RateLimitFigure`, `CorsFigure`, shared `FigureParts`) and the widgets used in a step's `deeper` detail, chosen by `VisualStage`
- `src/ui/`: small shared pieces such as the SVG icons
- `src/pages/`: home, subject, 404
- `tests/`: schema, content, engine, model, widget and player tests

## Rules

- **Public repository.** Never add employer code, internal URLs, internal configuration, or security findings about any real system. All examples are written from scratch.
- **Original work.** Do not copy text, diagrams or code from other courses or sites. Inspiration for format only.
- **Content is data.** Lessons are typed TypeScript data files under `src/content/`, validated by the zod schema. Lesson changes must not require engine changes; if one does, raise it first.
- **Build widgets only when a lesson needs them.** No speculative engine features.
- **Design.** The look is a standards document: white paper, ink, hairline rules, a serif reading face and a monospace face for numbers and data. One blue for what can be pressed, one red for errors, one ink per part. No cards, rounded corners, shadows, labels above headings or text glyphs as icons. See decision 0005.
- **Sources.** Every lesson step that makes a factual claim links to a primary source (MDN, WHATWG, IETF RFC, OWASP, official docs).
- **Simulated network.** Security and protocol demos run against simulated browser and network models in `src/models/`, covered by unit tests.
- **Security headers.** `vercel.json` sets a strict CSP (no `unsafe-inline`, no `unsafe-eval`). Editing the inline script in `index.html` needs a new hash there; `tests/deploy/headers.test.ts` checks it.
- **Stack.** Vite, React, TypeScript (strict), CSS modules with CSS custom properties, Vitest. Do not add dependencies without a reason recorded in `docs/decisions/`.

## Commands

- `npm run dev`: dev server
- `npm run validate`: check every lesson against the schema and outline
- `npm test`: all tests
- `npm run lint`, `npm run typecheck`, `npm run format:check`: the CI checks
- `npm run build`: production build into `dist/`

Lessons load with React's `use()`, which suspends. In component tests, render inside `await act(async () => …)` or the lesson never resumes (see `tests/player/lesson.test.tsx`).

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
