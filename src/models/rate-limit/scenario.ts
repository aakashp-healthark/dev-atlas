/**
 * A rate limiting scenario: the limiter's configuration, the traffic it faces,
 * and how many server instances share the limit. Every field has a default.
 */
import { z } from 'zod';
import { algorithms } from './limiters';

export const trafficPatterns = ['steady', 'bursts', 'boundary', 'random'] as const;
export type TrafficPattern = (typeof trafficPatterns)[number];

export const trafficNotes: Record<TrafficPattern, string> = {
  steady: 'Evenly spaced requests at the chosen rate',
  bursts: 'Quiet, then a burst every 5 seconds; same average rate',
  boundary: 'A full limit just before each window ends, and another just after',
  random: 'Random arrivals at the chosen average rate',
};

export const algorithmNames: Record<(typeof algorithms)[number], string> = {
  none: 'No limit',
  'fixed-window': 'Fixed window',
  'sliding-log': 'Sliding log',
  'sliding-counter': 'Sliding window counter',
  'token-bucket': 'Token bucket',
  'leaky-bucket': 'Leaky bucket (queue)',
};

export const RateLimitScenarioSchema = z.object({
  algorithm: z.enum(algorithms).default('fixed-window'),
  limit: z.number().int().min(1).max(100).default(10),
  windowSeconds: z.number().int().min(1).max(60).default(10),
  /** Token bucket capacity, or leaky bucket queue size. */
  burst: z.number().int().min(0).max(50).default(5),
  traffic: z.enum(trafficPatterns).default('steady'),
  /** Average requests per second the client sends. */
  rate: z.number().min(0.1).max(20).default(2),
  durationSeconds: z.number().int().min(5).max(120).default(30),
  /** Server instances behind a round-robin load balancer. */
  instances: z.number().int().min(1).max(4).default(1),
  /** Where the counters live when there is more than one instance. */
  store: z.enum(['local', 'shared']).default('shared'),
  /** Seed for the random traffic pattern. */
  seed: z.number().int().nonnegative().default(1),
});

export type RateLimitScenario = z.output<typeof RateLimitScenarioSchema>;
export type RateLimitScenarioInput = z.input<typeof RateLimitScenarioSchema>;

/** Fields a step may let the reader change. */
export const rateLimitControls = [
  'algorithm',
  'limit',
  'windowSeconds',
  'burst',
  'traffic',
  'rate',
  'instances',
  'store',
] as const;
export type RateLimitControl = (typeof rateLimitControls)[number];

export const defaultRateLimitScenario: RateLimitScenario = RateLimitScenarioSchema.parse({});
