import { describe, expect, it } from 'vitest';
import { rateLimitResponse } from '../../src/models/rate-limit/headers';
import { createLimiter, type Algorithm, type Decision } from '../../src/models/rate-limit/limiters';
import {
  RateLimitScenarioSchema,
  type RateLimitScenarioInput,
} from '../../src/models/rate-limit/scenario';
import {
  generateTraffic,
  peakInWindow,
  simulateRateLimit,
} from '../../src/models/rate-limit/simulate';

const config = { limit: 5, windowMs: 1000, burst: 3 };
const run = (input: RateLimitScenarioInput) =>
  simulateRateLimit(RateLimitScenarioSchema.parse(input));

/** Sends requests at the given times and returns the decisions. */
function feed(algorithm: Algorithm, times: number[], c = config): Decision[] {
  const limiter = createLimiter(algorithm, c);
  return times.map((t) => limiter.take(t));
}

const allowed = (ds: Decision[]) => ds.map((d) => (d.allowed ? 1 : 0));

describe('fixed window', () => {
  it('allows the limit per window and resets at the window edge', () => {
    const ds = feed('fixed-window', [0, 100, 200, 300, 400, 500, 999, 1000]);
    expect(allowed(ds)).toEqual([1, 1, 1, 1, 1, 0, 0, 1]);
    expect(ds[5]).toMatchObject({ allowed: false, retryAfterMs: 500 });
    expect(ds[4]).toMatchObject({ remaining: 0 });
  });

  it('lets twice the limit through around a window edge', () => {
    const times = [900, 920, 940, 960, 980, 1000, 1020, 1040, 1060, 1080];
    expect(allowed(feed('fixed-window', times))).toEqual(Array(10).fill(1));
  });
});

describe('sliding log', () => {
  it('never allows more than the limit in any window', () => {
    // 1900 frees the slot of 900; 1901 finds the window full again (920 to 1900).
    const times = [900, 920, 940, 960, 980, 1000, 1020, 1899, 1900, 1901];
    const ds = feed('sliding-log', times);
    expect(allowed(ds)).toEqual([1, 1, 1, 1, 1, 0, 0, 0, 1, 0]);
    expect(ds[5]).toMatchObject({ allowed: false, retryAfterMs: 900 });
  });
});

describe('sliding window counter', () => {
  it('weights the previous window by its overlap', () => {
    // 5 requests in window 0. At 1250, 75% of window 0 still overlaps: estimate 3.75,
    // so one more fits (3.75 + 1 ≤ 5). At 1260 the estimate is 3.7 + 1, and the next does not.
    const ds = feed('sliding-counter', [0, 1, 2, 3, 4, 1250, 1260]);
    expect(allowed(ds)).toEqual([1, 1, 1, 1, 1, 1, 0]);
    // At 1600 the estimate is 5 × 0.4 = 2, so three more fit.
    const later = feed('sliding-counter', [0, 1, 2, 3, 4, 1600, 1601, 1602, 1603]);
    expect(allowed(later)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 0]);
  });

  it('tells a rejected client when the estimate will have room', () => {
    const limiter = createLimiter('sliding-counter', config);
    for (const t of [0, 1, 2, 3, 4, 1250]) limiter.take(t);
    const d = limiter.take(1260);
    expect(d.allowed).toBe(false);
    if (d.allowed) return;
    // Room again when 5 × (1 - e) + 1 ≤ 4, that is at e = 0.4 (t = 1400).
    expect(d.retryAfterMs).toBe(140);
    expect(limiter.take(1399).allowed).toBe(false);
    expect(limiter.take(1400).allowed).toBe(true);
  });

  it('stays close to the exact sliding log on random traffic', () => {
    const scenario = {
      limit: 10,
      windowSeconds: 10,
      traffic: 'random',
      rate: 3,
      durationSeconds: 120,
    } as const;
    const counter = run({ ...scenario, algorithm: 'sliding-counter' });
    const log = run({ ...scenario, algorithm: 'sliding-log' });
    expect(Math.abs(counter.stats.allowed - log.stats.allowed)).toBeLessThanOrEqual(
      log.stats.allowed * 0.15,
    );
  });
});

describe('token bucket', () => {
  it('allows a burst up to the capacity, then refills at the rate', () => {
    // Capacity 3, rate 5 per second: one token every 200 ms.
    const ds = feed('token-bucket', [0, 0, 0, 0, 100, 200, 399, 400]);
    expect(allowed(ds)).toEqual([1, 1, 1, 0, 0, 1, 0, 1]);
    expect(ds[3]).toMatchObject({ allowed: false, retryAfterMs: 200 });
  });

  it('treats a burst of 0 as a capacity of 1', () => {
    expect(allowed(feed('token-bucket', [0, 0], { ...config, burst: 0 }))).toEqual([1, 0]);
  });
});

