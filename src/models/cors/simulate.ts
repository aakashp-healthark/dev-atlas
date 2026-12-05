/**
 * Runs a CORS scenario through a simulated browser and server.
 *
 * The output drives the playground: a message trace for the sequence diagram,
 * the raw HTTP exchanges, and what the page's JavaScript finally sees.
 */
import type { RequestData, SequenceData } from '../../content/schema';
import {
  corsCheck,
  corsUnsafeRequestHeaderNames,
  describeFailure,
  getHeader,
  isCorsSafelistedMethod,
  isForbiddenRequestHeader,
  isNoCorsSafelistedRequestHeader,
  isSameOrigin,
  preflightCheck,
  preflightMaxAge,
  readableResponseHeaders,
  serializeOrigin,
  type CheckResult,
  type Header,
} from './fetch';
import { API_URL, scriptHeaders, type CorsScenario, type CorsServer } from './scenario';

export type HttpMessage = NonNullable<RequestData['request']>;
type SequenceMessage = SequenceData['messages'][number];

export interface Exchange {
  title: string;
  request: HttpMessage;
  response: HttpMessage;
}

export type PageResult =
  | { kind: 'response'; status: number; headers: Header[]; body: string | null }
  | { kind: 'opaque' }
  | { kind: 'error'; stage: 'before-send' | 'preflight' | 'response'; message: string };

export interface CorsRun {
  origin: string;
  crossOrigin: boolean;
  /** Headers the script set that the browser refused to send. */
  dropped: { header: Header; reason: string }[];
  /** Why a preflight was needed; empty when none was sent. */
  preflightReasons: string[];
  preflight: CheckResult | null;
  /** Whether the real request reached the server, and its handler ran. */
  reachedServer: boolean;
  cookiesSent: boolean;
  exchanges: Exchange[];
  result: PageResult;
  sequence: SequenceData;
}

const SESSION_COOKIE = 'session=31d4d96e407aad42';
const ATTACKER_ORIGIN = 'https://evil.example';

const statusText: Record<number, string> = {
  200: 'OK',
  204: 'No Content',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  500: 'Internal Server Error',
};

const statusLine = (status: number) => `HTTP/1.1 ${status} ${statusText[status] ?? ''}`.trim();

const isCorsHeader = (name: string) => /^(origin|access-control-|vary)/i.test(name);

function toHttp(line: string, headers: Header[], body?: string | null): HttpMessage {
  return {
    line,
    headers: headers.map((h) => ({ ...h, highlight: isCorsHeader(h.name) })),
    ...(body ? { body } : {}),
  };
}

// ── Server ────────────────────────────────────────────────────────────────────

function serverCorsHeaders(server: CorsServer, origin: string | null, isError: boolean): Header[] {
  if (isError && !server.corsOnErrors) return [];

  const headers: Header[] = [];
  const allow = (value: string) => headers.push({ name: 'Access-Control-Allow-Origin', value });

  switch (server.allowOrigin) {
    case 'none':
      break;
    case '*':
      allow('*');
      break;
    case 'reflect':
      if (origin !== null) allow(origin);
      headers.push({ name: 'Vary', value: 'Origin' });
      break;
    case 'allowlist':
      if (origin !== null && server.allowlist.includes(origin)) allow(origin);
      headers.push({ name: 'Vary', value: 'Origin' });
      break;
  }
  if (server.allowCredentials) {
    headers.push({ name: 'Access-Control-Allow-Credentials', value: 'true' });
  }
  return headers;
}

function optional(name: string, value: string): Header[] {
  return value.trim() === '' ? [] : [{ name, value: value.trim() }];
}

function preflightResponse(server: CorsServer, origin: string) {
  const status = server.optionsStatus;
  const ok = status >= 200 && status <= 299;
  const headers = [
    ...serverCorsHeaders(server, origin, !ok),
    ...(ok
      ? [
          ...optional('Access-Control-Allow-Methods', server.allowMethods),
          ...optional('Access-Control-Allow-Headers', server.allowHeaders),
          ...optional('Access-Control-Max-Age', server.maxAge),
        ]
      : []),
  ];
  return { status, headers };
}

