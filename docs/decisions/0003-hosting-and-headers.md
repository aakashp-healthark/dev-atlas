# 0003 — Hosting on Vercel, with security headers

Date: 2026-12-05
Status: accepted

## Context

The site is a static Vite build with client-side routing. The plan chose Vercel for hosting. The site teaches web security, so it should send the headers its lessons recommend.

## Decisions

### Hosting

- Vercel project `dev-atlas`, production URL https://dev-atlas-nine.vercel.app (the `dev-atlas.vercel.app` name was taken).
- `vercel.json` pins the Vite framework preset, `npm run build` and the `dist` output, and rewrites every path to `index.html` so deep links such as `/web-fundamentals/cors/14` load the app.
- Production deploys come from `main`; other branches get preview deployments once the GitHub repository is connected to the project. Vercel's default deployment protection keeps previews private to the account; production is public.
- The Vercel CLI is not a project dependency. Use `npx vercel` when a manual deploy is needed.

### Headers

| Header | Value | Why |
|---|---|---|
| `Content-Security-Policy` | `default-src 'self'`, scripts from self plus the inline theme script by SHA-256 hash, styles from self, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` | No `unsafe-inline` or `unsafe-eval`. React sets inline styles through the CSSOM, which `style-src 'self'` allows. Shiki's JavaScript regex engine builds `RegExp` objects and needs no `eval`. |
| `X-Content-Type-Options` | `nosniff` | No MIME sniffing. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Source links do not leak full paths. |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isolates the browsing context from pages it opens. |
| `Permissions-Policy` | camera, microphone, geolocation, payment and USB off | The site needs none of them. |
| `Cache-Control` on `/assets/*` | one year, `immutable` | Vite fingerprints these file names. |

Vercel adds `Strict-Transport-Security` on its domains.

`tests/deploy/headers.test.ts` recomputes the hash of every inline script in `index.html` and fails if the CSP does not list it.

## Consequences

- Editing the inline theme script needs a new hash in `vercel.json`; the test says so.
- The sandbox widget planned for the XSS and CSP lessons will run attacks in iframes. That needs a deliberate CSP change (`frame-src`, and a separate origin or `sandbox` for the frames) recorded in a new decision, not a loosened `default-src`.
