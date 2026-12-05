# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: the author**, a developer studying one concept at a time in focused sessions. The job: understand a mechanism well enough to explain it without notes, predict what happens when an input changes, choose between alternatives with reasons, and point to the primary source.
- **Secondary: other developers** who find the public site. They can use it as is; there are no accounts, onboarding or marketing aimed at them.
- Studies happen on desktop and phone equally; both are first-class, including the simulations.

## Product Purpose

An interactive learning platform that teaches how software really works, one subject at a time: Web Dev Fundamentals first, then System Design, DevOps and AI/ML. Each concept is learned by watching and running simulations of the real mechanism (browsers, servers, networks, limiters), not by reading a reference manual. Success is the four "learned" tests in docs/PLAN.md: explain, predict, choose, cite.

## Positioning

Simulation-first lessons backed by tested models. Every simulation runs a pure, unit-tested model of the real rules (for example the Fetch standard's CORS checks, or NGINX's leaky bucket), and the lesson's stated numbers are checked against that model in tests. Every factual claim links to a primary source.

## Operating Context

- A lesson is a sequence of steps; each step is one screen: a live visual or simulation, a short explanation, sometimes a predict-before-reveal question.
- Structure: Subject, then Part, then Lesson, then Step. About 41 lessons in 6 parts for the first subject; lessons are written just in time, so most appear as planned.
- Progress and completion are stored in the browser (localStorage). Keyboard navigation between steps.
- Lessons are typed data files validated by a zod schema; the engine and widgets are shared.

## Capabilities and Constraints

- Static site (Vite, React, TypeScript, CSS modules), deployed on Vercel from `main` at https://dev-atlas-nine.vercel.app.
- Strict Content-Security-Policy: no `unsafe-inline`, no `unsafe-eval`; inline styles only through the CSSOM.
- No new dependency without a decision record in docs/decisions/.
- Widgets are built only when a lesson needs them.
- Light and dark themes; reduced motion respected.

## Brand Commitments

- Name: Dev Atlas.
- Original work: text, diagrams, code and visuals are original. Other courses and sites (including designed-to-scale.vercel.app) are inspiration for format only, never copied.
- Public repository: no employer code, internal URLs, configuration or security findings; examples use reserved domains such as `*.example`.

## Evidence on Hand

- Two drafted lessons: CORS (src/content/subjects/web-fundamentals/03-web-security/cors.ts) and rate limiting (05-apis-backend/rate-limiting.ts).
- Tested models: src/models/cors/, src/models/rate-limit/.
- No testimonials, user counts or external reviews exist; do not invent any.

## Product Principles

1. **Simulate, then explain.** The live simulation carries the idea; text says what to watch.
2. **Short steps, depth on demand.** Two or three short sentences per step. Longer explanations, tables, code and sources sit behind a "go deeper" control, and reference material collects in the lesson wrap-up.
3. **Predict before reveal.** Ask what will happen before showing it.
4. **Honest and sourced.** Simplifications are flagged; claims link to specs, RFCs, MDN or OWASP.
5. **Same lesson, any screen.** Desktop and phone get the full lesson, simulations included.

## Accessibility & Inclusion

- Nothing is conveyed only by motion or colour: simulations have text equivalents (lists, tables, live descriptions) and shape encodings.
- Full keyboard navigation; visible focus.
- prefers-reduced-motion respected: simulations start paused or static.
