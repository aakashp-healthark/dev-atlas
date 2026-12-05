/**
 * Runs a rate limiting scenario: generates the client's traffic, routes each
 * request to a server instance, and asks the limiter what to do with it.
 * Pure and deterministic: the same scenario always gives the same run.
 */
import { createLimiter, levelInfo, type Limiter } from './limiters';
import type { RateLimitScenario, TrafficPattern } from './scenario';

export interface RequestResult {
  /** Arrival time in milliseconds. */
  t: number;
  instance: number;
  allowed: boolean;
  /** Time spent waiting in a queue before processing (leaky bucket). */
  delayMs: number;
  retryAfterMs: number | null;
  remaining: number;
  resetMs: number;
}

export interface LevelSample {
  t: number;
  /** One value per limiter: one for a shared store, one per instance for local counters. */
  levels: number[];
}

export interface RateLimitRun {
  durationMs: number;
  windowMs: number;
  requests: RequestResult[];
  samples: LevelSample[];
  level: { label: string; max: number };
  stats: {
    sent: number;
    allowed: number;
    rejected: number;
    /** Most requests processed in any window-long span. Compare with the limit. */
    peakPerWindow: number;
    /** The most the limit is meant to allow in one window, across all instances. */
    intendedPerWindow: number;
    averageDelayMs: number;
    maxDelayMs: number;
  };
}

/** A small, fast, seeded PRNG (mulberry32), so random traffic is repeatable. */
function random(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Arrival times in milliseconds, sorted. */
export function generateTraffic(
  pattern: TrafficPattern,
  options: { rate: number; durationMs: number; windowMs: number; limit: number; seed: number },
): number[] {
  const { rate, durationMs, windowMs, limit, seed } = options;
  const times: number[] = [];

  switch (pattern) {
    case 'steady': {
      const interval = 1000 / rate;
      for (let t = 0; t < durationMs; t += interval) times.push(Math.round(t));
      break;
    }
    case 'bursts': {
      // Every 5 seconds, the requests for those 5 seconds arrive 20 ms apart.
      const period = 5000;
      const size = Math.max(1, Math.round(rate * (period / 1000)));
      for (let start = 0; start < durationMs; start += period) {
        for (let i = 0; i < size && start + i * 20 < durationMs; i++) times.push(start + i * 20);
      }
      break;
    }
    case 'boundary': {
      // A full limit in the last second of each window, and another in the first second of the next.
      for (let edge = windowMs; edge < durationMs; edge += windowMs) {
        const spread = Math.min(1000, windowMs / 2);
        for (let i = 0; i < limit; i++) {
          const before = edge - spread + (i * spread) / limit;
          const after = edge + (i * spread) / limit;
          times.push(Math.round(before));
          if (after < durationMs) times.push(Math.round(after));
        }
      }
      break;
    }
    case 'random': {
      const next = random(seed);
      let t = 0;
      for (;;) {
        // Exponential gaps give Poisson arrivals.
        t += (-Math.log(1 - next()) * 1000) / rate;
        if (t >= durationMs) break;
        times.push(Math.round(t));
      }
      break;
    }
  }
  return times.sort((a, b) => a - b);
}

const SAMPLE_MS = 100;

export function simulateRateLimit(scenario: RateLimitScenario): RateLimitRun {
  const windowMs = scenario.windowSeconds * 1000;
  const durationMs = scenario.durationSeconds * 1000;
  const config = { limit: scenario.limit, windowMs, burst: scenario.burst };
  const shared = scenario.instances === 1 || scenario.store === 'shared';
  const limiters: Limiter[] = Array.from({ length: shared ? 1 : scenario.instances }, () =>
    createLimiter(scenario.algorithm, config),
  );

  const arrivals = generateTraffic(scenario.traffic, {
    rate: scenario.rate,
    durationMs,
    windowMs,
    limit: scenario.limit,
    seed: scenario.seed,
  });

  const requests: RequestResult[] = [];
  const samples: LevelSample[] = [];
  let nextSample = 0;
  const sampleUpTo = (t: number) => {
    while (nextSample <= t && nextSample <= durationMs) {
      samples.push({ t: nextSample, levels: limiters.map((l) => l.level(nextSample)) });
      nextSample += SAMPLE_MS;
    }
  };

  arrivals.forEach((t, i) => {
    // Sample just before this arrival, so the plot shows the level the request met.
    sampleUpTo(t - 1);
    const instance = i % scenario.instances;
    const limiter = limiters[shared ? 0 : instance];
    if (!limiter) return;
    const decision = limiter.take(t);
    requests.push({
      t,
      instance,
      allowed: decision.allowed,
      delayMs: decision.allowed ? decision.delayMs : 0,
      retryAfterMs: decision.allowed ? null : decision.retryAfterMs,
      remaining: decision.remaining,
      resetMs: decision.resetMs,
    });
  });
  sampleUpTo(durationMs);

  const allowed = requests.filter((r) => r.allowed);
  const delays = allowed.map((r) => r.delayMs);

  return {
    durationMs,
    windowMs,
    requests,
    samples,
    level: levelInfo(scenario.algorithm, config),
    stats: {
      sent: requests.length,
      allowed: allowed.length,
      rejected: requests.length - allowed.length,
      peakPerWindow: peakInWindow(
        allowed.map((r) => r.t + r.delayMs),
        windowMs,
      ),
      intendedPerWindow: scenario.limit,
      averageDelayMs:
        delays.length === 0 ? 0 : Math.round(delays.reduce((a, b) => a + b, 0) / delays.length),
      maxDelayMs: delays.length === 0 ? 0 : Math.max(...delays),
    },
  };
}

/** The most events inside any half-open span [s, s + windowMs). */
export function peakInWindow(times: number[], windowMs: number): number {
  const sorted = [...times].sort((a, b) => a - b);
  let peak = 0;
  let start = 0;
  for (let end = 0; end < sorted.length; end++) {
    while ((sorted[end] ?? 0) - (sorted[start] ?? 0) >= windowMs) start++;
    peak = Math.max(peak, end - start + 1);
  }
  return peak;
}
