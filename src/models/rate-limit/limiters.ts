/**
 * Rate limiting algorithms, as deterministic state machines.
 *
 * Every limiter answers one question per request: allow it now, allow it after a
 * delay, or reject it and say when to retry. Time is in milliseconds and must not
 * go backwards between calls. Only allowed requests are counted; an implementation
 * that also counts rejected requests keeps a client that never stops locked out.
 */

export const algorithms = [
  'none',
  'fixed-window',
  'sliding-log',
  'sliding-counter',
  'token-bucket',
  'leaky-bucket',
] as const;

export type Algorithm = (typeof algorithms)[number];

export interface LimitConfig {
  /** Requests allowed per window; for the buckets, the sustained rate is limit / window. */
  limit: number;
  windowMs: number;
  /** Token bucket: capacity. Leaky bucket: how many requests may wait in the queue. */
  burst: number;
}

export type Decision =
  | {
      allowed: true;
      /** How long the request waits before it is processed (leaky bucket only). */
      delayMs: number;
      /** Requests still allowed right now, after this one. */
      remaining: number;
      /** Milliseconds until the limiter is back to its full allowance. */
      resetMs: number;
    }
  | { allowed: false; retryAfterMs: number; remaining: 0; resetMs: number };

export interface Limiter {
  take(t: number): Decision;
  /** One number to plot over time: requests counted, tokens left, or queue length. */
  level(t: number): number;
}

const EPSILON = 1e-9;
const ceil = (ms: number) => Math.max(0, Math.ceil(ms - EPSILON));

const allow = (remaining: number, resetMs: number, delayMs = 0): Decision => ({
  allowed: true,
  delayMs: ceil(delayMs),
  remaining: Math.max(0, Math.floor(remaining + EPSILON)),
  resetMs: ceil(resetMs),
});

const reject = (retryAfterMs: number, resetMs: number): Decision => ({
  allowed: false,
  retryAfterMs: Math.max(1, ceil(retryAfterMs)),
  remaining: 0,
  resetMs: ceil(resetMs),
});

/** No limit at all: every request is allowed. The level is what a sliding log would count. */
class NoLimit implements Limiter {
  private log: number[] = [];

  private readonly config: LimitConfig;

  constructor(config: LimitConfig) {
    this.config = config;
  }

  take(t: number): Decision {
    this.log.push(t);
    return allow(this.config.limit, 0);
  }

  level(t: number) {
    return this.log.filter((s) => s > t - this.config.windowMs && s <= t).length;
  }
}

/** Counts requests per fixed window, such as 10:00:00 to 10:00:10. Cheap, but bursty at window edges. */
class FixedWindow implements Limiter {
  private start = Number.NEGATIVE_INFINITY;
  private count = 0;

  private readonly config: LimitConfig;

  constructor(config: LimitConfig) {
    this.config = config;
  }

  private windowStart(t: number) {
    return Math.floor(t / this.config.windowMs) * this.config.windowMs;
  }

  take(t: number): Decision {
    const start = this.windowStart(t);
    if (start !== this.start) {
      this.start = start;
      this.count = 0;
    }
    const reset = start + this.config.windowMs - t;
    if (this.count < this.config.limit) {
      this.count += 1;
      return allow(this.config.limit - this.count, reset);
    }
    return reject(reset, reset);
  }

  level(t: number) {
    return this.windowStart(t) === this.start ? this.count : 0;
  }
}

/** Keeps a timestamp per allowed request in the last window. Exact, but memory grows with the limit. */
class SlidingLog implements Limiter {
  private log: number[] = [];

  private readonly config: LimitConfig;

  constructor(config: LimitConfig) {
    this.config = config;
  }

  private prune(t: number) {
    while (this.log.length > 0 && (this.log[0] ?? 0) <= t - this.config.windowMs) this.log.shift();
  }

  take(t: number): Decision {
    this.prune(t);
    const oldest = this.log[0];
    if (this.log.length < this.config.limit) {
      this.log.push(t);
      const first = this.log[0] ?? t;
      return allow(this.config.limit - this.log.length, first + this.config.windowMs - t);
    }
    const free = (oldest ?? t) + this.config.windowMs - t;
    return reject(free, free);
  }

  level(t: number) {
    return this.log.filter((s) => s > t - this.config.windowMs).length;
  }
}

/**
 * Two counters, the current window and the previous one. The previous count is
 * weighted by how much of it still overlaps a window ending now.
 */
class SlidingCounter implements Limiter {
  private start = Number.NEGATIVE_INFINITY;
  private previous = 0;
  private current = 0;

  private readonly config: LimitConfig;

  constructor(config: LimitConfig) {
    this.config = config;
  }

  private roll(t: number) {
    const W = this.config.windowMs;
    const start = Math.floor(t / W) * W;
    if (start === this.start) return;
    this.previous = start - this.start === W ? this.current : 0;
    this.current = 0;
    this.start = start;
  }

