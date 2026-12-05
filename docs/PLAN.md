# Dev Atlas — Plan

Status: M1, M2 and M3 done, deployed at https://dev-atlas-nine.vercel.app; M4 in progress (rate limiting drafted, app redesigned around one live figure per lesson, event loop next)
Last updated: 2026-12-03
First subject: **Web Dev Fundamentals**

---

## 1. Goal

Build a personal, interactive learning platform that teaches how software really works, one subject at a time. Each concept is taught **in depth** through visuals you step through, experiments you run, and honest comparisons of the alternatives.

Subjects, in order:

1. **Web Dev Fundamentals** (this plan)
2. System Design
3. DevOps
4. AI / ML

A lesson is "learned" when I can:

- explain the mechanism step by step without notes,
- predict what happens when a setting or input changes,
- name the alternatives and pick one for a given situation, with reasons,
- point to the primary source (spec, RFC, MDN, OWASP) that backs it up.

---

## 2. Principles

1. **Depth over breadth.** Every lesson goes past "what it is" into the mechanism, edge cases, failure modes, alternatives and trade-offs.
2. **Show, then tell.** Every step has a visual. Text explains what the visual shows.
3. **Predict before reveal.** Before an animation plays, ask what will happen.
4. **Content is data, the engine is shared.** Lessons are typed data files. Adding a lesson or a subject never means changing the engine.
5. **Build widgets only when a lesson needs them.** No speculative engine features.
6. **Write lessons just in time.** Write the next lesson when I am about to study it, not the whole curriculum up front.
7. **Every claim has a source.** Steps link to MDN, WHATWG, IETF RFCs, OWASP or official docs.
8. **Public repo hygiene.** No employer code, internal URLs, configs or security findings. Examples are written from scratch.
9. **Original work.** Text, diagrams and code are original. Other courses are inspiration for format only.

---

## 3. Lesson anatomy

### 3.1 Structure

```
Subject   (Web Dev Fundamentals)
 └─ Part  (Web Security)
     └─ Lesson  (CORS)
         └─ Step  (one screen: visual + explanation)
```

### 3.2 Depth layers inside a lesson

Each lesson walks through these layers in order. A layer can span several steps.

| Layer | Question it answers |
|---|---|
| 1. Intuition | What problem does this solve, in one picture? |
| 2. Mechanism | What exactly happens, message by message or tick by tick? |
| 3. Edge cases and failure modes | Where does it break, and what does breaking look like? |
| 4. Alternatives and trade-offs | What else could solve this, and what does each cost? |
| 5. In practice | What does correct code or configuration look like? Common mistakes? |
| 6. Recap and review | Key takeaways, review cards, sources. |

### 3.3 Step kinds

`setup`, `problem`, `attack`, `defense`, `mechanism`, `technique`, `tradeoff`, `insight`, `practice`, `quiz`, `recap`.

A typical arc: setup, problem, mechanism, defense, a new problem the defense creates, a better technique, trade-offs, practice, recap.

### 3.4 Draft schema

This is a starting point. It will be finalised in milestone M1, before any UI is built.

```ts
interface Lesson {
  id: string;                 // "cors"
  title: string;              // "Cross-Origin Resource Sharing"
  summary: string;            // one sentence
  level: "beginner" | "intermediate" | "advanced";
  minutes: number;
  prerequisites: string[];    // lesson ids
  goals: { text: string; step: number }[];
  status: "draft" | "reviewed";
  steps: Step[];
  alternatives?: Alternative[];   // compared at the end of the lesson
  reviewCards: ReviewCard[];      // spaced-repetition questions
  sources: Source[];
}

interface Step {
  kind: StepKind;
  short: string;              // tab label, 1-2 words
  title: string;
  body: string[];             // paragraphs, limited Markdown
  callout?: { kind: "warn" | "tip" | "insight"; text: string };
  changes?: string[];         // "+ Preflight request", "~ Origin header added", "- Cookie sent"
  metrics?: Record<string, number | string | null>;
  visual: Visual;             // which widget renders this step, and its data
  predict?: { question: string; options: string[]; answer: number; explain: string };
  sources?: string[];         // source ids
}

type Visual =
  | { widget: "scene"; data: SceneData }
  | { widget: "sequence"; data: SequenceData }
  | { widget: "request"; data: RequestData }
  | { widget: "tracer"; data: TracerData }
  | { widget: "simulator"; data: SimulatorData }
  | { widget: "sandbox"; data: SandboxData }
  | { widget: "compare"; data: CompareData };

interface Alternative {
  name: string;
  howItWorks: string;
  pros: string[];
  cons: string[];
  useWhen: string;
}

interface ReviewCard { q: string; a: string }
interface Source { id: string; title: string; url: string }
```

