import { describe, expect, it } from 'vitest';
import { parseLesson } from '../../src/content/registry';
import input from '../../src/content/subjects/web-fundamentals/05-apis-backend/rate-limiting';
import { rateLimitResponse } from '../../src/models/rate-limit/headers';
import { createLimiter } from '../../src/models/rate-limit/limiters';
import {
  RateLimitScenarioSchema,
  type RateLimitScenario,
} from '../../src/models/rate-limit/scenario';
import {
  simulateRateLimit,
  type RateLimitRun,
  type RequestResult,
} from '../../src/models/rate-limit/simulate';

/**
 * The rate limiting lesson states numbers in its text, figure captions, preset notes
 * and predictions. These tests run the figure states and presets the lesson defines
 * through the model, so the prose and the figure cannot drift apart.
 */
const lesson = parseLesson(input);
const second = 1000;

/** Steps that set the figure, with the scenarios their state and presets run. */
function figures() {
  return lesson.steps.flatMap((step) =>
    step.figure
      ? [
          {
            step,
            figure: step.figure,
            state: RateLimitScenarioSchema.parse(step.figure.state),
            presets: step.figure.presets.map((p) => ({
              ...p,
              scenario: RateLimitScenarioSchema.parse(p.state),
            })),
          },
        ]
      : [],
  );
}

function figureOf(short: string) {
  const found = figures().find((f) => f.step.short === short);
  if (!found) throw new Error(`no step "${short}" sets the figure`);
  return found;
}

/** The scenario a step's figure starts with, or one of its presets by label. */
function scenario(short: string, preset?: string): RateLimitScenario {
  const figure = figureOf(short);
  if (preset === undefined) return figure.state;
  const found = figure.presets.find((p) => p.label === preset);
  if (!found) throw new Error(`step "${short}" has no preset "${preset}"`);
  return found.scenario;
}

const run = (short: string, preset?: string) => simulateRateLimit(scenario(short, preset));

/** Requests that arrived in [from, to). */
const between = (r: RateLimitRun, from: number, to: number) =>
  r.requests.filter((q) => q.t >= from && q.t < to);

/** Requests grouped by the 5-second period of the "bursts" traffic pattern. */
function bursts(r: RateLimitRun): RequestResult[][] {
  const groups: RequestResult[][] = [];
  for (const q of r.requests) (groups[Math.floor(q.t / (5 * second))] ??= []).push(q);
  return groups;
}

const header = (q: RequestResult, s: RateLimitScenario, name: string) =>
  rateLimitResponse(q, s).headers.find((h) => h.name === name)?.value;

describe('rate limiting lesson, figure', () => {
  it('parses, and the first step sets the figure with no limit', () => {
    expect(lesson.figure.model).toBe('rate-limit');
    expect(lesson.steps[0]?.figure).toBeDefined();
    expect(scenario('Why').algorithm).toBe('none');
  });

  it('has presets that each give a different result, and differ from the step’s own state', () => {
    for (const { step, state, presets } of figures()) {
      const runs = [state, ...presets.map((p) => p.scenario)].map((s) =>
        JSON.stringify(simulateRateLimit(s).requests),
      );
      expect(new Set(runs).size, `step "${step.short}" repeats a state`).toBe(runs.length);
    }
  });

  it('has presets that give the same scenario over the defaults or over the step’s state', () => {
    for (const { step, figure } of figures()) {
      for (const p of figure.presets) {
        expect(
          RateLimitScenarioSchema.parse({ ...figure.state, ...p.state }),
          `step "${step.short}", preset "${p.label}"`,
        ).toEqual(RateLimitScenarioSchema.parse(p.state));
      }
    }
  });
});

