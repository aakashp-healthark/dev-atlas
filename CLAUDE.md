# Dev Atlas

Personal, interactive learning platform. Concepts are taught in depth through step-through animated diagrams, predict-before-reveal questions, attack/defence sandboxes and comparisons of alternatives. First subject: Web Dev Fundamentals. Later: System Design, DevOps, AI/ML.

## Read first

- [docs/PLAN.md](docs/PLAN.md): goals, principles, curriculum, lesson schema, widget catalogue, stack, milestones.
- `docs/lesson-format.md` (created in milestone M1): the authoritative lesson schema and authoring guide.

## Status

Milestone M0 (repository and plan) is done. No application code yet. Next: M1, finalise the lesson schema and write the CORS lesson as data only.

## Rules

- **Public repository.** Never add employer code, internal URLs, internal configuration, or security findings about any real system. All examples are written from scratch.
- **Original work.** Do not copy text, diagrams or code from other courses or sites. Inspiration for format only.
- **Content is data.** Lessons are typed TypeScript data files under `src/content/`, validated by the zod schema. Lesson changes must not require engine changes; if one does, raise it first.
- **Build widgets only when a lesson needs them.** No speculative engine features.
- **Sources.** Every lesson step that makes a factual claim links to a primary source (MDN, WHATWG, IETF RFC, OWASP, official docs).
- **Simulated network.** Security and protocol demos run against simulated browser and network models in `src/models/`, covered by unit tests.
- **Stack.** Vite, React, TypeScript (strict), CSS modules with CSS custom properties, Vitest. Do not add dependencies without a reason recorded in `docs/decisions/`.

## Commands

Added once the app is scaffolded in milestone M2.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