Lessons are TypeScript files validated by a schema (zod) in tests, so a broken lesson fails the build instead of the page.

---

## 4. Curriculum: Web Dev Fundamentals

About 41 lessons in 6 parts. The order below is the study order. The build order (section 7) starts with the lessons that exercise the most different widgets.

### Part 1 — How the web works

1. What happens when you type a URL (map of the whole subject)
2. DNS resolution
3. TCP connections
4. TLS and HTTPS (handshake, certificates, chain of trust)
5. HTTP/1.1, HTTP/2 and HTTP/3
6. HTTP semantics (methods, status codes, headers, idempotency)
7. HTTP caching (Cache-Control, ETag, revalidation, CDNs)
8. Cookies (attributes, scope, SameSite)

### Part 2 — The browser

9. Parsing and rendering pipeline (DOM, CSSOM, layout, paint, composite)
10. The event loop (tasks, microtasks, rendering)
11. JavaScript runtime (call stack, heap, closures, garbage collection)
12. Browser storage (cookies, localStorage, sessionStorage, IndexedDB, Cache API)
13. Same-origin policy
14. Loading performance (critical path, async/defer, preload, Core Web Vitals)

### Part 3 — Web security

15. CORS (preflight, credentials, the wildcard trap)
16. CSRF (SameSite, synchronizer tokens, double-submit, header-based auth)
17. XSS (reflected, stored, DOM-based; escaping, sanitizing, Trusted Types)
18. Content Security Policy
19. Injection (SQL and command injection, parameterised queries)
20. CSV and Excel formula injection
21. Clickjacking and security headers (frame-ancestors, HSTS, and others)
22. File upload risks (type checks, magic bytes, storage, serving)
23. Server-side request forgery (SSRF)
24. Secrets and supply-chain risks

### Part 4 — Identity and access

25. Storing passwords (hashing, salting, bcrypt, Argon2)
26. Sessions vs tokens
27. JWT in depth (structure, signing, algorithm pitfalls, expiry, revocation)
28. OAuth 2.0 (authorization code flow with PKCE, scopes)
29. OpenID Connect and SSO (ID tokens, identity providers, SAML compared)
30. MFA and passkeys (WebAuthn)
31. Authorization (RBAC, ABAC, ownership checks, IDOR)

### Part 5 — APIs and backend basics

32. REST API design (resources, pagination, versioning, errors)
33. Rate limiting (algorithms, 429 and Retry-After, client vs server vs gateway)
34. Timeouts, retries and idempotency keys
35. Real-time (polling, long polling, SSE, WebSockets)
36. Validation and error handling
37. Database basics for web developers (indexes, transactions, N+1 queries)

### Part 6 — Frontend engineering

38. Rendering strategies (CSR, SSR, SSG, ISR, streaming)
39. Data fetching and client state (caching, stale-while-revalidate)
40. Accessibility fundamentals
41. Bundling and modules (ES modules, tree-shaking, code splitting)

---

## 5. Widget catalogue

Widgets are the interactive building blocks. Each is built the first time a lesson needs it.

| Widget | What it shows | First lesson that needs it |
|---|---|---|
| Step player | Step tabs, keyboard navigation, replay, pause, speed, progress | Every lesson |
| Sequence diagram | Actors with lifelines; messages animate between them | CORS |
| Request inspector | Raw HTTP request and response with highlighted, editable headers | CORS |
| Predict and quiz | Question before reveal; answer and explanation after | CORS |
| Compare table | Alternatives side by side with pros, cons, "use when" | CORS |
| Code tracer | Step through code; call stack, heap, task and microtask queues | Event loop |
| Simulator | Tick-based simulation with controls and live metrics | Rate limiting |
| Scene | Boxes (clients, servers, caches) with links and moving request dots | Rate limiting |
| Sandbox | Isolated iframe where an attack runs against a toggleable defence | XSS |
| Token decoder | Decode, edit and re-sign a JWT; see verification fail | JWT |
| Review cards | Spaced-repetition questions drawn from finished lessons | After 3 lessons |

