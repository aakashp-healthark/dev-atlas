import { describe, expect, it } from 'vitest';
import { SequenceDataSchema } from '../../src/content/schema';
import { CorsScenarioSchema, type CorsScenarioInput } from '../../src/models/cors/scenario';
import { simulateCors } from '../../src/models/cors/simulate';

const run = (input: CorsScenarioInput) => simulateCors(CorsScenarioSchema.parse(input));

describe('simulateCors', () => {
  it('sends a simple request, then withholds a response without CORS headers', () => {
    const r = run({});
    expect(r.preflightReasons).toEqual([]);
    expect(r.reachedServer).toBe(true);
    expect(r.cookiesSent).toBe(false);
    expect(r.result).toMatchObject({ kind: 'error', stage: 'response' });
    expect(r.exchanges.map((e) => e.title)).toEqual(['Request']);
  });

  it('lets the page read a response with Access-Control-Allow-Origin: *', () => {
    const r = run({ server: { allowOrigin: '*' } });
    expect(r.result.kind).toBe('response');
    if (r.result.kind !== 'response') return;
    const names = r.result.headers.map((h) => h.name);
    expect(names).toContain('Content-Type');
    expect(names).not.toContain('X-Request-Id');
  });

  it('preflights a JSON PUT, and stops before the real request when the method is not allowed', () => {
    const r = run({
      request: { method: 'PUT', contentType: 'application/json' },
      server: { allowOrigin: 'allowlist', allowMethods: 'GET, POST', allowHeaders: 'content-type' },
    });
    expect(r.preflightReasons).toHaveLength(2);
    expect(r.preflight).toMatchObject({ ok: false, failure: { code: 'method-not-allowed' } });
    expect(r.reachedServer).toBe(false);
    expect(r.exchanges.map((e) => e.title)).toEqual(['Preflight']);
  });

  it('sends the real request after a passing preflight', () => {
    const r = run({
      request: { method: 'PUT', contentType: 'application/json' },
      server: { allowOrigin: 'allowlist', allowMethods: 'GET, PUT', allowHeaders: 'content-type' },
    });
    expect(r.preflight).toEqual({ ok: true });
    expect(r.result.kind).toBe('response');
    expect(r.exchanges.map((e) => e.title)).toEqual(['Preflight', 'Actual request']);
    const preflight = r.exchanges[0]!.request.headers;
    expect(preflight).toContainEqual(
      expect.objectContaining({ name: 'Access-Control-Request-Headers', value: 'content-type' }),
    );
    expect(preflight.map((h) => h.name)).not.toContain('Cookie');
  });

  it('rejects * for a request with credentials, after the request has run', () => {
    const r = run({ request: { credentials: 'include' }, server: { allowOrigin: '*' } });
    expect(r.cookiesSent).toBe(true);
    expect(r.reachedServer).toBe(true);
    expect(r.result).toMatchObject({ kind: 'error', stage: 'response' });
  });

  it('marks the reflected-origin leak as danger', () => {
    const r = run({
      request: { pageOrigin: 'https://evil.example', credentials: 'include' },
      server: { allowOrigin: 'reflect', allowCredentials: true },
    });
    expect(r.result.kind).toBe('response');
    expect(r.sequence.messages.at(-1)).toMatchObject({ status: 'danger' });
  });

  it('blocks the attacker with an allowlist', () => {
    const r = run({
      request: { pageOrigin: 'https://evil.example', credentials: 'include' },
      server: { allowOrigin: 'allowlist', allowCredentials: true },
    });
    expect(r.result).toMatchObject({ kind: 'error', stage: 'response' });
  });

  it('lets a reflecting server leak to a sandboxed page with Origin: null', () => {
    const r = run({ request: { pageOrigin: 'null' }, server: { allowOrigin: 'reflect' } });
    expect(r.result.kind).toBe('response');
  });

  it('treats http and https as different origins', () => {
    const r = run({
      request: { pageOrigin: 'http://shop.example' },
      server: { allowOrigin: 'allowlist' },
    });
    expect(r.result).toMatchObject({ kind: 'error', stage: 'response' });
  });

  it('fails a preflight that authentication answers with 401', () => {
    const r = run({
      request: { headers: ['authorization'] },
      server: { allowOrigin: 'allowlist', optionsStatus: 401, allowHeaders: 'authorization' },
    });
    expect(r.preflight).toEqual({ ok: false, failure: { code: 'preflight-status', status: 401 } });
  });

  it('hides a 500 behind a CORS error when error responses lack CORS headers', () => {
    const r = run({ server: { allowOrigin: 'allowlist', status: 500, corsOnErrors: false } });
    expect(r.reachedServer).toBe(true);
    expect(r.result).toMatchObject({ kind: 'error', stage: 'response' });
    const shown = run({ server: { allowOrigin: 'allowlist', status: 500 } });
    expect(shown.result).toMatchObject({ kind: 'response', status: 500 });
  });

  it('gives an opaque response in no-cors mode, and refuses non-safelisted methods', () => {
    expect(run({ request: { mode: 'no-cors' } }).result.kind).toBe('opaque');
    const put = run({ request: { mode: 'no-cors', method: 'PUT' } });
    expect(put.result).toMatchObject({ kind: 'error', stage: 'before-send' });
    expect(put.reachedServer).toBe(false);
  });

  it('drops headers a no-cors request cannot carry, instead of preflighting', () => {
    const r = run({ request: { mode: 'no-cors', headers: ['authorization'] } });
    expect(r.dropped.map((d) => d.header.name)).toEqual(['Authorization']);
    expect(r.preflightReasons).toEqual([]);
  });

  it('drops a Cookie header set by the script', () => {
    const r = run({ request: { headers: ['cookie'] }, server: { allowOrigin: '*' } });
    expect(r.dropped.map((d) => d.header.name)).toEqual(['Cookie']);
    expect(r.result.kind).toBe('response');
  });

  it('needs no CORS at all for a same-origin page', () => {
    const r = run({
      request: {
        pageOrigin: 'https://api.shop.example',
        method: 'PUT',
        contentType: 'application/json',
      },
    });
    expect(r.crossOrigin).toBe(false);
    expect(r.preflightReasons).toEqual([]);
    expect(r.cookiesSent).toBe(true);
    expect(r.result.kind).toBe('response');
  });

  it('produces a trace the sequence schema accepts', () => {
    const scenarios: CorsScenarioInput[] = [
      {},
      { request: { method: 'DELETE', headers: ['cookie', 'authorization'] } },
      { request: { mode: 'no-cors', method: 'PATCH' } },
    ];
    for (const scenario of scenarios) {
      expect(() => SequenceDataSchema.parse(run(scenario).sequence)).not.toThrow();
    }
  });
});
