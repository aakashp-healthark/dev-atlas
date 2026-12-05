/**
 * The browser side of CORS, following the WHATWG Fetch standard.
 *
 * Each function names the algorithm it models, so it can be checked against
 * https://fetch.spec.whatwg.org/. The model leaves out redirects, the preflight
 * cache, upload listeners and Private Network Access.
 */

export interface Header {
  name: string;
  value: string;
}

export type CredentialsMode = 'omit' | 'same-origin' | 'include';
export type RequestMode = 'cors' | 'no-cors';

// ── Headers ───────────────────────────────────────────────────────────────────

const lower = (s: string) => s.toLowerCase();

/** "get" a header: every value with this name, combined with ", ". Null if absent. */
export function getHeader(headers: readonly Header[], name: string): string | null {
  const values = headers.filter((h) => lower(h.name) === lower(name)).map((h) => h.value);
  return values.length === 0 ? null : values.join(', ');
}

/** "get, decode, and split", simplified: comma-separated values, trimmed, empties dropped. */
export function getHeaderList(headers: readonly Header[], name: string): string[] | null {
  const value = getHeader(headers, name);
  if (value === null) return null;
  return value
    .split(',')
    .map((v) => v.trim())
    .filter((v) => v !== '');
}

// ── Methods ───────────────────────────────────────────────────────────────────

const normalizedMethods = ['DELETE', 'GET', 'HEAD', 'OPTIONS', 'POST', 'PUT'];

/**
 * "normalize a method": only these six are upper-cased. `patch` stays `patch`,
 * which is why fetch(url, { method: 'patch' }) can fail a preflight that allows PATCH.
 */
export function normalizeMethod(method: string): string {
  const upper = method.toUpperCase();
  return normalizedMethods.includes(upper) ? upper : method;
}

/** "forbidden method": scripts cannot send these at all. */
export function isForbiddenMethod(method: string): boolean {
  return ['CONNECT', 'TRACE', 'TRACK'].includes(method.toUpperCase());
}

/** "CORS-safelisted method". Compared case-sensitively, after normalisation. */
export function isCorsSafelistedMethod(method: string): boolean {
  return method === 'GET' || method === 'HEAD' || method === 'POST';
}

// ── Request headers ───────────────────────────────────────────────────────────

const forbiddenRequestHeaderNames = new Set(
  [
    'Accept-Charset',
    'Accept-Encoding',
    'Access-Control-Request-Headers',
    'Access-Control-Request-Method',
    'Connection',
    'Content-Length',
    'Cookie',
    'Cookie2',
    'Date',
    'DNT',
    'Expect',
    'Host',
    'Keep-Alive',
    'Origin',
    'Referer',
    'Set-Cookie',
    'TE',
    'Trailer',
    'Transfer-Encoding',
    'Upgrade',
    'Via',
  ].map(lower),
);

const methodOverrideHeaders = ['x-http-method', 'x-http-method-override', 'x-method-override'];

/** "forbidden request-header": the browser controls these, and silently drops a script's value. */
export function isForbiddenRequestHeader(name: string, value: string): boolean {
  const n = lower(name);
  if (forbiddenRequestHeaderNames.has(n)) return true;
  if (n.startsWith('proxy-') || n.startsWith('sec-')) return true;
  if (methodOverrideHeaders.includes(n)) {
    return value.split(',').some((m) => isForbiddenMethod(m.trim()));
  }
  return false;
}

/** "CORS-unsafe request-header byte". */
function hasUnsafeByte(value: string): boolean {
  for (const ch of value) {
    const c = ch.codePointAt(0) ?? 0;
    if ((c < 0x20 && c !== 0x09) || c === 0x7f) return true;
    if ('"():<>?@[\\]{}'.includes(ch)) return true;
  }
  return false;
}

const safelistedContentTypes = [
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
];