describe('leaky bucket', () => {
  it('queues requests over the rate and delays them, like limit_req with burst', () => {
    // Rate 5 per second: one request every 200 ms. Queue of 3.
    const ds = feed('leaky-bucket', [0, 0, 0, 0, 0]);
    expect(allowed(ds)).toEqual([1, 1, 1, 1, 0]);
    expect(ds.slice(0, 4).map((d) => (d.allowed ? d.delayMs : -1))).toEqual([0, 200, 400, 600]);
  });

  it('rejects everything above the rate when there is no queue', () => {
    const ds = feed('leaky-bucket', [0, 100, 200, 400], { ...config, burst: 0 });
    expect(allowed(ds)).toEqual([1, 0, 1, 1]);
  });

  it('smooths a burst into an even stream', () => {
    const r = run({
      algorithm: 'leaky-bucket',
      traffic: 'bursts',
      rate: 2,
      burst: 10,
      limit: 10,
      windowSeconds: 10,
    });
    expect(r.stats.maxDelayMs).toBeGreaterThan(0);
    expect(r.stats.peakPerWindow).toBeLessThanOrEqual(r.stats.intendedPerWindow + 1);
  });
});

describe('traffic', () => {
  const options = { rate: 2, durationMs: 10_000, windowMs: 5000, limit: 5, seed: 7 };

  it('keeps the same average rate for steady and bursty traffic', () => {
    expect(generateTraffic('steady', options)).toHaveLength(20);
    expect(generateTraffic('bursts', options)).toHaveLength(20);
  });

  it('repeats random traffic for the same seed', () => {
    expect(generateTraffic('random', options)).toEqual(generateTraffic('random', options));
    expect(generateTraffic('random', options)).not.toEqual(
      generateTraffic('random', { ...options, seed: 8 }),
    );
  });

  it('counts the peak inside any window', () => {
    expect(peakInWindow([0, 500, 999, 1000, 1500], 1000)).toBe(3);
  });
});

describe('simulateRateLimit', () => {
  it('shows the fixed window boundary burst, and the sliding log preventing it', () => {
    const base = {
      traffic: 'boundary',
      limit: 10,
      windowSeconds: 10,
      durationSeconds: 30,
    } as const;
    expect(run({ ...base, algorithm: 'fixed-window' }).stats.peakPerWindow).toBe(20);
    expect(run({ ...base, algorithm: 'sliding-log' }).stats.peakPerWindow).toBe(10);
  });

  it('multiplies the limit by the instance count when counters are local', () => {
    const base = {
      traffic: 'steady',
      rate: 10,
      limit: 10,
      windowSeconds: 10,
      durationSeconds: 10,
    } as const;
    expect(run({ ...base, instances: 3, store: 'local' }).stats.allowed).toBe(30);
    expect(run({ ...base, instances: 3, store: 'shared' }).stats.allowed).toBe(10);
    expect(run({ ...base, instances: 3, store: 'local' }).samples[0]?.levels).toHaveLength(3);
  });

  it('samples the limiter level across the whole run', () => {
    const r = run({ durationSeconds: 10 });
    expect(r.samples.at(0)?.t).toBe(0);
    expect(r.samples.at(-1)?.t).toBe(10_000);
  });
});

describe('rateLimitResponse', () => {
  const scenario = RateLimitScenarioSchema.parse({ limit: 10, windowSeconds: 10 });
  const header = (message: ReturnType<typeof rateLimitResponse>, name: string) =>
    message.headers.find((h) => h.name === name)?.value;

  it('reports the policy and what is left on an allowed request', () => {
    const message = rateLimitResponse(
      {
        t: 0,
        instance: 0,
        allowed: true,
        delayMs: 0,
        retryAfterMs: null,
        remaining: 7,
        resetMs: 4200,
      },
      scenario,
    );
    expect(message.line).toBe('HTTP/1.1 200 OK');
    expect(header(message, 'RateLimit-Policy')).toBe('"default";q=10;w=10');
    expect(header(message, 'RateLimit')).toBe('"default";a=7;w=5');
    expect(header(message, 'Retry-After')).toBeUndefined();
  });

  it('answers 429 with Retry-After in whole seconds, never 0', () => {
    const rejected = (retryAfterMs: number) =>
      rateLimitResponse(
        {
          t: 0,
          instance: 0,
          allowed: false,
          delayMs: 0,
          retryAfterMs,
          remaining: 0,
          resetMs: 6000,
        },
        scenario,
      );
    expect(rejected(5100).line).toBe('HTTP/1.1 429 Too Many Requests');
    expect(header(rejected(5100), 'Retry-After')).toBe('6');
    expect(header(rejected(20), 'Retry-After')).toBe('1');
    expect(header(rejected(5100), 'RateLimit')).toBe('"default";a=0;w=6');
  });
});