describe('rate limiting lesson, why limit', () => {
  it('no limit: 10 requests per second, and every one reaches the API', () => {
    const r = run('Why');
    expect(scenario('Why').rate).toBe(10);
    expect(r.stats.sent).toBe(300);
    expect(r.stats.rejected).toBe(0);
  });

  it('a steady app at one per second is also never rejected', () => {
    const s = scenario('Why', 'A steady app');
    expect(s).toMatchObject({ algorithm: 'none', rate: 1 });
    expect(simulateRateLimit(s).stats.rejected).toBe(0);
  });

  it('the same script, limited to 10 per 10 seconds: 30 of 300 get through, the rest get 429', () => {
    const s = scenario('Why', 'The same script, limited');
    expect(s).toMatchObject({ limit: 10, windowSeconds: 10, rate: 10 });
    const r = simulateRateLimit(s);
    expect(r.stats.sent).toBe(300);
    expect(r.stats.allowed).toBe(30);
    for (const q of r.requests.filter((q) => !q.allowed)) {
      expect(rateLimitResponse(q, s).line).toContain('429');
    }
  });
});

describe('rate limiting lesson, fixed window', () => {
  it('fixed window: 10 of the 20 requests in each window are rejected', () => {
    const s = scenario('Fixed window');
    expect(s).toMatchObject({ algorithm: 'fixed-window', limit: 10, windowSeconds: 10, rate: 2 });
    const r = simulateRateLimit(s);
    for (let w = 0; w < 3; w++) {
      const window = between(r, w * 10 * second, (w + 1) * 10 * second);
      expect(window).toHaveLength(20);
      expect(window.filter((q) => !q.allowed)).toHaveLength(10);
    }
  });

  it('the counter reaches 10 about halfway through each window, then rejects until the window ends', () => {
    const r = run('Fixed window');
    for (let w = 0; w < 3; w++) {
      const start = w * 10 * second;
      const window = between(r, start, start + 10 * second);
      const tenth = window[9];
      expect(window.slice(0, 10).every((q) => q.allowed)).toBe(true);
      expect(window.slice(10).every((q) => !q.allowed)).toBe(true);
      expect((tenth?.t ?? 0) - start).toBeGreaterThanOrEqual(4 * second);
      expect((tenth?.t ?? 0) - start).toBeLessThanOrEqual(5 * second);
    }
  });

  it('a slower client sends exactly 10 per window, and none are rejected', () => {
    const r = run('Fixed window', 'A slower client');
    expect(between(r, 0, 10 * second)).toHaveLength(10);
    expect(r.stats.rejected).toBe(0);
  });

  it('with a limit of 20, all 20 requests in each window fit', () => {
    const r = run('Fixed window', 'A higher limit');
    expect(between(r, 0, 10 * second)).toHaveLength(20);
    expect(r.stats.rejected).toBe(0);
  });
});

