# Dev Atlas

Interactive, visual courses for learning how software really works.

Each concept is taught in depth: you step through animated diagrams, predict what happens before it happens, run attacks against toggleable defences, and compare the alternatives with their trade-offs.

## Subjects

| Subject | Status |
|---|---|
| Web Dev Fundamentals | Planning |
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

Planning. No application code yet. See [docs/PLAN.md](docs/PLAN.md) for the curriculum, lesson format, architecture and milestones.

## Planned stack

Vite, React, TypeScript, hand-written SVG animation, zod-validated lesson data, Vitest, deployed on Vercel.

## Credits

The step-through, animated-diagram format is inspired by [Designed to Scale](https://designed-to-scale.vercel.app/), an interactive system design course. All text, visuals and code in this repository are original.
