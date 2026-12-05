/**
 * The CORS rules, checked against the WHATWG Fetch standard
 * (https://fetch.spec.whatwg.org/). Each block names the algorithm it covers.
 */
import { describe, expect, it } from 'vitest';
import {
  corsCheck,
  corsUnsafeRequestHeaderNames,
  isCorsSafelistedRequestHeader,
  isForbiddenRequestHeader,
  isSameOrigin,
  normalizeMethod,
  preflightCheck,
  preflightMaxAge,
  readableResponseHeaders,
  serializeOrigin,
  type Header,
} from '../../src/models/cors/fetch';

const h = (name: string, value: string): Header => ({ name, value });
const SHOP = 'https://shop.example';

describe('normalize a method', () => {
  it('upper-cases only DELETE, GET, HEAD, OPTIONS, POST and PUT', () => {
    expect(normalizeMethod('put')).toBe('PUT');
    expect(normalizeMethod('delete')).toBe('DELETE');
    expect(normalizeMethod('patch')).toBe('patch');
  });
});

describe('CORS-safelisted request-header', () => {
  it.each([
    ['Content-Type', 'text/plain', true],
    ['Content-Type', 'text/plain;charset=UTF-8', true],
    ['content-type', 'multipart/form-data; boundary=x', true],
    ['Content-Type', 'application/x-www-form-urlencoded', true],
    ['Content-Type', 'application/json', false],
    ['Content-Type', 'text/plain; x="a"', false],
    ['Accept', '*/*', true],
    ['Accept', 'text/html"', false],
    ['Accept-Language', 'en-GB,en;q=0.9', true],
    ['Accept-Language', 'en_GB', false],
    ['Content-Language', 'de-DE', true],
    ['Range', 'bytes=0-', true],
    ['Range', 'bytes=0-499', true],
    ['Range', 'bytes=500-1', false],
    ['Range', 'bytes=-500', false],
    ['X-Requested-With', 'XMLHttpRequest', false],
    ['Authorization', 'Bearer x', false],
  ])('%s: %s is %s', (name, value, expected) => {
    expect(isCorsSafelistedRequestHeader(name, value)).toBe(expected);
  });

  it('rejects values longer than 128 bytes', () => {
    expect(isCorsSafelistedRequestHeader('Accept', 'a'.repeat(128))).toBe(true);
    expect(isCorsSafelistedRequestHeader('Accept', 'a'.repeat(129))).toBe(false);
  });
});

describe('CORS-unsafe request-header names', () => {
  it('returns lower-cased, sorted, unique names', () => {
    const names = corsUnsafeRequestHeaderNames([
      h('X-B', '1'),
      h('x-a', '1'),
      h('X-A', '2'),
      h('Content-Type', 'application/json'),
      h('Accept', '*/*'),
    ]);
    expect(names).toEqual(['content-type', 'x-a', 'x-b']);
  });

  it('counts safelisted headers as unsafe once their values exceed 1024 bytes in total', () => {
    const many = Array.from({ length: 9 }, () => h('Accept', 'a'.repeat(128)));
    expect(corsUnsafeRequestHeaderNames(many.slice(0, 8))).toEqual([]);
    expect(corsUnsafeRequestHeaderNames(many)).toEqual(['accept']);
  });
});

describe('forbidden request-header', () => {
  it.each([
    ['Cookie', 'a=1', true],
    ['Origin', SHOP, true],
    ['Sec-Fetch-Mode', 'cors', true],
    ['Proxy-Authorization', 'x', true],
    ['X-HTTP-Method-Override', 'TRACE', true],
    ['X-HTTP-Method-Override', 'PUT', false],
    ['Authorization', 'Bearer x', false],
    ['X-Requested-With', 'XMLHttpRequest', false],
  ])('%s: %s is %s', (name, value, expected) => {
    expect(isForbiddenRequestHeader(name, value)).toBe(expected);
  });
});

describe('origins', () => {
  it('serialises without the default port, path or upper case', () => {
    expect(serializeOrigin('https://shop.example:443/cart?x=1')).toBe(SHOP);
    expect(serializeOrigin('HTTPS://Shop.Example')).toBe(SHOP);
    expect(serializeOrigin('https://shop.example:8443')).toBe('https://shop.example:8443');
    expect(serializeOrigin('null')).toBe('null');
  });

  it('compares scheme, host and port', () => {
    expect(isSameOrigin(SHOP, 'https://shop.example/orders')).toBe(true);
    expect(isSameOrigin(SHOP, 'http://shop.example')).toBe(false);
    expect(isSameOrigin(SHOP, 'https://shop.example:8443')).toBe(false);
    expect(isSameOrigin(SHOP, 'https://api.shop.example')).toBe(false);
    expect(isSameOrigin('null', 'null')).toBe(false);
  });
});