describe('rate limiting lesson, edge burst and sliding windows', () => {
  it('boundary traffic: 10 just before each window edge and 10 just after', () => {
    const r = run('Edge burst');
    for (const edge of [10 * second, 20 * second]) {
      expect(between(r, edge - second, edge)).toHaveLength(10);
      expect(between(r, edge, edge + second)).toHaveLength(10);
    }
  });

  it('fixed window: boundary traffic gets 20 requests into one 10-second span', () => {
    expect(run('Edge burst').stats.peakPerWindow).toBe(20);
    expect(run('Sliding log', 'Fixed window').stats.peakPerWindow).toBe(20);
    expect(run('Sliding log').stats.peakPerWindow).toBe(10);
  });

  it('fixed window: around the edge at 10 s, all 20 are allowed within about 2 seconds', () => {
    const around = between(run('Edge burst'), 9 * second, 11 * second);
    expect(around).toHaveLength(20);
    expect(around.every((q) => q.allowed)).toBe(true);
    expect((around.at(-1)?.t ?? 0) - (around[0]?.t ?? 0)).toBeLessThan(2 * second);
  });

  it('fixed window with steady traffic never has more than 10 in a 10-second span', () => {
    expect(run('Edge burst', 'Steady traffic').stats.peakPerWindow).toBe(10);
  });

  it('sliding log: the burst just after the edge is rejected, the 10 before it allowed', () => {
    const r = run('Sliding log');
    expect(between(r, 9 * second, 10 * second).every((q) => q.allowed)).toBe(true);
    const after = between(r, 10 * second, 11 * second);
    expect(after).toHaveLength(10);
    expect(after.every((q) => !q.allowed)).toBe(true);
  });

  it('sliding counter keeps the edge bursts to 10 in any 10 seconds', () => {
    expect(scenario('Sliding counter').traffic).toBe('boundary');
    expect(run('Sliding counter').stats.peakPerWindow).toBe(10);
  });

  it('sliding counter: the worked example estimates 49.5', () => {
    // 42 in the previous minute, 18 so far, 15 s into the current minute.
    const limiter = createLimiter('sliding-counter', {
      limit: 100,
      windowMs: 60 * second,
      burst: 0,
    });
    for (let i = 0; i < 42; i++) limiter.take(i * 100);
    for (let i = 0; i < 18; i++) limiter.take(60 * second + i * 100);
    expect(limiter.level(75 * second)).toBeCloseTo(49.5);
  });

  it('random traffic: the counter stays close to the log, but lets one extra into a 10-second span', () => {
    const counter = run('Sliding counter', 'Random traffic');
    const log = run('Sliding counter', 'Sliding log, random traffic');
    expect(scenario('Sliding counter', 'Random traffic').durationSeconds).toBe(60);
    expect(counter.requests.map((q) => q.t)).toEqual(log.requests.map((q) => q.t));
    expect(counter.stats.peakPerWindow).toBe(11);
    expect(log.stats.peakPerWindow).toBe(10);
    expect(Math.abs(counter.stats.allowed - log.stats.allowed)).toBeLessThanOrEqual(
      counter.stats.sent * 0.05,
    );
  });
});

describe('rate limiting lesson, buckets', () => {
  it('token bucket: bursts of 5 find the bucket back at 5 tokens, and nothing is rejected', () => {
    const s = scenario('Token bucket');
    expect(s).toMatchObject({ burst: 5, limit: 10, windowSeconds: 10 }); // 1 token per second
    const r = simulateRateLimit(s);
    expect(r.stats.rejected).toBe(0);
    for (const burst of bursts(r)) {
      expect(burst).toHaveLength(5);
      // The first request takes one of 5 tokens.
      expect(burst[0]?.remaining).toBe(4);
    }
  });

  it('token bucket: bursts of 10 run the bucket dry halfway through each one', () => {
    for (const burst of bursts(run('Token bucket', 'Bursts too big'))) {
      expect(burst.map((q) => q.allowed)).toEqual([
        ...Array(5).fill(true),
        ...Array(5).fill(false),
      ]);
    }
  });

  it('token bucket: a bucket of 10 takes the first burst whole, then 5 of each later one', () => {
    const [first, ...later] = bursts(run('Token bucket', 'A bigger bucket'));
    expect(first?.every((q) => q.allowed)).toBe(true);
    expect(first).toHaveLength(10);
    for (const burst of later) expect(burst.filter((q) => q.allowed)).toHaveLength(5);
  });

  it('token bucket: a full bucket of 5 lets 5 of 8 simultaneous requests through', () => {
    const limiter = createLimiter('token-bucket', { limit: 10, windowMs: 10 * second, burst: 5 });
    const t = 10 * second;
    const results = Array.from({ length: 8 }, () => limiter.take(t));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });

  it('leaky bucket: bursts of 10, and the last request let in from each waits about 5 seconds', () => {
    const r = run('Leaky bucket');
    expect(scenario('Leaky bucket')).toMatchObject({ burst: 5, limit: 10, windowSeconds: 10 });
    expect(r.stats.rejected).toBeGreaterThan(0);
    for (const burst of bursts(r)) {
      expect(burst).toHaveLength(10);
      const waits = burst.filter((q) => q.allowed).map((q) => q.delayMs);
      expect(Math.max(...waits)).toBeGreaterThan(4.5 * second);
      expect(Math.max(...waits)).toBeLessThanOrEqual(5 * second);
    }
  });

  it('leaky bucket: the sixth of six simultaneous requests waits about 5 seconds', () => {
    const limiter = createLimiter('leaky-bucket', { limit: 10, windowMs: 10 * second, burst: 5 });
    const results = Array.from({ length: 7 }, () => limiter.take(0));
    const sixth = results[5];
    expect(sixth?.allowed).toBe(true);
    expect(sixth?.allowed && sixth.delayMs).toBe(5 * second);
    expect(results[6]?.allowed).toBe(false);
  });

  it('leaky bucket: a bigger queue rejects fewer, but a client faster than the rate still overflows it', () => {
    const small = run('Leaky bucket');
    const big = run('Leaky bucket', 'Big queue');
    expect(big.stats.rejected).toBeGreaterThan(0);
    expect(big.stats.rejected).toBeLessThan(small.stats.rejected);
    // "The longest wait grows to about 20 seconds."
    expect(big.stats.maxDelayMs).toBeGreaterThan(18 * second);
    expect(big.stats.maxDelayMs).toBeLessThanOrEqual(20 * second);
  });

  it('leaky bucket: bursts of 5 fit the queue, and the last of each waits about 4 seconds', () => {
    const r = run('Leaky bucket', 'A slower client');
    expect(r.stats.rejected).toBe(0);
    for (const burst of bursts(r)) {
      expect(burst).toHaveLength(5);
      const last = burst.at(-1)?.delayMs ?? 0;
      expect(last).toBeGreaterThan(3.5 * second);
      expect(last).toBeLessThan(4.5 * second);
    }
  });
});

