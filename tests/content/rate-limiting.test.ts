import { describe, expect, it } from 'vitest';
import { parseLesson } from '../../src/content/registry';
import input from '../../src/content/subjects/web-fundamentals/05-apis-backend/rate-limiting';
import { createLimiter } from '../../src/models/rate-limit/limiters';
import { RateLimitScenarioSchema } from '../../src/models/rate-limit/scenario';
import { simulateRateLimit } from '../../src/models/rate-limit/simulate';

/**
 * The rate limiting lesson states numbers in its text and predictions. These tests
 * check each one against the model, so the prose and the simulator cannot drift apart.
 */
const lesson = parseLesson(input);
const second = 1000;

function simulatorPresets() {
  return lesson.steps.flatMap((step) =>
    step.visual.widget === 'simulator' ? [{ step, presets: step.visual.data.presets }] : [],
  );
}

describe('rate limiting lesson', () => {
  it('has simulator presets that each give a different result', () => {
    for (const { step, presets } of simulatorPresets()) {
      const runs = presets.map((p) => JSON.stringify(simulateRateLimit(p.scenario).requests));
      expect(new Set(runs).size, `step "${step.short}" repeats a preset`).toBe(runs.length);
    }
  });

  it('fixed window: 10 of the 20 requests in each window are rejected', () => {
    const run = simulateRateLimit(
      RateLimitScenarioSchema.parse({
        algorithm: 'fixed-window',
        limit: 10,
        windowSeconds: 10,
        rate: 2,
      }),
    );
    const firstWindow = run.requests.filter((r) => r.t < 10 * second);
    expect(firstWindow).toHaveLength(20);
    expect(firstWindow.filter((r) => !r.allowed)).toHaveLength(10);
  });

  it('fixed window: boundary traffic gets 20 requests into one 10-second span', () => {
    const scenario = { limit: 10, windowSeconds: 10, traffic: 'boundary' } as const;
    const fixed = simulateRateLimit(
      RateLimitScenarioSchema.parse({ ...scenario, algorithm: 'fixed-window' }),
    );
    const log = simulateRateLimit(
      RateLimitScenarioSchema.parse({ ...scenario, algorithm: 'sliding-log' }),
    );
    expect(fixed.stats.peakPerWindow).toBe(20);
    expect(log.stats.peakPerWindow).toBe(10);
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

  it('token bucket: a full bucket of 5 lets 5 of 8 simultaneous requests through', () => {
    const limiter = createLimiter('token-bucket', { limit: 10, windowMs: 10 * second, burst: 5 });
    const t = 10 * second;
    const results = Array.from({ length: 8 }, () => limiter.take(t));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });

  it('leaky bucket: the sixth of six simultaneous requests waits about 5 seconds', () => {
    const limiter = createLimiter('leaky-bucket', { limit: 10, windowMs: 10 * second, burst: 5 });
    const results = Array.from({ length: 7 }, () => limiter.take(0));
    const sixth = results[5];
    expect(sixth?.allowed).toBe(true);
    expect(sixth?.allowed && sixth.delayMs).toBe(5 * second);
    expect(results[6]?.allowed).toBe(false);
  });

  it('local counters on three servers allow about three times the limit', () => {
    const base = {
      algorithm: 'fixed-window',
      limit: 10,
      windowSeconds: 10,
      rate: 4,
      instances: 3,
    } as const;
    const local = simulateRateLimit(RateLimitScenarioSchema.parse({ ...base, store: 'local' }));
    const shared = simulateRateLimit(RateLimitScenarioSchema.parse({ ...base, store: 'shared' }));
    const firstWindow = (run: typeof local) =>
      run.requests.filter((r) => r.t < 10 * second && r.allowed).length;
    expect(firstWindow(local)).toBe(30);
    expect(firstWindow(shared)).toBe(10);
  });
});

describe('rate limiting lesson, queue sizes', () => {
  it('a bigger queue rejects fewer requests, but a client faster than the rate still overflows it', () => {
    const base = { algorithm: 'leaky-bucket', traffic: 'bursts', rate: 2 } as const;
    const small = simulateRateLimit(RateLimitScenarioSchema.parse({ ...base, burst: 5 }));
    const big = simulateRateLimit(RateLimitScenarioSchema.parse({ ...base, burst: 20 }));
    expect(big.stats.rejected).toBeGreaterThan(0);
    expect(big.stats.rejected).toBeLessThan(small.stats.rejected);
    // "The longest wait grows to about 20 seconds."
    expect(big.stats.maxDelayMs).toBeGreaterThan(18 * second);
    expect(big.stats.maxDelayMs).toBeLessThanOrEqual(20 * second);
  });
});