function actualResponse(server: CorsServer, origin: string | null, method: string) {
  const status = server.status;
  const isError = status >= 400;
  const cors = serverCorsHeaders(server, origin, isError);
  const headers: Header[] = [
    { name: 'Content-Type', value: 'application/json' },
    { name: 'Cache-Control', value: 'no-store' },
    { name: 'X-Request-Id', value: '7f3a9c' },
    ...cors,
    ...(cors.length > 0 ? optional('Access-Control-Expose-Headers', server.exposeHeaders) : []),
  ];
  const body =
    method === 'HEAD' ? null : isError ? '{"error":"internal"}' : '[{"id":1042,"total":"59.90"}]';
  return { status, headers, body };
}

// ── Browser ───────────────────────────────────────────────────────────────────

function fetchCall(scenario: CorsScenario, headers: Header[]): { label: string; detail: string } {
  const { request } = scenario;
  const options: string[] = [];
  if (request.method !== 'GET') options.push(`method: '${request.method}'`);
  if (request.credentials !== 'same-origin') options.push(`credentials: '${request.credentials}'`);
  if (request.mode !== 'cors') options.push(`mode: '${request.mode}'`);
  const detail = [...options, ...headers.map((h) => `${h.name}: ${h.value}`)].join(' · ');
  return { label: `fetch('${API_URL}')`, detail };
}

function preflightReasons(method: string, headers: Header[]): string[] {
  const reasons: string[] = [];
  if (!isCorsSafelistedMethod(method)) {
    reasons.push(`${method} is not a CORS-safelisted method (GET, HEAD, POST).`);
  }
  for (const name of corsUnsafeRequestHeaderNames(headers)) {
    const value = getHeader(headers, name);
    reasons.push(
      name === 'content-type'
        ? `Content-Type "${value}" is not one of the three safelisted types.`
        : `The header "${name}" is not CORS-safelisted.`,
    );
  }
  return reasons;
}