### Simulated, not real, network

Security and protocol demos run against a **simulated browser and network model** written in TypeScript (for example, a small CORS policy engine that decides what the browser allows). This is deterministic, works offline, needs no second domain, and can explain every decision it makes. Real cross-origin demos against two deployed origins can be added later as optional extras.

---

## 6. Architecture and tech stack

| Concern | Choice | Why |
|---|---|---|
| Build | Vite | Fast, simple, already familiar |
| UI | React + TypeScript (strict) | Familiar stack; typed lesson data |
| Routing | React Router | `/:subject/:lesson/:step` deep links (see [decision 0001](decisions/0001-stack-and-structure.md)) |
| Styling | CSS modules + CSS custom properties | Design tokens, light and dark themes, no heavy framework |
| Diagrams | HTML and CSS grid components with CSS animations (see [decision 0002](decisions/0002-visuals-and-cors-model.md)) | Long labels wrap; accessible as text; no diagram library |
| Code blocks | Shiki | Accurate syntax highlighting |
| Lesson validation | zod | Schema checks in tests and at build |
| Search | MiniSearch | Small client-side index built at build time |
| Progress and notes | localStorage, with JSON export and import | No backend needed; sync can come later |
| Tests | Vitest (schema, simulators, policy engines); Playwright later | Logic is where correctness matters most |
| CI | GitHub Actions: typecheck, lint, test, build | Catch broken lessons early |
| Hosting | Vercel (static) | Free tier, preview deploys per branch |
| Code graph | graphify, post-commit hook | Keeps the knowledge graph current for AI-assisted work |

### Planned folder layout

```
dev-atlas/
  docs/
    PLAN.md              this file
    lesson-format.md     schema and authoring guide (M1)
    decisions/           short records of decisions and why
  src/
    app/                 shell, routing, layout, theme
    engine/              step player, animation loop, progress store, search
    widgets/             sequence, request, tracer, simulator, scene, sandbox, ...
    models/              simulated browser and network (CORS policy engine, cookie jar, ...)
    content/
      schema.ts
      subjects/
        web-fundamentals/
          outline.ts         parts and lesson titles
          index.ts           loaders for written lessons
          01-how-the-web-works/
          02-the-browser/
          03-web-security/
            cors.ts
            ...
  tests/
  public/
```

---

## 7. Milestones

Estimates are in focused working days. Part-time work will stretch the calendar time.

### M0 — Repository and plan (done)

- GitHub repository, README, `.gitignore`, `.gitattributes`
- graphify: `.graphifyignore`, CLAUDE.md section, post-commit hook
- This plan

### M1 — Lesson format (done)

- Finalise the schema in section 3.4 and write `docs/lesson-format.md`.
- Write the **CORS** lesson as data only, with no UI, to stress-test the schema.
- Exit: the CORS lesson file passes schema validation and reads well as plain data.
- Outcome: schema in `src/content/schema.ts`; guide in [lesson-format.md](lesson-format.md); CORS lesson with 16 steps, 8 predict questions, 5 alternatives, 6 review cards and 10 sources, status `draft`.

### M2 — Engine skeleton (done)

- Scaffold Vite, React and TypeScript; lint, format and test setup; CI.
- App shell: subject, part and lesson navigation; layout; light and dark themes.
- Step player with text, callouts, changes list and metrics panel. Visuals are placeholders.
- Progress store in localStorage.
- Exit: the CORS lesson can be read step by step in the browser.
- Outcome: home, subject, overview, step and wrap-up screens; arrow-key navigation; progress and completion in localStorage; light and dark themes; CI workflow. Visuals are static versions (message list, request view, tables, code listing) driven by the same data M3 will animate. Basic predict questions and the wrap-up were pulled forward because the lesson data already had them.

### M3 — First visuals (done)

- Sequence diagram widget with animated messages.
- Request inspector widget.
- Simulated CORS policy engine, with unit tests against the Fetch standard's rules.
- Predict and quiz, and compare table.
- Exit: the CORS lesson is fully interactive and the first deploy is live on Vercel.
- Outcome: animated sequence diagram (play, step, show all, reduced motion); CORS model in `src/models/cors/` with tests for each Fetch rule; a `playground` widget where the reader edits the `fetch()` call and the server's CORS headers and sees the trace, the raw HTTP exchanges and what JavaScript gets, with 8 presets in a new CORS step (17 steps now); Shiki syntax colours. See [decision 0002](decisions/0002-visuals-and-cors-model.md). Deployed to Vercel at https://dev-atlas-nine.vercel.app with a strict Content-Security-Policy and other security headers; see [decision 0003](decisions/0003-hosting-and-headers.md).

