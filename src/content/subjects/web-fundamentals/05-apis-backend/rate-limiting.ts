import type { LessonInput } from '../../../schema';

const rateLimiting: LessonInput = {
  id: 'rate-limiting',
  title: 'Rate limiting',
  summary:
    'How APIs cap the requests a client can make: the counting algorithms and their trade-offs, saying no with 429, clients that back off, and limits that hold across many servers.',
  level: 'intermediate',
  minutes: 35,
  prerequisites: ['http-semantics', 'rest-design'],
  status: 'draft',
  goals: [
    { text: 'Why APIs limit requests, and who counts as one client', step: 0 },
    { text: 'How fixed and sliding windows count requests', step: 2 },
    { text: 'Token and leaky buckets, and what they do with bursts', step: 6 },
    { text: 'Saying no well: 429, Retry-After and RateLimit headers', step: 9 },
    { text: 'Clients that back off with jitter', step: 10 },
    { text: 'Keeping one limit across many servers', step: 11 },
    { text: 'Where to enforce limits, and the alternatives', step: 13 },
  ],
  steps: [
    // ── 0 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'setup',
      short: 'Why',
      title: 'One client can use up what everyone shares',
      body: [
        'Every API has finite capacity: CPU, database connections, money spent on the services it calls. Without a limit, one client decides how much of that it takes.',
        'That client is not always an attacker. A buggy retry loop, a script someone forgot to stop, or a partner’s batch job can flood an API as well as a botnet guessing passwords.',
        '**Rate limiting** caps how many requests a client may make in a period of time, such as 100 per minute. Requests over the cap are rejected or delayed.',
        'It protects capacity, keeps one client from starving the rest, controls the cost of expensive operations such as sending SMS, and slows down brute-force attacks on login and one-time codes.',
      ],
      callout: {
        kind: 'insight',
        text: 'OWASP lists missing limits as API4:2023, Unrestricted Resource Consumption. Its first recommendation is to limit how often a client can call the API within a timeframe.',
      },
      visual: {
        widget: 'scene',
        data: {
          columns: 4,
          rows: 3,
          nodes: [
            { id: 'app', label: 'Your app', kind: 'client', col: 0, row: 0 },
            {
              id: 'script',
              label: 'Buggy script',
              sub: 'retries in a loop',
              kind: 'client',
              col: 0,
              row: 1,
            },
            { id: 'bot', label: 'Password guesser', kind: 'attacker', col: 0, row: 2 },
            { id: 'api', label: 'API', sub: 'no limits', kind: 'server', col: 2, row: 1 },
            { id: 'db', label: 'Database', kind: 'store', col: 3, row: 1 },
          ],
          links: [
            { from: 'app', to: 'api' },
            { from: 'script', to: 'api' },
            { from: 'bot', to: 'api' },
            { from: 'api', to: 'db' },
          ],
          flows: [
            { path: ['app', 'api', 'db'], label: 'A normal request', start: 0 },
            {
              path: ['script', 'api', 'db'],
              label: 'Retry after retry',
              start: 0.2,
              status: 'danger',
            },
            {
              path: ['script', 'api', 'db'],
              label: 'And another retry',
              start: 0.6,
              status: 'danger',
            },
            { path: ['bot', 'api', 'db'], label: 'A password guess', start: 0.4, status: 'danger' },
          ],
        },
      },
      sources: ['owasp-api4', 'stripe-rate-limiters'],
    },

    // ── 1 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'problem',
      short: 'Who',
      title: 'Who counts as one client?',
      body: [
        'A limit needs a **key**: the thing it counts requests for. The HTTP standard for 429 leaves this open. It does not say how a server identifies the client or counts its requests.',
        'The usual keys are the IP address, an API key, the user account, or the account plus an action, such as login attempts for one username.',
        'IP addresses are the weakest key. Many users can share one IPv4 address behind a carrier-grade NAT, so one user’s failed logins can lock out everyone else behind it. IPv6 clients, in the other direction, can switch between many addresses inside their network prefix.',
        'Behind a proxy or load balancer, the client’s address arrives in a header such as `X-Forwarded-For`. Anyone can send that header. Use only the addresses your own proxies added; otherwise a client changes its “IP” on every request and never hits the limit.',
        'Most APIs combine keys: a generous per-IP limit at the edge for anonymous traffic, and stricter limits per API key or per user once the request is authenticated.',
      ],
      callout: {
        kind: 'warn',
        text: 'For IPv6, limiting each address on its own is easy to bypass. Count by prefix instead, such as the /64 a home network usually gets.',
      },
      visual: {
        widget: 'compare',
        data: {
          source: 'table',
          columns: ['Key', 'Good for', 'Watch out'],
          rows: [
            {
              cells: [
                'IP address',
                'Anonymous traffic, sign-up and login pages, the edge',
                'Shared addresses behind NAT; IPv6 clients rotate addresses within a prefix',
              ],
            },
            {
              cells: [
                'API key',
                'Server-to-server clients, paid plans',
                'A leaked key spends someone else’s limit',
              ],
            },
            {
              cells: [
                'User account',
                'Logged-in actions, fairness between users',
                'Needs authentication first, so it cannot protect the login itself',
              ],
            },
            {
              cells: [
                'Account plus action',
                'Password attempts, one-time codes, sending email or SMS',
                'Many small limits to design and tune',
              ],
            },
          ],
        },
      },
      sources: [
        'rfc6585',
        'rfc6269',
        'rfc8981',
        'mdn-x-forwarded-for',
        'cloudflare-rate-limit-parameters',
      ],
    },

    // ── 2 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: 'Fixed window',
      title: 'Fixed window: one counter per period',
      body: [
        'The simplest algorithm splits time into fixed windows, such as 10:00:00 to 10:00:10, and keeps one counter per client per window. Each request adds one. Once the counter reaches the limit, requests are rejected until the next window starts and the counter resets.',
        'It needs one number per client, and a store such as Redis can do it with a single atomic increment and an expiry.',
        'In the chart, each mark is a request. The line below shows the counter climbing to the limit and dropping to zero at each window edge.',
      ],
      visual: {
        widget: 'simulator',
        data: {
          model: 'rate-limit',
          controls: ['limit', 'windowSeconds', 'rate'],
          presets: [
            {
              label: 'Over the limit',
              note: 'Limit 10 per 10 seconds, and a client sending 2 per second. Try a higher limit, or a slower client.',
              scenario: { algorithm: 'fixed-window', limit: 10, windowSeconds: 10, rate: 2 },
            },
          ],
        },
      },
      predict: {
        question:
          'The limit is 10 per 10-second window. A client sends 2 requests per second, evenly. Of the 20 requests in each window, how many are rejected?',
        options: ['None', '5', '10', 'All 20'],
        answer: 2,
        explain:
          'The first 10 in each window are allowed, which takes 5 seconds. The other 10 arrive after the counter is full and are rejected until the window resets.',
      },
      sources: ['redis-incr'],
    },

    // ── 3 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'problem',
      short: 'Edge burst',
      title: 'Twice the limit at the window edge',
      body: [
        'A fixed window only counts requests inside its own window. It does not look back.',
        'A client can send a full limit in the last second of one window, and another full limit in the first second of the next. Each window sees exactly 10 requests, so all 20 are allowed, within about 2 seconds.',
        'For a limit that protects capacity, that is up to **twice** the intended rate, arriving exactly when you hoped the limit would smooth things out.',
      ],
      visual: {
        widget: 'simulator',
        data: {
          model: 'rate-limit',
          controls: ['traffic'],
          presets: [
            {
              label: 'Boundary burst',
              note: 'Each burst straddles a window edge. Look at “Most in any 10 s”.',
              scenario: {
                algorithm: 'fixed-window',
                limit: 10,
                windowSeconds: 10,
                traffic: 'boundary',
              },
            },
          ],
        },
      },
      predict: {
        question:
          'With a fixed window of 10 requests per 10 seconds, what is the most requests the API can accept in any 10-second span?',
        options: ['10', '15', '20', 'There is no maximum'],
        answer: 2,
        explain:
          'Up to 10 at the end of one window and 10 at the start of the next. Each window stays within its limit, but together they make 20 in about two seconds.',
      },
      sources: ['cloudflare-counting'],
    },

    // ── 4 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'technique',
      short: 'Sliding log',
      title: 'Sliding log: remember every request',
      body: [
        'A sliding log keeps the time of each allowed request. For each new request, it drops the entries older than one window and counts what is left. If that is below the limit, the request is allowed and its time is added.',
        'The window now slides with the clock, so no 10-second span can ever hold more than 10 requests. The edge burst disappears.',
        'The cost is memory: one timestamp per request, per client. With a limit of 1,000 per hour and a million clients, that is a lot of timestamps to store and trim.',
      ],
      visual: {
        widget: 'simulator',
        data: {
          model: 'rate-limit',
          controls: ['algorithm', 'traffic'],
          presets: [
            {
              label: 'Sliding log',
              note: 'The same boundary traffic as before. Compare “Most in any 10 s” with the fixed window.',
              scenario: {
                algorithm: 'sliding-log',
                limit: 10,
                windowSeconds: 10,
                traffic: 'boundary',
              },
            },
            {
              label: 'Fixed window',
              scenario: {
                algorithm: 'fixed-window',
                limit: 10,
                windowSeconds: 10,
                traffic: 'boundary',
              },
            },
          ],
        },
      },
      sources: ['cloudflare-counting'],
    },

    // ── 5 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'technique',
      short: 'Sliding counter',
      title: 'Sliding window counter: two numbers, close enough',
      body: [
        'The sliding window counter keeps just two counters: the current window and the previous one. It estimates the requests in the last full window by assuming the previous window’s requests were spread evenly.',
        'Say the limit is 50 per minute, the previous minute had 42 requests, and we are 15 seconds into the current minute, which has 18 so far. Three quarters of the previous minute still overlaps the last 60 seconds, so the estimate is 42 × 0.75 + 18 = 49.5.',
        'In this simulator, a request is allowed when the estimate plus that request stays within the limit.',
      ],
      callout: {
        kind: 'insight',
        text: 'Cloudflare uses this approach. Across 400 million requests, they measured 0.003% of requests wrongly allowed or limited, compared with an exact count.',
      },
      visual: {
        widget: 'simulator',
        data: {
          model: 'rate-limit',
          controls: ['algorithm', 'traffic', 'rate'],
          presets: [
            {
              label: 'Boundary burst',
              scenario: {
                algorithm: 'sliding-counter',
                limit: 10,
                windowSeconds: 10,
                traffic: 'boundary',
              },
            },
            {
              label: 'Random traffic',
              note: 'Switch between the sliding counter and the sliding log: the counts stay close, though the estimate can let one extra request into a 10-second span.',
              scenario: {
                algorithm: 'sliding-counter',
                limit: 10,
                windowSeconds: 10,
                traffic: 'random',
                rate: 2,
                durationSeconds: 60,
              },
            },
          ],
        },
      },
      sources: ['cloudflare-counting'],
    },

    // ── 6 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'technique',
      short: 'Token bucket',
      title: 'Token bucket: allow bursts, cap the average',
      body: [
        'A token bucket holds up to a fixed number of tokens and is refilled at a steady rate. Each request takes one token. With no token left, the request is rejected.',
        'Two settings, two meanings. The **refill rate** is the long-run limit. The **bucket size** is how big a burst may be after a quiet period. A client that saved up tokens can spend them all at once.',
        'That suits real clients, which tend to be quiet and then load a page’s worth of data at once. It needs only two numbers per client: the token count and when it was last updated.',
      ],
      callout: {
        kind: 'tip',
        text: 'Stripe rate-limits with token buckets stored in Redis, and Amazon API Gateway throttles with a token bucket whose rate and burst you configure.',
      },
      visual: {
        widget: 'simulator',
        data: {
          model: 'rate-limit',
          controls: ['burst', 'rate', 'traffic'],
          presets: [
            {
              label: 'Bursts that fit',
              note: 'A bucket of 5, refilled at 1 per second. Each burst of 5 finds a full bucket.',
              scenario: {
                algorithm: 'token-bucket',
                limit: 10,
                windowSeconds: 10,
                burst: 5,
                traffic: 'bursts',
                rate: 1,
              },
            },
            {
              label: 'Bursts too big',
              note: 'Twice the traffic: the bucket empties during each burst. Try a bigger bucket.',
              scenario: {
                algorithm: 'token-bucket',
                limit: 10,
                windowSeconds: 10,
                burst: 5,
                traffic: 'bursts',
                rate: 2,
              },
            },
          ],
        },
      },
      predict: {
        question:
          'A bucket holds 5 tokens and gains 1 per second. After 10 quiet seconds, a client sends 8 requests at once. How many are allowed?',
        options: ['1', '5', '8'],
        answer: 1,
        explain:
          'The bucket is full, with 5 tokens; it never holds more than its size. The first 5 requests take them, and the other 3 arrive before a new token does.',
      },
      sources: ['stripe-rate-limiters', 'aws-api-gateway-throttling'],
    },

    // ── 7 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'technique',
      short: 'Leaky bucket',
      title: 'Leaky bucket: queue the excess',
      body: [
        'A leaky bucket lets requests out at a fixed rate, like water dripping from a hole. Requests above the rate wait in the bucket for their turn. When the bucket is full, new requests are rejected.',
        'The server sees a perfectly even stream, whatever the clients do. The price is latency: in a burst, the last request waits the longest.',
        'NGINX’s `limit_req` works this way. Its `burst` setting is the queue size, and `nodelay` serves queued requests at once instead, which makes it behave like a token bucket.',
      ],
      callout: {
        kind: 'warn',
        text: 'NGINX rejects requests over the limit with `503` by default. Set `limit_req_status 429;` so clients can tell “slow down” from “server down”.',
      },
      visual: {
        widget: 'simulator',
        data: {
          model: 'rate-limit',
          controls: ['burst', 'rate', 'traffic'],
          presets: [
            {
              label: 'Small queue',
              note: 'Rate 1 per second, queue of 5. Hollow marks waited: the line shows for how long.',
              scenario: {
                algorithm: 'leaky-bucket',
                limit: 10,
                windowSeconds: 10,
                burst: 5,
                traffic: 'bursts',
                rate: 2,
              },
            },
            {
              label: 'Big queue',
              note: 'Fewer are rejected, but the longest wait grows to about 20 seconds. A queue cannot keep up with a client that is faster than the rate on average.',
              scenario: {
                algorithm: 'leaky-bucket',
                limit: 10,
                windowSeconds: 10,
                burst: 20,
                traffic: 'bursts',
                rate: 2,
              },
            },
          ],
        },
      },
      predict: {
        question:
          'A leaky bucket lets 1 request per second through and queues up to 5. Six requests arrive at once. What happens to the sixth?',
        options: ['It is processed at once', 'It waits about 5 seconds', 'It is rejected'],
        answer: 1,
        explain:
          'The first goes straight through, and the other five wait their turn, one per second. The sixth is last in the queue. A seventh would find the queue full and be rejected.',
      },
      sources: ['nginx-limit-req'],
    },

    // ── 8 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'tradeoff',
      short: 'Compare',
      title: 'Five algorithms side by side',
      body: [
        'All five enforce “about N per period”. They differ in what they store, how exact they are at the edges, and what happens to a burst.',
        'In practice, the token bucket and the sliding window counter are the common choices for APIs: cheap to store and well behaved. Use a leaky bucket when the backend needs an even stream more than clients need fast answers.',
      ],
      visual: {
        widget: 'compare',
        data: {
          source: 'table',
          columns: ['Algorithm', 'Stores per client', 'Accuracy', 'Bursts', 'Used by'],
          rows: [
            {
              cells: [
                'Fixed window',
                'One counter',
                'Up to 2× the limit around a window edge',
                'Allowed at edges',
                'Redis INCR pattern',
              ],
              tone: 'bad',
            },
            {
              cells: [
                'Sliding log',
                'One timestamp per request',
                'Exact',
                'Never above the limit',
                '—',
              ],
            },
            {
              cells: [
                'Sliding window counter',
                'Two counters',
                'Approximate, close in practice',
                'Smoothed',
                'Cloudflare',
              ],
              tone: 'good',
            },
            {
              cells: [
                'Token bucket',
                'Token count and a time',
                'Exact, for rate plus burst',
                'Up to the bucket size, by design',
                'Stripe, Amazon API Gateway',
              ],
              tone: 'good',
            },
            {
              cells: [
                'Leaky bucket (queue)',
                'Queue level and a time',
                'Exact; output is evenly spaced',
                'Queued and delayed',
                'NGINX limit_req',
              ],
            },
          ],
        },
      },
      sources: ['cloudflare-counting', 'stripe-rate-limiters', 'nginx-limit-req', 'redis-incr'],
    },

    // ── 9 ──────────────────────────────────────────────────────────────────────
    {
      kind: 'mechanism',
      short: '429',
      title: 'Saying no: 429 and Retry-After',
      body: [
        'A rejected request gets **429 Too Many Requests**. The response may include `Retry-After`, either a number of seconds or an HTTP date, telling the client when to try again.',
        'Many APIs also report the limit on every response, so clients can slow down before they hit it. GitHub sends `x-ratelimit-limit`, `x-ratelimit-remaining` and `x-ratelimit-reset`, the reset as a Unix time in seconds.',
        'The IETF is standardising this as `RateLimit-Policy` (the quota `q` per window `w`) and `RateLimit` (the quota available now, `a`, and the seconds `w` it applies to). It is still a draft, and earlier versions used different names, so check which version a client expects.',
      ],
      callout: {
        kind: 'tip',
        text: 'Some APIs answer 403 instead of 429 for rate limits; GitHub may send either. Document what yours sends, and send `Retry-After` whenever you can.',
      },
      visual: {
        widget: 'request',
        data: {
          request: {
            line: 'GET /v1/orders HTTP/1.1',
            headers: [
              { name: 'Host', value: 'api.shop.example' },
              {
                name: 'Authorization',
                value: 'Bearer eyJhbGciOiJIUzI1NiJ9…',
                note: 'The key the limit counts',
              },
            ],
          },
          response: {
            line: 'HTTP/1.1 429 Too Many Requests',
            headers: [
              { name: 'Content-Type', value: 'application/json' },
              {
                name: 'Retry-After',
                value: '6',
                highlight: true,
                note: 'Wait 6 seconds before retrying',
              },
              {
                name: 'RateLimit-Policy',
                value: '"default";q=10;w=10',
                highlight: true,
                note: 'Draft standard: a quota of 10 per 10-second window',
              },
              {
                name: 'RateLimit',
                value: '"default";a=0;w=6',
                highlight: true,
                note: 'Nothing available for the next 6 seconds',
              },
            ],
            body: '{"error":"too_many_requests","retry_after":6}',
          },
          verdict: { allowed: false, text: 'Over the limit. Wait 6 seconds, then retry.' },
        },
      },
      predict: {
        question: 'A response says 429 with Retry-After: 6. What should a well-behaved client do?',
        options: ['Retry at once', 'Wait 6 seconds, then retry', 'Give up for good'],
        answer: 1,
        explain:
          'The server has said exactly when it expects capacity. Retrying sooner only adds load and gets another 429.',
      },
      sources: [
        'rfc6585',
        'rfc9110-retry-after',
        'mdn-429',
        'github-rest-limits',
        'ietf-ratelimit-headers',
      ],
    },

    // ── 10 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'practice',
      short: 'Clients',
      title: 'Clients that back off',
      body: [
        'When many clients are rejected at the same moment and all retry after the same delay, they arrive together again. Each retry wave hits the limit like the first.',
        'Good clients honour `Retry-After` when it is there. Otherwise they wait exponentially longer between attempts, with **jitter**: a random part of the wait, so retries spread out instead of lining up.',
        'Only retry requests that are safe to repeat, and stop after a few attempts.',
      ],
      callout: {
        kind: 'insight',
        text: 'AWS compared full, equal and decorrelated jitter. All beat backoff without jitter; equal jitter did worst of the three, and full jitter did the least work.',
      },
      visual: {
        widget: 'code',
        data: {
          language: 'ts',
          code: `export async function fetchWithRetry(url: string, init: RequestInit = {}, attempts = 5) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, init);
    const retryable = response.status === 429 || response.status === 503;
    if (!retryable || attempt === attempts) return response;

    // Prefer the server's answer; otherwise back off exponentially, with full jitter.
    const hint = retryAfterMs(response.headers.get('Retry-After'));
    const ceiling = Math.min(30_000, 500 * 2 ** attempt);
    const wait = hint ?? Math.random() * ceiling;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

/** Retry-After is either delay-seconds or an HTTP date. */
function retryAfterMs(value: string | null): number | null {
  if (value === null) return null;
  if (/^\\d+$/.test(value)) return Number(value) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}`,
          highlight: [8, 10],
          caption:
            'Waits for `Retry-After` when the server sends it, and otherwise a random time up to an exponentially growing ceiling.',
        },
      },
      sources: ['aws-backoff-jitter', 'rfc9110-retry-after'],
    },

    // ── 11 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'problem',
      short: 'Many servers',
      title: 'Three servers, three limits',
      body: [
        'Behind a load balancer, an API usually runs as several instances. If each keeps its counters in its own memory, each enforces the limit on its own share of the traffic.',
        'With round-robin balancing and three instances, a client gets three times the limit. Counters also reset whenever an instance restarts or scales out.',
        'Switch the counters to a shared store, and the limit holds again, whatever the number of servers.',
      ],
      visual: {
        widget: 'simulator',
        data: {
          model: 'rate-limit',
          controls: ['instances', 'store'],
          presets: [
            {
              label: 'Local counters',
              note: 'Each server counts only the requests it sees. Compare “Allowed” with a shared store.',
              scenario: {
                algorithm: 'fixed-window',
                limit: 10,
                windowSeconds: 10,
                traffic: 'steady',
                rate: 4,
                instances: 3,
                store: 'local',
              },
            },
          ],
        },
      },
      predict: {
        question:
          'Three servers sit behind a round-robin load balancer. Each has its own counter, limited to 10 requests per 10 seconds. How many requests can one client get through per window?',
        options: ['10', 'About 30', 'Unlimited'],
        answer: 1,
        explain:
          'Round-robin sends a third of the client’s requests to each server, and each server allows 10. Together that is 30.',
      },
      sources: ['stripe-rate-limiters'],
    },

    // ── 12 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'defense',
      short: 'Shared store',
      title: 'Counting in a shared store, atomically',
      body: [
        'Keep the counters in a store every instance can reach, usually Redis. The catch is concurrency: two servers that read the count, add one and write it back can both see 9, and both allow the tenth request.',
        'Redis `INCR` adds and returns the new value in one atomic step. The count also needs an expiry, and Redis’s own documentation points out the race: a client that runs `INCR` but crashes before `EXPIRE` leaves a key that never expires. Run both in one Lua script, or in a `MULTI`/`EXEC` transaction.',
        'Decide what happens when the store is down. **Fail open** keeps the API up without limits; **fail closed** keeps the limit and rejects everything. Most APIs fail open for general limits and closed for security limits such as login attempts.',
      ],
      callout: {
        kind: 'tip',
        text: 'The store is now on every request’s path. Keep it close to the servers, and keep the script short.',
      },
      visual: {
        widget: 'code',
        data: {
          language: 'ts',
          code: `import type Redis from 'ioredis';

// Runs atomically in Redis: INCR and EXPIRE cannot be split by a crash or another request.
const FIXED_WINDOW = \`
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return { count, redis.call('TTL', KEYS[1]) }
\`;

export async function checkLimit(redis: Redis, key: string, limit: number, windowSeconds: number) {
  const window = Math.floor(Date.now() / 1000 / windowSeconds);
  const [count, ttl] = (await redis.eval(
    FIXED_WINDOW,
    1,
    \`ratelimit:\${key}:\${window}\`,
    windowSeconds,
  )) as [number, number];

  return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetSeconds: ttl };
}`,
          highlight: [5, 6, 7],
          caption:
            'A fixed window in Redis with the `ioredis` client. The key includes the window number, so each window starts from zero.',
        },
      },
      sources: ['redis-incr'],
    },

    // ── 13 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'tradeoff',
      short: 'Where',
      title: 'Where to enforce the limit',
      body: [
        'Limits work best in layers, each counting what it can see.',
        '- **The edge** (a CDN or WAF) sees IP addresses and absorbs floods before they reach you, but cannot see users or plans.\n- **The API gateway** sees API keys and can enforce plan quotas the same way for every service.\n- **The application** sees the user and the action, so it can limit password attempts per account or the cost of an expensive report.',
        'Put coarse, cheap limits early and precise limits late. A request rejected at the edge costs almost nothing; one rejected in the application has already used a connection and a worker.',
      ],
      visual: {
        widget: 'scene',
        data: {
          columns: 4,
          rows: 3,
          nodes: [
            { id: 'app', label: 'Mobile app', kind: 'client', col: 0, row: 0 },
            { id: 'bots', label: 'Botnet', kind: 'attacker', col: 0, row: 2 },
            { id: 'edge', label: 'CDN / WAF', sub: 'per IP', kind: 'edge', col: 1, row: 1 },
            {
              id: 'gateway',
              label: 'API gateway',
              sub: 'per API key',
              kind: 'gateway',
              col: 2,
              row: 1,
            },
            { id: 'api', label: 'API', sub: 'per user and action', kind: 'server', col: 3, row: 1 },
            { id: 'redis', label: 'Redis', sub: 'shared counters', kind: 'store', col: 3, row: 2 },
          ],
          links: [
            { from: 'app', to: 'edge' },
            { from: 'bots', to: 'edge' },
            { from: 'edge', to: 'gateway' },
            { from: 'gateway', to: 'api' },
            { from: 'gateway', to: 'redis' },
            { from: 'api', to: 'redis' },
          ],
          flows: [
            { path: ['app', 'edge', 'gateway', 'api'], label: 'A normal request', start: 0 },
            {
              path: ['bots', 'edge'],
              label: 'A flood from one network',
              status: 'blocked',
              start: 0.3,
            },
            {
              path: ['app', 'edge', 'gateway'],
              label: 'A free plan over its quota',
              status: 'blocked',
              start: 1.4,
            },
            {
              path: ['app', 'edge', 'gateway', 'api'],
              label: 'A sixth wrong password',
              status: 'blocked',
              start: 2.6,
            },
          ],
        },
      },
      sources: ['owasp-api4', 'cloudflare-rate-limit-parameters', 'aws-api-gateway-throttling'],
    },

    // ── 14 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'practice',
      short: 'Simulator',
      title: 'Try it: tune a limiter',
      body: [
        'Every setting is open now. Pick a scenario, predict what changes, then check the chart and the counts.',
        'Click a request in the chart, or focus the chart and use the arrow keys, to see the exact response the API would send it.',
      ],
      callout: {
        kind: 'tip',
        text: 'Things to try: make a token bucket reject nothing without raising its rate; find the queue size where a leaky bucket stops rejecting; make local counters with one server behave like a shared store.',
      },
      visual: {
        widget: 'simulator',
        data: {
          model: 'rate-limit',
          presets: [
            {
              label: 'Steady, over the limit',
              scenario: { algorithm: 'fixed-window', limit: 10, windowSeconds: 10, rate: 2 },
            },
            {
              label: 'Edge burst',
              scenario: {
                algorithm: 'fixed-window',
                limit: 10,
                windowSeconds: 10,
                traffic: 'boundary',
              },
            },
            {
              label: 'Bursty client',
              scenario: { algorithm: 'token-bucket', burst: 5, traffic: 'bursts', rate: 2 },
            },
            {
              label: 'Smooth with a queue',
              scenario: { algorithm: 'leaky-bucket', burst: 5, traffic: 'bursts', rate: 2 },
            },
            {
              label: 'Three servers',
              scenario: { algorithm: 'fixed-window', rate: 4, instances: 3, store: 'local' },
            },
          ],
        },
      },
      sources: ['cloudflare-counting', 'nginx-limit-req'],
    },

    // ── 15 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'tradeoff',
      short: 'Alternatives',
      title: 'Other ways to protect an API',
      body: [
        'A request rate limit is one tool among several. Stripe, for example, runs two kinds of rate limiter next to two load shedders that protect the whole fleet when it is overloaded.',
        'Some APIs count cost instead of requests. GitHub’s GraphQL API gives each query a point cost based on how much data it asks for, and limits the points a user can spend per hour.',
        'The table compares rate limiting with the tools it is usually combined with.',
      ],
      visual: { widget: 'compare', data: { source: 'alternatives' } },
      sources: ['stripe-rate-limiters', 'github-graphql-limits'],
    },

    // ── 16 ─────────────────────────────────────────────────────────────────────
    {
      kind: 'recap',
      short: 'Recap',
      title: 'Recap',
      body: [
        'Pick the key first, then the algorithm. Answer with 429 and `Retry-After`, count in a shared store when there is more than one server, and expect clients to back off with jitter.',
      ],
      visual: {
        widget: 'compare',
        data: {
          source: 'table',
          columns: ['Question', 'Usual answer'],
          rows: [
            { cells: ['What do we count?', 'Per API key or user; per IP only at the edge'] },
            { cells: ['Which algorithm?', 'Token bucket or sliding window counter'] },
            { cells: ['What do we send?', '429, Retry-After, and the limit on every response'] },
            { cells: ['Where do counters live?', 'A shared store, updated atomically'] },
            {
              cells: ['What do clients do?', 'Honour Retry-After; otherwise back off with jitter'],
            },
            { cells: ['Where do we enforce?', 'In layers: edge, gateway, application'] },
          ],
        },
      },
      sources: ['rfc6585', 'aws-backoff-jitter', 'redis-incr'],
    },
  ],
  alternatives: [
    {
      name: 'Request rate limits',
      howItWorks: 'Count requests per key over time, with one of the algorithms in this lesson.',
      pros: ['Simple to explain and to document', 'Stops floods, scraping and brute force early'],
      cons: [
        'Treats a cheap request and an expensive one the same',
        'Does not protect the service when many well-behaved clients arrive at once',
      ],
      useWhen: 'Almost always, as the first layer.',
    },
    {
      name: 'Concurrency limits',
      howItWorks: 'Cap how many requests a client may have in progress at once, not per second.',
      pros: ['Protects slow, expensive endpoints', 'Adapts on its own when responses slow down'],
      cons: [
        'Does not cap the total volume of fast requests',
        'A slot must be released even when a request crashes',
      ],
      useWhen: 'Endpoints whose cost depends on how long they run.',
    },
    {
      name: 'Quotas',
      howItWorks: 'A larger allowance per day or month, tied to a plan or a bill.',
      pros: ['Matches business terms', 'Easy for customers to understand'],
      cons: [
        'Does nothing about a spike within the period',
        'Needs reporting and warnings near the cap',
      ],
      useWhen: 'Paid or metered APIs, alongside a short-term rate limit.',
    },
    {
      name: 'Load shedding',
      howItWorks:
        'When the whole service is overloaded, drop lower-priority traffic first, whoever sends it.',
      pros: ['Protects the service from any cause of overload', 'Keeps critical requests working'],
      cons: [
        'Affects well-behaved clients too',
        'Needs a clear priority for every kind of request',
      ],
      useWhen: 'Large services that must stay up under any load.',
    },
    {
      name: 'Queues and background jobs',
      howItWorks:
        'Accept the work, answer 202 Accepted, and process it from a queue at your own pace.',
      pros: ['No rejected work', 'The backend sees a smooth, controllable stream'],
      cons: [
        'Results arrive later, so clients must poll or be notified',
        'Queues can grow without bound',
      ],
      useWhen: 'Slow or bulk operations, such as imports, exports and reports.',
    },
  ],
  reviewCards: [
    {
      q: 'Why can a fixed window let through twice its limit?',
      a: 'It only counts inside each window. A full limit at the end of one window and another at the start of the next are both allowed, within seconds of each other.',
    },
    {
      q: 'What do the two settings of a token bucket control?',
      a: 'The refill rate is the long-run limit; the bucket size is the largest burst allowed after a quiet period.',
    },
    {
      q: 'How does a leaky bucket differ from a token bucket?',
      a: 'It queues requests above the rate and releases them evenly, adding delay. A token bucket lets a burst through at once, up to its size.',
    },
    {
      q: 'Which status code and header should a rate-limited response use?',
      a: '429 Too Many Requests, with Retry-After in seconds or as an HTTP date.',
    },
    {
      q: 'Why do clients add jitter to their backoff?',
      a: 'So clients rejected together do not all retry at the same moment and hit the limit again in a wave.',
    },
    {
      q: 'Why do counters kept in each server’s memory fail behind a load balancer?',
      a: 'Each server sees only part of the traffic, so the effective limit is multiplied by the number of servers, and counters reset on restart.',
    },
    {
      q: 'What is the race between INCR and EXPIRE in Redis, and the fix?',
      a: 'A crash between the two leaves a counter with no expiry. Run them together in a Lua script or a MULTI/EXEC transaction.',
    },
  ],
  sources: [
    {
      id: 'owasp-api4',
      title: 'OWASP API4:2023 Unrestricted Resource Consumption',
      url: 'https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/',
    },
    {
      id: 'rfc6585',
      title: 'RFC 6585, section 4: 429 Too Many Requests',
      url: 'https://www.rfc-editor.org/rfc/rfc6585.html#section-4',
    },
    {
      id: 'rfc9110-retry-after',
      title: 'RFC 9110: Retry-After',
      url: 'https://www.rfc-editor.org/rfc/rfc9110.html#field.retry-after',
    },
    {
      id: 'mdn-429',
      title: 'MDN: 429 Too Many Requests',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429',
    },
    {
      id: 'ietf-ratelimit-headers',
      title: 'IETF draft: RateLimit header fields for HTTP',
      url: 'https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/',
    },
    {
      id: 'github-rest-limits',
      title: 'GitHub Docs: Rate limits for the REST API',
      url: 'https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api',
    },
    {
      id: 'github-graphql-limits',
      title: 'GitHub Docs: Rate limits and query limits for the GraphQL API',
      url: 'https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api',
    },
    {
      id: 'mdn-x-forwarded-for',
      title: 'MDN: X-Forwarded-For',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Forwarded-For',
    },
    {
      id: 'rfc6269',
      title: 'RFC 6269: Issues with IP address sharing',
      url: 'https://www.rfc-editor.org/rfc/rfc6269.html#section-13.1',
    },
    {
      id: 'rfc8981',
      title: 'RFC 8981: Temporary address extensions for IPv6',
      url: 'https://www.rfc-editor.org/rfc/rfc8981',
    },
    {
      id: 'cloudflare-rate-limit-parameters',
      title: 'Cloudflare WAF: Rate limiting parameters',
      url: 'https://developers.cloudflare.com/waf/rate-limiting-rules/parameters/',
    },
    {
      id: 'cloudflare-counting',
      title: 'Cloudflare: How we built rate limiting capable of scaling to millions of domains',
      url: 'https://blog.cloudflare.com/counting-things-a-lot-of-different-things/',
    },
    {
      id: 'stripe-rate-limiters',
      title: 'Stripe: Scaling your API with rate limiters',
      url: 'https://stripe.com/blog/rate-limiters',
    },
    {
      id: 'aws-api-gateway-throttling',
      title: 'Amazon API Gateway: Throttle requests to your REST APIs',
      url: 'https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html',
    },
    {
      id: 'nginx-limit-req',
      title: 'NGINX: Module ngx_http_limit_req_module',
      url: 'https://nginx.org/en/docs/http/ngx_http_limit_req_module.html',
    },
    {
      id: 'redis-incr',
      title: 'Redis: INCR, pattern: rate limiter',
      url: 'https://redis.io/docs/latest/commands/incr/',
    },
    {
      id: 'aws-backoff-jitter',
      title: 'AWS Architecture Blog: Exponential Backoff and Jitter',
      url: 'https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/',
    },
  ],
};

export default rateLimiting;
