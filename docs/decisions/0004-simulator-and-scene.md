# 0004 — Rate limit simulator and scene widgets

Date: 2026-12-05
Status: accepted

## Context

The rate limiting lesson (M4) needs two things the earlier widgets cannot show: many requests over time, with each one's fate, and a picture of where in a system requests are stopped. No new dependency was added.

## Decisions

### Rate limit model (`src/models/rate-limit/`)

- Five algorithms as deterministic state machines in `limiters.ts`: fixed window, sliding log, sliding window counter, token bucket, and leaky bucket as a queue. Each answers one request at a time: allow, allow after a delay, or reject with a retry time.
- Only allowed requests are counted. A limiter that also counts rejected requests keeps a client that never stops locked out, which would make every chart look worse than real limiters behave.
- The sliding window counter weights the previous window by its overlap, as in Cloudflare's write-up. The leaky bucket follows NGINX `limit_req` with `burst`: the queue level drains at the rate, each request adds one, and a request that would take the level above the queue size is rejected.
- Traffic (`simulate.ts`) is generated, not random at run time: steady, bursts every 5 seconds, a full limit either side of each window edge, or Poisson arrivals from a seeded PRNG. The same scenario always gives the same result, so presets can be tested.
- Several server instances are simulated with round-robin balancing, and counters either shared or local to each instance.
- `headers.ts` builds the response for one request: `429` with `Retry-After` (RFC 6585, RFC 9110), and `RateLimit-Policy` and `RateLimit` from draft-ietf-httpapi-ratelimit-headers-12. The draft has changed its field names before; the code comment says so, and the lesson tells readers to check which version a client expects.

### `simulator` widget

- Schema: `{ model: 'rate-limit', presets, controls }`, a discriminated union on `model` so later lessons can add other simulators.
- One SVG chart with two plots on a shared time axis: every request as a mark, one lane per server, and the limiter's level (count, tokens or queue) as a step line against a dashed limit line. Two plots on one axis, never two y-scales.
- Marks are told apart by shape as well as colour: filled circle for allowed, hollow ring with a tail for delayed, × for rejected. The two colours, `--viz-allowed` and `--viz-rejected`, are blue and red; green and red failed the colour-vision check. Each mark has a 2px ring in the surface colour so overlapping marks stay readable.
- Hover shows a tooltip for the nearest request; click or arrow keys select one and show the exact HTTP response it would get. A table view lists every request.
- The chart measures its own width before the first paint and on resize, so it is drawn at its real size rather than scaled.
- The marks draw in from left to right once, as time passing; reduced motion turns that off.

### `scene` widget

- Nodes on a small grid (2 to 6 columns, 1 to 5 rows), links between them, and requests that travel along a path on a loop. Each request has a status: reaches its target, is stopped, fails, or gets through but should not.
- Positions are percentages, so the scene scales with its container. Dots are moved in a `requestAnimationFrame` loop through refs, not React state, so each frame does not re-render.
- The scene itself is hidden from screen readers. Every request is also listed as text below it, with its route and outcome, so nothing is shown only as motion or colour. Play and Pause control the loop; reduced motion starts it paused.
- The schema rejects nodes outside the grid and links or flows that name an unknown node.

### Lesson checks

`tests/content/rate-limiting.test.ts` runs the model on each number the lesson states (20 requests at a window edge, 49.5 in the worked example, 5 of 8 through a bucket of 5, the sixth request waiting 5 seconds, 30 through three servers) so the text and the simulator cannot drift apart.

## Consequences

- The lesson's numbers are tested, but its claims about real products (Cloudflare, Stripe, NGINX, Amazon API Gateway, GitHub) rest on the cited sources only.
- Charts of dense traffic stack marks into rows; above 10 rows they overlap. The lesson's presets stay well below that.
