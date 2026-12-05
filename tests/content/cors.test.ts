import { describe, expect, it } from 'vitest';
import { parseLesson } from '../../src/content/registry';
import input from '../../src/content/subjects/web-fundamentals/03-web-security/cors';
import { describeFailure, getHeader } from '../../src/models/cors/fetch';
import {
  CorsScenarioSchema,
  type CorsRequest,
  type CorsServer,
} from '../../src/models/cors/scenario';
import { simulateCors, type CorsRun } from '../../src/models/cors/simulate';

/**
 * The CORS lesson describes what its figure shows at each step. These tests run the
 * model on each step's figure state and presets, so the text and the simulator
 * cannot drift apart.
 */
const lesson = parseLesson(input);

type State = Record<string, unknown>;

function step(short: string) {
  const found = lesson.steps.find((s) => s.short === short);
  if (!found) throw new Error(`no step "${short}"`);
  return found;
}

function figure(short: string) {
  const found = step(short).figure;
  if (!found) throw new Error(`step "${short}" sets no figure`);
  return found;
}

function presetState(short: string, label: string): State {
  const found = figure(short).presets.find((p) => p.label === label);
  if (!found) throw new Error(`step "${short}" has no preset "${label}"`);
  return found.state;
}

/** Runs a partial state, optionally changing some fields first, as the reader would. */
function run(
  state: State,
  change: { request?: Partial<CorsRequest>; server?: Partial<CorsServer> } = {},
): CorsRun {
  const parsed = CorsScenarioSchema.parse(state);
  return simulateCors({
    request: { ...parsed.request, ...change.request },
    server: { ...parsed.server, ...change.server },
  });
}

const atStep = (short: string) => run(figure(short).state);
const atPreset = (short: string, label: string) => run(presetState(short, label));

/** The figure's readouts for a run. */
function readouts(r: CorsRun) {
  return {
    crossOrigin: r.crossOrigin,
    preflight: r.preflight === null ? 'not needed' : r.preflight.ok ? 'passed' : 'failed',
    reachedServer: r.reachedServer,
    cookiesSent: r.cookiesSent,
    read: r.result.kind === 'response' ? 'yes' : r.result.kind === 'opaque' ? 'opaque' : 'no',
  };
}

const read = (r: CorsRun) => readouts(r).read;
const labels = (r: CorsRun) => r.sequence.messages.map((m) => m.label);
const last = (r: CorsRun) => r.sequence.messages.at(-1);

function preflightFailure(r: CorsRun) {
  return r.preflight && !r.preflight.ok ? r.preflight.failure.code : null;
}

function responseError(r: CorsRun) {
  return r.result.kind === 'error' && r.result.stage === 'response' ? r.result.message : null;
}

function exchange(r: CorsRun, title: string) {
  const found = r.exchanges.find((e) => e.title === title);
  if (!found) throw new Error(`no "${title}" exchange`);
  return found;
}

const header = (message: { headers: { name: string; value: string }[] }, name: string) =>
  getHeader(message.headers, name);

describe('CORS lesson figure', () => {
  it('sets the figure on every step but the recap', () => {
    const without = lesson.steps.filter((s) => !s.figure).map((s) => s.short);
    expect(without).toEqual(['Recap']);
  });

  it('has presets that each give a different sequence', () => {
    for (const s of lesson.steps) {
      if (!s.figure) continue;
      const runs = s.figure.presets.map((p) => JSON.stringify(run(p.state).sequence));
      expect(new Set(runs).size, `step "${s.short}" repeats a preset`).toBe(runs.length);
      expect(s.figure.presets.length, `step "${s.short}" has too many presets`).toBeLessThanOrEqual(
        4,
      );
    }
  });

  it('keeps goals pointing at the steps they name', () => {
    const at = (text: string) => lesson.steps[lesson.goals.find((g) => g.text === text)!.step];
    expect(at('Simple requests vs preflighted requests')?.short).toBe('Simple');
    expect(at('Break and fix CORS in a simulated browser')?.short).toBe('Break and fix');
    expect(at('When to avoid CORS altogether')?.short).toBe('Alternatives');
  });
});