/** Runs one scenario. Pure: the same scenario always gives the same run. */
export function simulateCors(scenario: CorsScenario): CorsRun {
  const { request, server } = scenario;
  const url = new URL(API_URL);
  const path = url.pathname;
  const origin = serializeOrigin(request.pageOrigin);
  const crossOrigin = !isSameOrigin(origin, url.origin);
  const method = request.method;
  const attacker = origin === ATTACKER_ORIGIN;

  const messages: SequenceMessage[] = [];
  const say = (m: Partial<SequenceMessage> & Pick<SequenceMessage, 'from' | 'to' | 'label'>) =>
    messages.push({ kind: 'request', status: 'ok', highlight: false, ...m });

  // 1. The script calls fetch(). The browser drops headers scripts may not set.
  const asked = scriptHeaders(request);
  const dropped: CorsRun['dropped'] = [];
  const headers: Header[] = [];
  for (const header of asked) {
    if (isForbiddenRequestHeader(header.name, header.value)) {
      dropped.push({ header, reason: 'Forbidden header: only the browser may set it.' });
    } else if (
      request.mode === 'no-cors' &&
      !isNoCorsSafelistedRequestHeader(header.name, header.value)
    ) {
      dropped.push({ header, reason: 'A no-cors request may only carry safelisted headers.' });
    } else {
      headers.push(header);
    }
  }

  const call = fetchCall(scenario, asked);
  say({
    from: 'page',
    to: 'browser',
    label: call.label,
    detail: call.detail || undefined,
    kind: 'internal',
  });
  for (const { header } of dropped) {
    say({
      from: 'browser',
      to: 'browser',
      label: `Drops the ${header.name} header`,
      detail: 'Scripts cannot set it',
      kind: 'note',
      status: 'failed',
    });
  }

  const sequence = (): SequenceData => ({
    actors: [
      {
        id: 'page',
        label: attacker ? 'Attacker page' : 'Page',
        sub: origin,
        kind: attacker ? 'attacker' : 'page',
      },
      { id: 'browser', label: 'Browser', kind: 'browser' },
      { id: 'api', label: 'API', sub: url.origin, kind: 'server' },
    ],
    messages,
  });

  const base = { origin, crossOrigin, dropped, exchanges: [] as Exchange[] };

  // no-cors only allows safelisted methods; anything else throws before sending.
  if (request.mode === 'no-cors' && !isCorsSafelistedMethod(method)) {
    const message = `TypeError: '${method}' is unsupported in no-cors mode.`;
    say({
      from: 'browser',
      to: 'page',
      label: message,
      kind: 'internal',
      status: 'blocked',
      highlight: true,
    });
    return {
      ...base,
      preflightReasons: [],
      preflight: null,
      reachedServer: false,
      cookiesSent: false,
      result: { kind: 'error', stage: 'before-send', message },
      sequence: sequence(),
    };
  }

  const cookiesSent =
    request.credentials === 'include' || (request.credentials === 'same-origin' && !crossOrigin);
  const corsMode = request.mode === 'cors' && crossOrigin;
  // Fetch adds Origin to every CORS request, and to any other request that is not GET or HEAD.
  const sendsOrigin = corsMode || !['GET', 'HEAD'].includes(method);
  const reasons = corsMode ? preflightReasons(method, headers) : [];

  // 2. Preflight, when the request is not simple.
  let preflight: CheckResult | null = null;
  if (reasons.length > 0) {
    const unsafe = corsUnsafeRequestHeaderNames(headers);
    const preflightHeaders: Header[] = [
      { name: 'Host', value: url.host },
      { name: 'Accept', value: '*/*' },
      { name: 'Origin', value: origin },
      { name: 'Access-Control-Request-Method', value: method },
      ...(unsafe.length > 0
        ? [{ name: 'Access-Control-Request-Headers', value: unsafe.join(',') }]
        : []),
    ];
    const response = preflightResponse(server, origin);
    preflight = preflightCheck(
      { origin, credentials: request.credentials, method, headers },
      response,
    );

    base.exchanges.push({
      title: 'Preflight',
      request: toHttp(`OPTIONS ${path} HTTP/1.1`, preflightHeaders),
      response: toHttp(statusLine(response.status), response.headers),
    });
    say({
      from: 'browser',
      to: 'api',
      label: `OPTIONS ${path}`,
      detail: `Access-Control-Request-Method: ${method}${unsafe.length > 0 ? ` · Access-Control-Request-Headers: ${unsafe.join(',')}` : ''}`,
      kind: 'preflight',
    });
    say({
      from: 'api',
      to: 'browser',
      label: statusLine(response.status).replace('HTTP/1.1 ', ''),
      detail: summarizeCors(response.headers),
      kind: 'preflight',
      status: response.status >= 400 ? 'failed' : 'ok',
    });

    if (!preflight.ok) {
      const message = describeFailure(preflight.failure, origin);
      say({
        from: 'browser',
        to: 'page',
        label: 'TypeError: Failed to fetch',
        detail: `Preflight failed. ${message}`,
        kind: 'internal',
        status: 'blocked',
        highlight: true,
      });
      return {
        ...base,
        preflightReasons: reasons,
        preflight,
        reachedServer: false,
        cookiesSent: false,
        result: { kind: 'error', stage: 'preflight', message },
        sequence: sequence(),
      };
    }
  }

  // 3. The real request. It reaches the server whatever the CORS outcome.
  const requestHeaders: Header[] = [
    { name: 'Host', value: url.host },
    ...(sendsOrigin ? [{ name: 'Origin', value: origin }] : []),
    ...headers,
    ...(cookiesSent ? [{ name: 'Cookie', value: SESSION_COOKIE }] : []),
  ];
  const response = actualResponse(server, sendsOrigin ? origin : null, method);
  base.exchanges.push({
    title: reasons.length > 0 ? 'Actual request' : 'Request',
    request: toHttp(
      `${method} ${path} HTTP/1.1`,
      requestHeaders,
      method === 'GET' || method === 'HEAD' ? null : '{"item":1042}',
    ),
    response: toHttp(statusLine(response.status), response.headers, response.body),
  });

  const writes = !['GET', 'HEAD'].includes(method);
  say({
    from: 'browser',
    to: 'api',
    label: `${method} ${path}`,
    detail: [sendsOrigin ? `Origin: ${origin}` : null, cookiesSent ? 'with cookies' : 'no cookies']
      .filter(Boolean)
      .join(' · '),
    status: attacker && cookiesSent && writes ? 'danger' : 'ok',
    highlight: attacker && cookiesSent && writes,
  });
  say({
    from: 'api',
    to: 'browser',
    label: statusLine(response.status).replace('HTTP/1.1 ', ''),
    detail: summarizeCors(response.headers),
    kind: 'response',
    status: response.status >= 400 ? 'failed' : 'ok',
  });

  // 4. What the page gets.
  let result: PageResult;
  if (request.mode === 'no-cors' && crossOrigin) {
    result = { kind: 'opaque' };
    say({
      from: 'browser',
      to: 'page',
      label: 'Opaque response',
      detail: 'Status 0, no headers, empty body',
      kind: 'internal',
      status: 'blocked',
      highlight: true,
    });
  } else if (corsMode) {
    const check = corsCheck({ origin, credentials: request.credentials }, response.headers);
    if (check.ok) {
      result = {
        kind: 'response',
        status: response.status,
        headers: readableResponseHeaders(response.headers, request.credentials),
        body: response.body,
      };
    } else {
      const message = describeFailure(check.failure, origin);
      result = { kind: 'error', stage: 'response', message };
      say({
        from: 'browser',
        to: 'page',
        label: 'TypeError: Failed to fetch',
        detail: message,
        kind: 'internal',
        status: 'blocked',
        highlight: true,
      });
    }
  } else {
    result = {
      kind: 'response',
      status: response.status,
      headers: response.headers,
      body: response.body,
    };
  }

  if (result.kind === 'response') {
    const leak = attacker && cookiesSent;
    say({
      from: 'browser',
      to: 'page',
      label: `Response: ${response.status}`,
      detail: leak ? 'The attacker reads the user’s data' : 'Body readable by the page',
      kind: 'internal',
      status: leak ? 'danger' : 'ok',
      highlight: true,
    });
  }

  return {
    ...base,
    preflightReasons: reasons,
    preflight,
    reachedServer: true,
    cookiesSent,
    result,
    sequence: sequence(),
  };
}

/** One line about a response's CORS headers, for the diagram. */
function summarizeCors(headers: Header[]): string {
  const allowOrigin = getHeader(headers, 'Access-Control-Allow-Origin');
  if (allowOrigin === null) return 'No Access-Control-Allow-Origin';
  const parts = [`Allow-Origin: ${allowOrigin}`];
  if (getHeader(headers, 'Access-Control-Allow-Credentials') !== null)
    parts.push('Allow-Credentials');
  const methods = getHeader(headers, 'Access-Control-Allow-Methods');
  if (methods !== null) parts.push(`Methods: ${methods}`);
  const allowHeaders = getHeader(headers, 'Access-Control-Allow-Headers');
  if (allowHeaders !== null) parts.push(`Headers: ${allowHeaders}`);
  const maxAge = getHeader(headers, 'Access-Control-Max-Age');
  if (maxAge !== null) parts.push(`Max-Age: ${preflightMaxAge(headers)}`);
  return parts.join(' · ');
}