### M4 — Two more widget families (6–9 days)

- **Event loop** lesson, which needs the code tracer.
- **Rate limiting** lesson, which needs the simulator and scene widgets.
- Exit: three lessons, each built on a different widget family.
- Progress: rate limiting drafted with 17 steps, 6 predict questions, 5 alternatives, 7 review cards and 17 sources. Rate limit model in `src/models/rate-limit/` (five algorithms, deterministic traffic, several servers, 429 and RateLimit headers), a `simulator` widget and a `scene` widget. See [decision 0004](decisions/0004-simulator-and-scene.md).
- Redesign: each lesson now has one live figure that its steps drive (state, caption, settings, presets), with short step text and depth on demand; a vertical contents tree replaces the step tabs; the playground and simulator widgets became the CORS and rate limiting figures; both lessons rewritten. The schema sketch in section 3.4 predates this; `src/content/schema.ts` and [lesson-format.md](lesson-format.md) are current. See [decision 0005](decisions/0005-redesign-live-figure.md).

### M5 — First complete part (3–5 weeks)

- Complete **Part 3 — Web security**: the sandbox widget for XSS and CSP, plus CSRF, injection, formula injection, clickjacking, file uploads, SSRF, secrets.
- Search, review cards, notes per step.
- Exit: one full part, studied and reviewed.

### M6 onwards — Remaining parts, just in time

- Write 1–3 lessons a week alongside study, in study order.
- Each new widget is built only when a lesson needs it.

### Rough totals

| Scope | Effort |
|---|---|
| Engine and first lesson (M1–M3) | 2–3 weeks |
| First three lessons with three widget families (M1–M4) | 3–5 weeks |
| One complete part (M1–M5) | 6–10 weeks |
| Each further lesson, drafted with Claude and reviewed | 0.5–1.5 days |

---

## 8. Lesson authoring workflow

1. Pick the next lesson in study order. Collect primary sources (MDN, WHATWG, RFCs, OWASP).
2. Claude drafts the lesson file from the template and the sources.
3. Run schema validation and preview it in the app.
4. Check every claim against the sources; fix mistakes; add my own notes.
5. Mark the lesson `reviewed`. Draft lessons show a "draft" badge.

### Definition of done for a lesson

- Goals listed and linked to steps
- Every step has a visual
- At least two predict questions
- Alternatives compared with pros, cons and "use when"
- An "in practice" step with correct code or configuration, and a common mistake
- Recap with 3–5 review cards
- Sources linked
- Status `reviewed`

---

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Content volume (about 41 lessons for one subject) | Just-in-time lessons; fixed template; reuse widgets |
| AI-drafted content is subtly wrong | Sources on every step; human review before `reviewed`; tests for simulators and policy engines |
| Over-building the engine | Build a widget only when a lesson needs it |
| Scope creep into other subjects | No new subject until Web Dev Fundamentals Part 3 is complete |
| Public repo leaks employer details | Rule in CLAUDE.md; all examples written from scratch |
| Copying another course | Original text, visuals and code; inspiration credited in the README |

---

## 10. Open decisions

| Decision | Options | Decide by |
|---|---|---|
| License | None for now (all rights reserved), or MIT for code plus CC BY-NC-SA for content | Before sharing publicly |
| Styling | CSS modules (planned) or Tailwind | M2 |
| Progress sync | localStorage only (planned), or Firebase or Supabase | After M5 |
| Real cross-origin demos | Simulated only (planned), or two deployed origins | After M5 |
| Custom domain | Vercel subdomain (planned), or own domain | When deploying |

---

## 11. Later subjects

Each subject adds its own widget pack on top of the shared engine.

- **System Design**: architecture scenes with traffic, load and failure injection; capacity calculator.
- **DevOps**: pipeline timeline, container image layers, simulated terminal, Kubernetes cluster scene.
- **AI / ML**: small neural network training live in the browser, loss curves, tensor shape viewer, attention heatmap, embedding plot.