describe('CORS lesson steps', () => {
  it('Origins: only a page on the API’s own origin is same-origin', () => {
    expect(atStep('Origins').crossOrigin).toBe(true);
    const same = atPreset('Origins', 'Page on api.shop.example');
    expect(same.crossOrigin).toBe(false);
    expect(read(same)).toBe('yes');
    expect(atPreset('Origins', 'Page on evil.example').crossOrigin).toBe(true);
  });

  it('Blocked: the request reaches the API, but the response is withheld', () => {
    const r = atStep('Blocked');
    expect(readouts(r)).toEqual({
      crossOrigin: true,
      preflight: 'not needed',
      reachedServer: true,
      cookiesSent: false,
      read: 'no',
    });
    expect(labels(r)).toEqual([
      "fetch('https://api.shop.example/orders')",
      'GET /orders',
      '200 OK',
      'TypeError: Failed to fetch',
    ]);
    expect(r.sequence.messages[1]?.detail).toContain('Origin: https://shop.example');
    expect(r.sequence.messages[2]?.detail).toBe('No Access-Control-Allow-Origin');
    expect(last(r)?.status).toBe('blocked');

    // Predict: the blocked request does appear in the API's logs.
    const predict = step('Blocked').predict!;
    expect(predict.options[predict.answer]).toBe('Yes');
  });

  it('Why: the attacker’s request carries the cookies, but the response is withheld', () => {
    const r = atStep('Why');
    expect(readouts(r)).toEqual({
      crossOrigin: true,
      preflight: 'not needed',
      reachedServer: true,
      cookiesSent: true,
      read: 'no',
    });
    expect(r.sequence.actors[0]?.kind).toBe('attacker');
    expect(r.sequence.messages[1]?.detail).toContain('with cookies');
  });

  it('Allow-Origin: the exact origin or * lets the page read; other origins are withheld', () => {
    const r = atStep('Allow-Origin');
    expect(read(r)).toBe('yes');
    expect(header(exchange(r, 'Request').response, 'Access-Control-Allow-Origin')).toBe(
      'https://shop.example',
    );
    expect(read(atPreset('Allow-Origin', 'Allow any origin: *'))).toBe('yes');

    const http = atPreset('Allow-Origin', 'Page on http://shop.example');
    expect(read(http)).toBe('no');
    expect(header(exchange(http, 'Request').response, 'Access-Control-Allow-Origin')).toBeNull();
  });

  it('Simple: simple requests reach a server without CORS; the others stop at the preflight', () => {
    const r = atStep('Simple');
    expect(readouts(r)).toMatchObject({ preflight: 'not needed', reachedServer: true, read: 'no' });

    for (const label of ['GET, no extra headers', 'POST, text/plain']) {
      const simple = atPreset('Simple', label);
      expect(simple.preflightReasons, label).toEqual([]);
      expect(simple.reachedServer, label).toBe(true);
    }
    for (const label of ['POST, application/json', 'GET with Authorization']) {
      const preflighted = atPreset('Simple', label);
      expect(readouts(preflighted), label).toMatchObject({
        preflight: 'failed',
        reachedServer: false,
      });
      expect(labels(preflighted), label).toContain('OPTIONS /orders');
    }

    // Predict: a custom header such as X-Requested-With makes GET preflighted.
    expect(run({ request: { headers: ['x-requested-with'] } }).preflightReasons).not.toEqual([]);
  });

  it('Preflight: OPTIONS describes the PUT, passes, and the PUT follows', () => {
    const r = atStep('Preflight');
    expect(readouts(r)).toMatchObject({ preflight: 'passed', reachedServer: true, read: 'yes' });
    expect(labels(r)).toEqual([
      "fetch('https://api.shop.example/orders')",
      'OPTIONS /orders',
      '204 No Content',
      'PUT /orders',
      '200 OK',
      'Response: 200',
    ]);
    const options = exchange(r, 'Preflight').request;
    expect(header(options, 'Access-Control-Request-Method')).toBe('PUT');
    expect(header(options, 'Access-Control-Request-Headers')).toBe('authorization,content-type');
    // No body and no cookies on the preflight.
    expect(options.body).toBeUndefined();
    expect(header(options, 'Cookie')).toBeNull();

    const methodOnly = atPreset('Preflight', 'PUT, no extra headers');
    expect(readouts(methodOnly).preflight).toBe('passed');
    expect(
      header(exchange(methodOnly, 'Preflight').request, 'Access-Control-Request-Headers'),
    ).toBeNull();

    const getAuth = atPreset('Preflight', 'GET with Authorization');
    expect(getAuth.preflightReasons).not.toEqual([]);
    expect(readouts(getAuth).preflight).toBe('passed');
  });

  it('Denied: a failed preflight means the PUT is never sent, and each note’s fix works', () => {
    const r = atStep('Denied');
    expect(readouts(r)).toMatchObject({ preflight: 'failed', reachedServer: false, read: 'no' });
    expect(preflightFailure(r)).toBe('header-not-allowed');
    expect(labels(r)).not.toContain('PUT /orders');
    expect(last(r)?.label).toBe('TypeError: Failed to fetch');

    // Predict: the order did not change, because the PUT was never sent.
    const predict = step('Denied').predict!;
    expect(predict.options[predict.answer]).toBe('No, the PUT was never sent');

    const notAllowed = presetState('Denied', 'Authorization not allowed');
    expect(read(run(notAllowed, { server: { allowHeaders: 'content-type, authorization' } }))).toBe(
      'yes',
    );

    const putNotAllowed = presetState('Denied', 'PUT not allowed');
    expect(preflightFailure(run(putNotAllowed))).toBe('method-not-allowed');
    expect(read(run(putNotAllowed, { server: { allowMethods: 'GET, POST, PUT' } }))).toBe('yes');

    const authFirst = presetState('Denied', 'Auth before CORS');
    expect(preflightFailure(run(authFirst))).toBe('preflight-status');
    expect(exchange(run(authFirst), 'Preflight').response.line).toBe('HTTP/1.1 401 Unauthorized');
    expect(read(run(authFirst, { server: { optionsStatus: 204 } }))).toBe('yes');
  });

  it('Max-Age: the preflight answer carries Access-Control-Max-Age: 600', () => {
    const maxAge = (r: CorsRun) =>
      header(exchange(r, 'Preflight').response, 'Access-Control-Max-Age');
    expect(maxAge(atStep('Max-Age'))).toBe('600');
    expect(maxAge(atPreset('Max-Age', 'Max-Age: 600'))).toBe('600');
    expect(maxAge(atPreset('Max-Age', 'No Max-Age'))).toBeNull();
    expect(readouts(atStep('Max-Age'))).toMatchObject({ preflight: 'passed', read: 'yes' });
  });

  it('Credentials: cookies need include, Allow-Credentials and an exact origin', () => {
    const r = atStep('Credentials');
    expect(readouts(r)).toMatchObject({ cookiesSent: true, reachedServer: true, read: 'yes' });
    expect(header(exchange(r, 'Request').request, 'Cookie')).not.toBeNull();

    // Predict and preset: * with credentials is rejected, after the request has run.
    const wildcard = atPreset('Credentials', 'Cookies and *');
    expect(readouts(wildcard)).toMatchObject({
      cookiesSent: true,
      reachedServer: true,
      read: 'no',
    });
    expect(responseError(wildcard)).toBe(
      describeFailure({ code: 'wildcard-with-credentials' }, 'https://shop.example'),
    );
    const predict = step('Credentials').predict!;
    expect(predict.options[predict.answer]).toContain('No');
    // The fix the note hints at: the allowlist, not reflection.
    expect(
      read(
        run(presetState('Credentials', 'Cookies and *'), { server: { allowOrigin: 'allowlist' } }),
      ),
    ).toBe('yes');

    const noAllowCredentials = atPreset('Credentials', 'No Allow-Credentials');
    expect(readouts(noAllowCredentials)).toMatchObject({
      cookiesSent: true,
      reachedServer: true,
      read: 'no',
    });

    const defaultMode = atPreset('Credentials', 'Default credentials mode');
    expect(readouts(defaultMode)).toMatchObject({ cookiesSent: false, read: 'yes' });

    // Deeper: a preflight answer needs Allow-Credentials too, and carries no cookies itself.
    const put = {
      request: { method: 'PUT', contentType: 'application/json', credentials: 'include' },
      server: { allowOrigin: 'allowlist', allowMethods: 'PUT', allowHeaders: 'content-type' },
    };
    expect(preflightFailure(run(put))).toBe('no-allow-credentials');
    const approved = run(put, { server: { allowCredentials: true } });
    expect(read(approved)).toBe('yes');
    expect(header(exchange(approved, 'Preflight').request, 'Cookie')).toBeNull();
  });

  it('Reflection: the attacker’s page reads the user’s orders', () => {
    const r = atStep('Reflection');
    expect(readouts(r)).toMatchObject({ cookiesSent: true, read: 'yes' });
    expect(r.sequence.actors[0]?.kind).toBe('attacker');
    expect(last(r)?.status).toBe('danger');
    expect(header(exchange(r, 'Request').response, 'Access-Control-Allow-Origin')).toBe(
      'https://evil.example',
    );

    expect(read(atPreset('Reflection', 'Shop page, reflected origin'))).toBe('yes');
    expect(read(atPreset('Reflection', 'Attacker page, allowlist'))).toBe('no');
    // The note's fix: switch to the allowlist.
    expect(
      read(
        run(presetState('Reflection', 'Reflected origin'), {
          server: { allowOrigin: 'allowlist' },
        }),
      ),
    ).toBe('no');
  });

  it('Allowlist: only listed origins read, and allowing null lets anyone in', () => {
    const r = atStep('Allowlist');
    expect(read(r)).toBe('no');
    expect(header(exchange(r, 'Request').response, 'Access-Control-Allow-Origin')).toBeNull();

    const shop = atPreset('Allowlist', 'Shop page');
    expect(read(shop)).toBe('yes');
    const response = exchange(shop, 'Request').response;
    expect(header(response, 'Access-Control-Allow-Origin')).toBe('https://shop.example');
    expect(header(response, 'Vary')).toBe('Origin');

    expect(read(atPreset('Allowlist', 'Attacker page'))).toBe('no');
    expect(read(atPreset('Allowlist', 'Origin: null'))).toBe('no');
    const withNull = atPreset('Allowlist', 'Allowlist that includes null');
    expect(read(withNull)).toBe('yes');
    expect(withNull.origin).toBe('null');
  });

  it('Expose: the page reads X-Request-Id only when it is exposed', () => {
    const names = (r: CorsRun) =>
      r.result.kind === 'response' ? r.result.headers.map((h) => h.name) : [];
    const r = atStep('Expose');
    expect(read(r)).toBe('yes');
    expect(names(r)).toEqual(
      expect.arrayContaining(['Content-Type', 'Cache-Control', 'X-Request-Id']),
    );
    expect(r.result.kind === 'response' && getHeader(r.result.headers, 'X-Request-Id')).toBe(
      '7f3a9c',
    );
    // "Open the HTTP exchange to see both headers."
    const response = exchange(r, 'Request').response;
    expect(header(response, 'Access-Control-Expose-Headers')).toBe('X-Request-Id');
    expect(header(response, 'X-Request-Id')).toBe('7f3a9c');

    const hidden = run(figure('Expose').state, { server: { exposeHeaders: '' } });
    expect(read(hidden)).toBe('yes');
    expect(names(hidden)).not.toContain('X-Request-Id');
    expect(names(hidden)).toContain('Content-Type');
  });

  it('False alarm: a 500 without CORS headers looks like a CORS error', () => {
    const r = atStep('False alarm');
    expect(readouts(r)).toMatchObject({ reachedServer: true, read: 'no' });
    const response = r.sequence.messages.find((m) => m.label === '500 Internal Server Error');
    expect(response?.status).toBe('failed');
    expect(last(r)?.status).toBe('blocked');

    const fixed = atPreset('False alarm', 'CORS headers on errors');
    expect(read(fixed)).toBe('yes');
    expect(fixed.result.kind === 'response' && fixed.result.status).toBe(500);

    const noCors = atPreset('False alarm', "mode: 'no-cors'");
    expect(readouts(noCors)).toMatchObject({ reachedServer: true, read: 'opaque' });
  });

  it('Break and fix: every preset is broken, and each note’s fix works', () => {
    const f = figure('Break and fix');
    expect(f.controls).toHaveLength(15);
    for (const p of f.presets) {
      const r = run(p.state);
      const leaks = r.sequence.messages.some((m) => m.status === 'danger');
      expect(read(r) !== 'yes' || leaks, `preset "${p.label}" is not broken`).toBe(true);
    }

    const fix = (label: string, change: Parameters<typeof run>[1]) =>
      run(presetState('Break and fix', label), change);
    expect(read(fix('JSON PUT', { server: { allowMethods: 'GET, POST, PUT' } }))).toBe('yes');
    expect(read(fix('Cookies and *', { server: { allowOrigin: 'allowlist' } }))).toBe('yes');
    expect(read(fix('Reflected origin', { server: { allowOrigin: 'allowlist' } }))).toBe('no');
    expect(read(fix('Hidden 500', { server: { corsOnErrors: true } }))).toBe('yes');
  });

  it('Alternatives: the same PUT from the API’s own origin needs no preflight and no CORS', () => {
    const r = atStep('Alternatives');
    expect(readouts(r)).toMatchObject({
      crossOrigin: false,
      preflight: 'not needed',
      reachedServer: true,
      read: 'yes',
    });
    expect(r.exchanges).toHaveLength(1);
    expect(header(exchange(r, 'Request').response, 'Access-Control-Allow-Origin')).toBeNull();

    const cross = atPreset('Alternatives', 'Cross-origin page');
    expect(readouts(cross)).toMatchObject({ preflight: 'passed', read: 'yes' });
    expect(cross.exchanges).toHaveLength(2);
  });

  it('In practice: the shop reads, the attacker is stopped at the preflight, errors stay readable', () => {
    const r = atStep('In practice');
    expect(readouts(r)).toEqual({
      crossOrigin: true,
      preflight: 'passed',
      reachedServer: true,
      cookiesSent: true,
      read: 'yes',
    });

    const attacker = atPreset('In practice', 'An attacker’s page');
    expect(readouts(attacker)).toMatchObject({
      preflight: 'failed',
      reachedServer: false,
      read: 'no',
    });

    const error = atPreset('In practice', 'A server error');
    expect(read(error)).toBe('yes');
    expect(error.result.kind === 'response' && error.result.status).toBe(500);
  });
});
