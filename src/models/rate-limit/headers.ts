/**
 * The HTTP response a rate-limited API sends for one request.
 *
 * - 429 Too Many Requests: RFC 6585, section 4.
 * - Retry-After in delay-seconds: RFC 9110, section 10.2.3.
 * - RateLimit-Policy and RateLimit: the IETF httpapi working group's draft
 *   "RateLimit header fields for HTTP" (draft-ietf-httpapi-ratelimit-headers-12).
 *   Still a draft: earlier versions used other names and parameters, and these may change.
 *   Policy: q = quota, w = window in seconds. RateLimit: a = available quota,
 *   w = seconds within which the client can use no more than that.
 */
import type { RequestData } from '../../content/schema';
import type { RateLimitScenario } from './scenario';
import type { RequestResult } from './simulate';

type HttpMessage = NonNullable<RequestData['response']>;

const POLICY = 'default';

const seconds = (ms: number) => Math.max(0, Math.ceil(ms / 1000));

export function rateLimitResponse(
  request: RequestResult,
  scenario: RateLimitScenario,
): HttpMessage {
  const policy = {
    name: 'RateLimit-Policy',
    value: `"${POLICY}";q=${scenario.limit};w=${scenario.windowSeconds}`,
    highlight: false,
    note: `Quota ${scenario.limit} per ${scenario.windowSeconds} s window`,
  };
  const state = {
    name: 'RateLimit',
    value: `"${POLICY}";a=${request.remaining};w=${seconds(request.resetMs)}`,
    highlight: true,
    note: `${request.remaining} available now; full allowance again in ${seconds(request.resetMs)} s`,
  };

  if (scenario.algorithm === 'none') {
    return {
      line: 'HTTP/1.1 200 OK',
      headers: [{ name: 'Content-Type', value: 'application/json', highlight: false }],
      body: '{"orders":[…]}',
    };
  }

  if (request.allowed) {
    return {
      line: 'HTTP/1.1 200 OK',
      headers: [
        { name: 'Content-Type', value: 'application/json', highlight: false },
        policy,
        state,
      ],
      body: '{"orders":[…]}',
    };
  }

  const retry = Math.max(1, seconds(request.retryAfterMs ?? 0));
  return {
    line: 'HTTP/1.1 429 Too Many Requests',
    headers: [
      { name: 'Content-Type', value: 'application/problem+json', highlight: false },
      {
        name: 'Retry-After',
        value: String(retry),
        highlight: true,
        note: 'Seconds to wait before trying again',
      },
      policy,
      state,
    ],
    body: `{"title":"Too many requests","status":429,"detail":"Try again in ${retry} s"}`,
  };
}