const token = /^[!#$%&'*+.^_`|~0-9a-z-]+$/;

/** The essence of a MIME type ("type/subtype"), or null if it does not parse. Simplified. */
export function mimeEssence(value: string): string | null {
  const essence = lower(value.split(';')[0] ?? '').trim();
  const [type, subtype, ...rest] = essence.split('/');
  if (rest.length > 0 || !type || !subtype || !token.test(type) || !token.test(subtype)) {
    return null;
  }
  return `${type}/${subtype}`;
}

/** "CORS-safelisted request-header": a header that never triggers a preflight on its own. */
export function isCorsSafelistedRequestHeader(name: string, value: string): boolean {
  if (value.length > 128) return false;
  switch (lower(name)) {
    case 'accept':
      return !hasUnsafeByte(value);
    case 'accept-language':
    case 'content-language':
      return /^[0-9A-Za-z *,\-.;=]*$/.test(value);
    case 'content-type': {
      if (hasUnsafeByte(value)) return false;
      const essence = mimeEssence(value);
      return essence !== null && safelistedContentTypes.includes(essence);
    }
    case 'range': {
      // Only "bytes=start-" or "bytes=start-end"; suffix ranges ("bytes=-500") are not safelisted.
      const m = /^bytes=(\d+)-(\d*)$/.exec(value);
      if (!m) return false;
      return m[2] === '' || Number(m[1]) <= Number(m[2]);
    }
    default:
      return false;
  }
}

/** "no-CORS-safelisted request-header": the only headers a no-cors request may carry. */
export function isNoCorsSafelistedRequestHeader(name: string, value: string): boolean {
  const n = lower(name);
  const allowed = ['accept', 'accept-language', 'content-language', 'content-type'];
  return allowed.includes(n) && isCorsSafelistedRequestHeader(name, value);
}

/**
 * "CORS-unsafe request-header names": the names a preflight has to ask about,
 * lower-cased and sorted. Safelisted headers count too once their values add up
 * to more than 1024 bytes.
 */
export function corsUnsafeRequestHeaderNames(headers: readonly Header[]): string[] {
  const unsafe: string[] = [];
  const potentiallyUnsafe: string[] = [];
  let safelistValueSize = 0;

  for (const header of headers) {
    if (isCorsSafelistedRequestHeader(header.name, header.value)) {
      potentiallyUnsafe.push(header.name);
      safelistValueSize += header.value.length;
    } else {
      unsafe.push(header.name);
    }
  }
  if (safelistValueSize > 1024) unsafe.push(...potentiallyUnsafe);

  return [...new Set(unsafe.map(lower))].sort();
}

/** "CORS non-wildcard request-header name": a `*` in Access-Control-Allow-Headers never covers it. */
export function isCorsNonWildcardRequestHeaderName(name: string): boolean {
  return lower(name) === 'authorization';
}

// ── Origins ───────────────────────────────────────────────────────────────────

/** Serialise an origin: scheme, host and port, with the default port left out. "null" stays "null". */
export function serializeOrigin(urlOrOrigin: string): string {
  if (urlOrOrigin === 'null') return 'null';
  return new URL(urlOrOrigin).origin;
}

/** Same origin: same scheme, host and port. An opaque ("null") origin matches nothing. */
export function isSameOrigin(a: string, b: string): boolean {
  if (a === 'null' || b === 'null') return false;
  return serializeOrigin(a) === serializeOrigin(b);
}

// ── Checks ────────────────────────────────────────────────────────────────────

export type CorsFailure =
  | { code: 'no-allow-origin' }
  | { code: 'wildcard-with-credentials' }
  | { code: 'origin-mismatch'; allowed: string }
  | { code: 'no-allow-credentials'; value: string | null }
  | { code: 'preflight-status'; status: number }
  | { code: 'method-not-allowed'; method: string; wildcardIgnored: boolean }
  | { code: 'header-not-allowed'; header: string; wildcardIgnored: boolean }
  | { code: 'authorization-not-listed' };

export type CheckResult = { ok: true } | { ok: false; failure: CorsFailure };

const pass: CheckResult = { ok: true };
const fail = (failure: CorsFailure): CheckResult => ({ ok: false, failure });

interface CheckedRequest {
  /** The serialised origin the browser sent. */
  origin: string;
  credentials: CredentialsMode;
}

/**
 * "CORS check": may the page read this response?
 * Runs on the real response, and on the preflight response.
 */
export function corsCheck(
  request: CheckedRequest,
  responseHeaders: readonly Header[],
): CheckResult {
  const allowOrigin = getHeader(responseHeaders, 'Access-Control-Allow-Origin');
  if (allowOrigin === null) return fail({ code: 'no-allow-origin' });

  const include = request.credentials === 'include';
  if (!include && allowOrigin === '*') return pass;
  if (include && allowOrigin === '*') return fail({ code: 'wildcard-with-credentials' });

  // Compared byte for byte: case, trailing slashes and ports all matter.
  if (allowOrigin !== request.origin)
    return fail({ code: 'origin-mismatch', allowed: allowOrigin });
  if (!include) return pass;

  const allowCredentials = getHeader(responseHeaders, 'Access-Control-Allow-Credentials');
  if (allowCredentials === 'true') return pass;
  return fail({ code: 'no-allow-credentials', value: allowCredentials });
}

export interface PreflightRequest extends CheckedRequest {
  method: string;
  headers: readonly Header[];
}

/** The checks a CORS-preflight fetch runs on the preflight response. */
export function preflightCheck(
  request: PreflightRequest,
  response: { status: number; headers: readonly Header[] },
): CheckResult {
  // The standard needs both an ok status and a passing CORS check. The status is
  // reported first because it is usually the root cause, such as a 401 from auth.
  if (response.status < 200 || response.status > 299) {
    return fail({ code: 'preflight-status', status: response.status });
  }
  const cors = corsCheck(request, response.headers);
  if (!cors.ok) return cors;

  const include = request.credentials === 'include';
  const methods = getHeaderList(response.headers, 'Access-Control-Allow-Methods') ?? [];
  const headerNames = (getHeaderList(response.headers, 'Access-Control-Allow-Headers') ?? []).map(
    lower,
  );

  // Methods are compared case-sensitively. `*` only counts without credentials.
  if (
    !methods.includes(request.method) &&
    !isCorsSafelistedMethod(request.method) &&
    (include || !methods.includes('*'))
  ) {
    return fail({
      code: 'method-not-allowed',
      method: request.method,
      wildcardIgnored: include && methods.includes('*'),
    });
  }

  // Authorization has to be listed by name, even when `*` is allowed.
  const names = request.headers.map((h) => lower(h.name));
  if (
    names.some((n) => isCorsNonWildcardRequestHeaderName(n)) &&
    !headerNames.includes('authorization')
  ) {
    if (headerNames.includes('*') && !include) return fail({ code: 'authorization-not-listed' });
    return fail({ code: 'header-not-allowed', header: 'authorization', wildcardIgnored: false });
  }

  for (const name of corsUnsafeRequestHeaderNames(request.headers)) {
    if (!headerNames.includes(name) && (include || !headerNames.includes('*'))) {
      return fail({
        code: 'header-not-allowed',
        header: name,
        wildcardIgnored: include && headerNames.includes('*'),
      });
    }
  }

  return pass;
}

/** Access-Control-Max-Age in seconds. The standard's default is 5 when the header is missing. */
export function preflightMaxAge(headers: readonly Header[]): number {
  const value = getHeader(headers, 'Access-Control-Max-Age');
  if (value === null || !/^\d+$/.test(value)) return 5;
  return Number(value);
}

// ── Responses ─────────────────────────────────────────────────────────────────

const safelistedResponseHeaderNames = [
  'cache-control',
  'content-language',
  'content-length',
  'content-type',
  'expires',
  'last-modified',
  'pragma',
];

/** "forbidden response-header name": never readable by scripts. */
export function isForbiddenResponseHeaderName(name: string): boolean {
  const n = lower(name);
  return n === 'set-cookie' || n === 'set-cookie2';
}

/**
 * The response headers a script can read through a CORS-filtered response:
 * the safelisted ones, plus those named in Access-Control-Expose-Headers
 * (or all of them for `*`, when the request has no credentials).
 */
export function readableResponseHeaders(
  headers: readonly Header[],
  credentials: CredentialsMode,
): Header[] {
  const exposed = (getHeaderList(headers, 'Access-Control-Expose-Headers') ?? []).map(lower);
  const all = exposed.includes('*') && credentials !== 'include';
  return headers.filter((h) => {
    const n = lower(h.name);
    if (isForbiddenResponseHeaderName(n)) return false;
    return all || safelistedResponseHeaderNames.includes(n) || exposed.includes(n);
  });
}

/** Explains a failed check in one sentence, for the playground. */
export function describeFailure(failure: CorsFailure, origin: string): string {
  switch (failure.code) {
    case 'no-allow-origin':
      return 'The response has no Access-Control-Allow-Origin header.';
    case 'wildcard-with-credentials':
      return 'Access-Control-Allow-Origin is "*", which is not allowed when the request includes credentials.';
    case 'origin-mismatch':
      return failure.allowed.includes(',')
        ? `Access-Control-Allow-Origin holds several values ("${failure.allowed}"); only one is allowed.`
        : `Access-Control-Allow-Origin is "${failure.allowed}", which does not match the page origin "${origin}".`;
    case 'no-allow-credentials':
      return failure.value === null
        ? 'The request includes credentials, but the response has no Access-Control-Allow-Credentials header.'
        : `The request includes credentials, but Access-Control-Allow-Credentials is "${failure.value}", not "true".`;
    case 'preflight-status':
      return `The preflight response has status ${failure.status}; it must be in the 200–299 range.`;
    case 'method-not-allowed':
      return failure.wildcardIgnored
        ? `${failure.method} is not listed in Access-Control-Allow-Methods, and "*" does not count for requests with credentials.`
        : `${failure.method} is not listed in Access-Control-Allow-Methods.`;
    case 'header-not-allowed':
      return failure.wildcardIgnored
        ? `The request header "${failure.header}" is not listed in Access-Control-Allow-Headers, and "*" does not count for requests with credentials.`
        : `The request header "${failure.header}" is not listed in Access-Control-Allow-Headers.`;
    case 'authorization-not-listed':
      return 'Authorization has to be listed by name in Access-Control-Allow-Headers; "*" does not cover it.';
  }
}