  private estimate(t: number, previous: number, current: number, start: number) {
    const W = this.config.windowMs;
    return (previous * (W - (t - start))) / W + current;
  }

  take(t: number): Decision {
    this.roll(t);
    const W = this.config.windowMs;
    const { limit } = this.config;
    const elapsed = t - this.start;
    const estimate = this.estimate(t, this.previous, this.current, this.start);
    const reset = W - elapsed + (this.current > 0 ? W : 0);

    if (estimate + 1 <= limit + EPSILON) {
      this.current += 1;
      return allow(limit - estimate - 1, reset);
    }

    // Earliest time the estimate drops to limit - 1 or below.
    let wait: number;
    if (this.current + 1 <= limit && this.previous > 0) {
      const crossing = W - ((limit - 1 - this.current) * W) / this.previous;
      wait = Math.max(0, crossing - elapsed);
    } else {
      const crossing = this.current > 0 ? W - ((limit - 1) * W) / this.current : 0;
      wait = W - elapsed + Math.max(0, crossing);
    }
    return reject(wait, reset);
  }

  level(t: number) {
    const W = this.config.windowMs;
    const start = Math.floor(t / W) * W;
    if (start === this.start) return this.estimate(t, this.previous, this.current, start);
    const previous = start - this.start === W ? this.current : 0;
    return this.estimate(t, previous, 0, start);
  }
}

/**
 * A bucket holds up to `burst` tokens and refills at limit / window. Each request
 * takes a token. Short bursts pass at once; the long-run rate stays capped.
 */
class TokenBucket implements Limiter {
  private tokens: number;
  private last = 0;
  private readonly capacity: number;
  private readonly rate: number;

  constructor(config: LimitConfig) {
    this.capacity = Math.max(1, config.burst);
    this.rate = config.limit / config.windowMs;
    this.tokens = this.capacity;
  }

  private refill(t: number) {
    return Math.min(this.capacity, this.tokens + (t - this.last) * this.rate);
  }

  take(t: number): Decision {
    this.tokens = this.refill(t);
    this.last = t;
    if (this.tokens >= 1 - EPSILON) {
      this.tokens = Math.max(0, this.tokens - 1);
      return allow(this.tokens, (this.capacity - this.tokens) / this.rate);
    }
    return reject((1 - this.tokens) / this.rate, (this.capacity - this.tokens) / this.rate);
  }

  level(t: number) {
    return this.refill(t);
  }
}

/**
 * A queue drained at limit / window, as in NGINX's limit_req. Requests beyond
 * the rate wait their turn; when `burst` are already waiting, new ones are
 * rejected. The output is smooth, at the cost of added latency.
 */
class LeakyBucket implements Limiter {
  private excess = 0;
  private last: number | null = null;
  private readonly rate: number;

  private readonly config: LimitConfig;

  constructor(config: LimitConfig) {
    this.config = config;
    this.rate = config.limit / config.windowMs;
  }

  private drained(t: number) {
    if (this.last === null) return 0;
    return Math.max(0, this.excess - (t - this.last) * this.rate);
  }

  take(t: number): Decision {
    // As limit_req computes it: drain since the last request, add this one, never below zero.
    // A request arriving a full interval after the previous one finds the queue empty.
    const next =
      this.last === null ? 0 : Math.max(0, this.excess - (t - this.last) * this.rate + 1);
    if (next > this.config.burst + EPSILON) {
      const retry = (next - this.config.burst) / this.rate;
      return reject(retry, this.drained(t) / this.rate);
    }
    this.excess = next;
    this.last = t;
    return allow(this.config.burst - next, next / this.rate, next / this.rate);
  }

  level(t: number) {
    return this.drained(t);
  }
}

export function createLimiter(algorithm: Algorithm, config: LimitConfig): Limiter {
  switch (algorithm) {
    case 'none':
      return new NoLimit(config);
    case 'fixed-window':
      return new FixedWindow(config);
    case 'sliding-log':
      return new SlidingLog(config);
    case 'sliding-counter':
      return new SlidingCounter(config);
    case 'token-bucket':
      return new TokenBucket(config);
    case 'leaky-bucket':
      return new LeakyBucket(config);
  }
}

/** What the plotted level means, and its ceiling, per algorithm. */
export function levelInfo(algorithm: Algorithm, config: LimitConfig) {
  switch (algorithm) {
    case 'none':
      return { label: 'Requests in the last window', max: config.limit };
    case 'fixed-window':
      return { label: 'Requests counted this window', max: config.limit };
    case 'sliding-log':
      return { label: 'Requests in the last window', max: config.limit };
    case 'sliding-counter':
      return { label: 'Estimated requests in the last window', max: config.limit };
    case 'token-bucket':
      return { label: 'Tokens in the bucket', max: Math.max(1, config.burst) };
    case 'leaky-bucket':
      return { label: 'Requests waiting in the queue', max: config.burst };
  }
}