describe('CORS check', () => {
  const anonymous = { origin: SHOP, credentials: 'same-origin' as const };
  const withCookies = { origin: SHOP, credentials: 'include' as const };

  it('fails without Access-Control-Allow-Origin', () => {
    expect(corsCheck(anonymous, [])).toEqual({ ok: false, failure: { code: 'no-allow-origin' } });
  });

  it('accepts * only without credentials', () => {
    const star = [h('Access-Control-Allow-Origin', '*')];
    expect(corsCheck(anonymous, star).ok).toBe(true);
    expect(corsCheck(withCookies, star)).toEqual({
      ok: false,
      failure: { code: 'wildcard-with-credentials' },
    });
  });

  it('compares the origin byte for byte', () => {
    expect(corsCheck(anonymous, [h('Access-Control-Allow-Origin', SHOP)]).ok).toBe(true);
    for (const allowed of [`${SHOP}/`, 'https://Shop.example', 'https://shop.example:443']) {
      expect(corsCheck(anonymous, [h('Access-Control-Allow-Origin', allowed)]).ok).toBe(false);
    }
  });

  it('fails when the header appears twice, because the values are combined', () => {
    const twice = [
      h('Access-Control-Allow-Origin', 'https://a.example'),
      h('Access-Control-Allow-Origin', SHOP),
    ];
    expect(corsCheck(anonymous, twice)).toEqual({
      ok: false,
      failure: { code: 'origin-mismatch', allowed: `https://a.example, ${SHOP}` },
    });
  });

  it('needs Access-Control-Allow-Credentials: true, exactly, for credentialed requests', () => {
    const origin = h('Access-Control-Allow-Origin', SHOP);
    expect(corsCheck(withCookies, [origin]).ok).toBe(false);
    expect(corsCheck(withCookies, [origin, h('Access-Control-Allow-Credentials', 'True')]).ok).toBe(
      false,
    );
    expect(corsCheck(withCookies, [origin, h('Access-Control-Allow-Credentials', 'true')]).ok).toBe(
      true,
    );
  });
});

describe('CORS-preflight fetch checks', () => {
  const allowOrigin = h('Access-Control-Allow-Origin', SHOP);
  const json = h('Content-Type', 'application/json');

  const check = (
    request: { method: string; headers?: Header[]; credentials?: 'include' | 'same-origin' },
    headers: Header[],
    status = 204,
  ) =>
    preflightCheck(
      {
        origin: SHOP,
        credentials: request.credentials ?? 'same-origin',
        method: request.method,
        headers: request.headers ?? [],
      },
      { status, headers: [allowOrigin, ...headers] },
    );

  it('needs an ok status', () => {
    expect(check({ method: 'PUT' }, [h('Access-Control-Allow-Methods', 'PUT')], 401)).toEqual({
      ok: false,
      failure: { code: 'preflight-status', status: 401 },
    });
    expect(check({ method: 'PUT' }, [h('Access-Control-Allow-Methods', 'PUT')], 200).ok).toBe(true);
  });

  it('compares methods case-sensitively', () => {
    expect(check({ method: 'PUT' }, [h('Access-Control-Allow-Methods', 'GET, PUT')]).ok).toBe(true);
    expect(check({ method: 'PUT' }, [h('Access-Control-Allow-Methods', 'put')]).ok).toBe(false);
    expect(
      check({ method: normalizeMethod('patch') }, [h('Access-Control-Allow-Methods', 'PATCH')]).ok,
    ).toBe(false);
  });

  it('does not need safelisted methods to be listed', () => {
    expect(
      check({ method: 'POST', headers: [json] }, [
        h('Access-Control-Allow-Headers', 'content-type'),
      ]).ok,
    ).toBe(true);
  });

  it('treats * as a wildcard only without credentials', () => {
    const star = [h('Access-Control-Allow-Methods', '*'), h('Access-Control-Allow-Headers', '*')];
    expect(check({ method: 'PUT', headers: [json] }, star).ok).toBe(true);
    expect(
      check({ method: 'PUT', credentials: 'include' }, [
        ...star,
        h('Access-Control-Allow-Credentials', 'true'),
      ]),
    ).toEqual({
      ok: false,
      failure: { code: 'method-not-allowed', method: 'PUT', wildcardIgnored: true },
    });
  });

  it('matches header names case-insensitively', () => {
    expect(
      check({ method: 'POST', headers: [json] }, [
        h('Access-Control-Allow-Headers', 'Content-Type'),
      ]).ok,
    ).toBe(true);
    expect(check({ method: 'POST', headers: [json] }, [])).toEqual({
      ok: false,
      failure: { code: 'header-not-allowed', header: 'content-type', wildcardIgnored: false },
    });
  });

  it('never lets * cover Authorization', () => {
    const auth = h('Authorization', 'Bearer x');
    expect(
      check({ method: 'GET', headers: [auth] }, [h('Access-Control-Allow-Headers', '*')]),
    ).toEqual({
      ok: false,
      failure: { code: 'authorization-not-listed' },
    });
    expect(
      check({ method: 'GET', headers: [auth] }, [
        h('Access-Control-Allow-Headers', '*, Authorization'),
      ]).ok,
    ).toBe(true);
  });

  it('defaults Access-Control-Max-Age to 5 seconds', () => {
    expect(preflightMaxAge([])).toBe(5);
    expect(preflightMaxAge([h('Access-Control-Max-Age', '600')])).toBe(600);
    expect(preflightMaxAge([h('Access-Control-Max-Age', 'ten')])).toBe(5);
  });
});

describe('CORS-filtered response', () => {
  const response = [
    h('Content-Type', 'application/json'),
    h('X-Request-Id', '7f3a9c'),
    h('Set-Cookie', 'session=abc'),
  ];
  const names = (headers: Header[]) => headers.map((x) => x.name);

  it('shows only safelisted headers by default', () => {
    expect(names(readableResponseHeaders(response, 'same-origin'))).toEqual(['Content-Type']);
  });

  it('adds headers named in Access-Control-Expose-Headers', () => {
    const exposed = [...response, h('Access-Control-Expose-Headers', 'x-request-id')];
    expect(names(readableResponseHeaders(exposed, 'same-origin'))).toContain('X-Request-Id');
  });

  it('exposes everything but Set-Cookie for *, and only without credentials', () => {
    const star = [...response, h('Access-Control-Expose-Headers', '*')];
    const anonymous = names(readableResponseHeaders(star, 'same-origin'));
    expect(anonymous).toContain('X-Request-Id');
    expect(anonymous).not.toContain('Set-Cookie');
    expect(names(readableResponseHeaders(star, 'include'))).toEqual(['Content-Type']);
  });
});
