# Dev Atlas

Interactive, visual courses for learning how software really works.

Live: https://dev-atlas-nine.vercel.app

Each lesson is built around one live simulation. You play it, change its settings, predict what happens next, and read short steps that tell you what to watch, with the full detail one click away.

## Subjects

| Subject | Status |
|---|---|
| Web Dev Fundamentals | In progress: 2 of 41 lessons drafted (CORS, rate limiting) |
| System Design | Later |
| DevOps | Later |
| AI / ML | Later |

Web Dev Fundamentals covers how the web works (DNS, TCP, TLS, HTTP, caching, cookies), the browser (rendering, event loop, storage, same-origin policy), web security (CORS, CSRF, XSS, CSP, injection, formula injection and more), identity and access (sessions, JWT, OAuth, OpenID Connect and SSO, passkeys), APIs and backend basics (rate limiting, retries, real-time), and frontend engineering.

## How a lesson works

Every lesson moves through the same layers:

1. **Intuition**: the problem, in one picture
2. **Mechanism**: what happens, message by message
3. **Edge cases and failure modes**: where it breaks
4. **Alternatives and trade-offs**: what else could work, and what it costs
5. **In practice**: correct code and configuration, and common mistakes
6. **Recap**: takeaways, review cards and sources

## Status

The app shell and two lessons are drafted. Every lesson page is set like a standards document: a contents tree on the left, the lesson's live figure in the middle, and the step's words on the right. The CORS lesson plays a simulated browser applying the Fetch standard to a `fetch()` call and the server's headers. The rate limiting lesson runs five limiting algorithms against different traffic, across one or several servers, and shows every request's fate and the response it gets. See [docs/PLAN.md](docs/PLAN.md) for the curriculum, architecture and milestones, and [docs/lesson-format.md](docs/lesson-format.md) for how lessons are written.

## Running it

Requires Node.js 22.22 or later.

```
npm install
npm run dev        # http://localhost:5173
npm test           # schema, model, widget and player tests
npm run validate   # check lessons only
```

## Stack

Vite, React, TypeScript, zod-validated lesson data, CSS modules, Shiki, self-hosted Source Serif 4 and JetBrains Mono, Vitest. Deployed on Vercel.

## Credits

The three-panel, simulation-first lesson format is inspired by [Designed to Scale](https://designed-to-scale.vercel.app/), an interactive system design course. All text, visuals and code in this repository are original.