describe('rate limiting lesson, five algorithms compared', () => {
  const peak = (preset?: string) => run('Compare', preset).stats.peakPerWindow;

  it('runs all five on the same random arrivals', () => {
    const presets = figureOf('Compare').presets;
    const algorithms = [scenario('Compare'), ...presets.map((p) => p.scenario)].map(
      (s) => s.algorithm,
    );
    expect(new Set(algorithms)).toEqual(
      new Set(['fixed-window', 'sliding-log', 'sliding-counter', 'token-bucket', 'leaky-bucket']),
    );
    const arrivals = (preset?: string) =>
      JSON.stringify(run('Compare', preset).requests.map((q) => q.t));
    for (const p of presets) expect(arrivals(p.label)).toBe(arrivals());
  });

  it('token bucket of 5 at 1 per second: up to 14 in a span, within the rate plus the bucket', () => {
    const s = scenario('Compare');
    expect(s).toMatchObject({ algorithm: 'token-bucket', burst: 5, limit: 10, rate: 2 });
    expect(peak()).toBe(14);
    expect(peak()).toBeLessThanOrEqual(s.limit + s.burst);
  });

  it('the fixed window lets 16 into one span, the log 10, the counter 11', () => {
    expect(peak('Fixed window')).toBe(16);
    expect(peak('Sliding log')).toBe(10);
    expect(peak('Sliding window counter')).toBe(11);
  });

  it('the leaky bucket keeps to 10, and is the only one that makes requests wait, up to 5 s', () => {
    const leaky = run('Compare', 'Leaky bucket (queue)');
    expect(leaky.stats.peakPerWindow).toBeLessThanOrEqual(10);
    expect(leaky.stats.maxDelayMs).toBeGreaterThan(4.5 * second);
    expect(leaky.stats.maxDelayMs).toBeLessThanOrEqual(5 * second);
    for (const p of figureOf('Compare').presets.filter((p) => p.label !== 'Leaky bucket (queue)')) {
      expect(run('Compare', p.label).stats.maxDelayMs, p.label).toBe(0);
    }
    expect(run('Compare').stats.maxDelayMs).toBe(0);
  });
});

describe('rate limiting lesson, 429 responses', () => {
  it('half of each window’s requests get 429, with Retry-After counting down to the next window', () => {
    const s = scenario('429');
    const r = simulateRateLimit(s);
    for (let w = 0; w < 3; w++) {
      const window = between(r, w * 10 * second, (w + 1) * 10 * second);
      const rejected = window.filter((q) => !q.allowed);
      expect(rejected).toHaveLength(window.length / 2);
      for (const q of window.filter((q) => q.allowed)) {
        expect(rateLimitResponse(q, s).line).toBe('HTTP/1.1 200 OK');
        expect(header(q, s, 'RateLimit')).toBeDefined();
      }
      const retry = rejected.map((q) => Number(header(q, s, 'Retry-After')));
      expect(rejected.every((q) => rateLimitResponse(q, s).line.includes('429'))).toBe(true);
      expect(retry[0]).toBe(5);
      expect(retry.at(-1)).toBe(1);
      expect(retry).toEqual([...retry].sort((a, b) => b - a));
    }
  });

  it('token bucket: Retry-After is 1 second, the wait for the next token', () => {
    const s = scenario('429', 'Token bucket');
    const rejected = simulateRateLimit(s).requests.filter((q) => !q.allowed);
    expect(rejected.length).toBeGreaterThan(0);
    for (const q of rejected) expect(header(q, s, 'Retry-After')).toBe('1');
  });
});

describe('rate limiting lesson, many servers', () => {
  it('local counters on three servers allow about three times the limit', () => {
    const firstWindow = (r: RateLimitRun) =>
      r.requests.filter((q) => q.t < 10 * second && q.allowed).length;
    expect(scenario('Many servers')).toMatchObject({ instances: 3, store: 'local', rate: 4 });
    expect(firstWindow(run('Many servers'))).toBe(30);
    expect(firstWindow(run('Many servers', 'One shared store'))).toBe(10);
  });

  it('“Most in any 10 s” reads 30 with local counters and 10 with a shared store', () => {
    expect(run('Many servers').stats.peakPerWindow).toBe(30);
    expect(run('Many servers', 'One shared store').stats.peakPerWindow).toBe(10);
    expect(run('Shared store').stats.peakPerWindow).toBe(10);
  });

  it('a shared store holds the limit whatever the number of servers', () => {
    for (let instances = 1; instances <= 4; instances++) {
      const s = { ...scenario('Many servers'), instances, store: 'shared' as const };
      expect(simulateRateLimit(s).stats.peakPerWindow).toBe(10);
    }
  });
});

describe('rate limiting lesson, practice', () => {
  it('starts from a fixed window with a steady client at 2 per second', () => {
    expect(scenario('Simulator')).toMatchObject({
      algorithm: 'fixed-window',
      traffic: 'steady',
      rate: 2,
    });
  });

  it('every burst of the bursty client can get through a token bucket', () => {
    const bursty = scenario('Simulator', 'Bursty client');
    expect(simulateRateLimit(bursty).stats.rejected).toBeGreaterThan(0);
    // A bigger bucket alone helps only the first burst; it needs a faster refill too.
    expect(simulateRateLimit({ ...bursty, burst: 10 }).stats.rejected).toBeGreaterThan(0);
    expect(simulateRateLimit({ ...bursty, limit: 20 }).stats.rejected).toBeGreaterThan(0);
    expect(simulateRateLimit({ ...bursty, burst: 10, limit: 20 }).stats.rejected).toBe(0);
  });

  it('a leaky bucket can stop rejecting, at the cost of waiting', () => {
    const queue = scenario('Simulator', 'Smooth with a queue');
    expect(simulateRateLimit(queue).stats.rejected).toBeGreaterThan(0);
    for (const change of [{ rate: 1 }, { burst: 40 }]) {
      const r = simulateRateLimit({ ...queue, ...change });
      expect(r.stats.rejected, JSON.stringify(change)).toBe(0);
      expect(r.stats.maxDelayMs).toBeGreaterThan(0);
    }
  });

  it('local counters behave like a shared store with one server', () => {
    const local = { ...scenario('Simulator', 'Three servers'), instances: 1 };
    expect(local.store).toBe('local');
    expect(simulateRateLimit(local).requests).toEqual(
      simulateRateLimit({ ...local, store: 'shared' }).requests,
    );
  });
});
