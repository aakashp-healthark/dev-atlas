import { useId, useMemo, useState, type ReactNode } from 'react';
import type { PlaygroundData } from '../content/schema';
import {
  allowOriginModes,
  allowOriginNotes,
  contentTypes,
  defaultScenario,
  extraHeaders,
  methods,
  optionsStatuses,
  pageOriginNotes,
  pageOrigins,
  responseStatuses,
  type CorsRequest,
  type CorsScenario,
  type CorsServer,
  type ExtraHeaderId,
} from '../models/cors/scenario';
import { simulateCors, type CorsRun } from '../models/cors/simulate';
import styles from './Playground.module.css';
import { HttpBlock } from './RequestView';
import { SequenceDiagram } from './SequenceDiagram';

type CorsPlaygroundData = Extract<PlaygroundData, { model: 'cors' }>;

/**
 * CORS playground: edit the page's fetch() call and the server's CORS settings,
 * and watch what the browser does. Every run comes from the simulator in
 * src/models/cors, which follows the Fetch standard.
 */
export function CorsPlayground({ data }: { data: CorsPlaygroundData }) {
  const [preset, setPreset] = useState<number | null>(0);
  const [scenario, setScenario] = useState<CorsScenario>(
    data.presets[0]?.scenario ?? defaultScenario,
  );
  // Choosing a preset plays the diagram; editing a field shows the result at once.
  const [animate, setAnimate] = useState(true);
  const run = useMemo(() => simulateCors(scenario), [scenario]);

  function choosePreset(i: number) {
    const next = data.presets[i];
    if (!next) return;
    setPreset(i);
    setScenario(next.scenario);
    setAnimate(true);
  }

  function editRequest(patch: Partial<CorsRequest>) {
    setPreset(null);
    setAnimate(false);
    setScenario((s) => ({ ...s, request: { ...s.request, ...patch } }));
  }

  function editServer(patch: Partial<CorsServer>) {
    setPreset(null);
    setAnimate(false);
    setScenario((s) => ({ ...s, server: { ...s.server, ...patch } }));
  }

  const note = preset !== null ? data.presets[preset]?.note : undefined;

  return (
    <div className={styles.playground}>
      <div className={styles.presets} role="group" aria-label="Scenarios">
        <span className={styles.presetsLabel}>Scenarios</span>
        {data.presets.map((p, i) => (
          <button
            key={p.label}
            type="button"
            className={styles.preset}
            aria-pressed={preset === i}
            onClick={() => choosePreset(i)}
          >
            {p.label}
          </button>
        ))}
      </div>
      {note && <p className={styles.note}>{note}</p>}

      <div className={styles.layout}>
        <div className={styles.forms}>
          <RequestForm request={scenario.request} onChange={editRequest} />
          <ServerForm server={scenario.server} onChange={editServer} />
        </div>

        <div className={styles.output}>
          <Verdict run={run} />
          <SequenceDiagram key={JSON.stringify(scenario)} data={run.sequence} autoplay={animate} />
          <Exchanges run={run} />
        </div>
      </div>
    </div>
  );
}

// ── Forms ─────────────────────────────────────────────────────────────────────

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      {children}
      {hint && <span className={styles.hint}>{hint}</span>}
    </label>
  );
}

function Select<T extends string | number>({
  value,
  options,
  onChange,
  describe,
}: {
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  describe?: (value: T) => string;
}) {
  return (
    <select
      className={styles.select}
      value={String(value)}
      onChange={(e) => {
        const chosen = options.find((o) => String(o) === e.target.value);
        if (chosen !== undefined) onChange(chosen);
      }}
    >
      {options.map((o) => (
        <option key={String(o)} value={String(o)}>
          {describe ? describe(o) : String(o)}
        </option>
      ))}
    </select>
  );
}

function RequestForm({
  request,
  onChange,
}: {
  request: CorsRequest;
  onChange: (patch: Partial<CorsRequest>) => void;
}) {
  const id = useId();

  function toggleHeader(header: ExtraHeaderId, on: boolean) {
    const headers = on ? [...request.headers, header] : request.headers.filter((h) => h !== header);
    onChange({ headers });
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>The page calls fetch()</legend>
      <Field label="Page origin" hint={pageOriginNotes[request.pageOrigin]}>
        <Select
          value={request.pageOrigin}
          options={pageOrigins}
          onChange={(pageOrigin) => onChange({ pageOrigin })}
        />
      </Field>
      <div className={styles.row}>
        <Field label="method">
          <Select
            value={request.method}
            options={methods}
            onChange={(method) => onChange({ method })}
          />
        </Field>
        <Field label="credentials">
          <Select
            value={request.credentials}
            options={['omit', 'same-origin', 'include'] as const}
            onChange={(credentials) => onChange({ credentials })}
          />
        </Field>
        <Field label="mode">
          <Select
            value={request.mode}
            options={['cors', 'no-cors'] as const}
            onChange={(mode) => onChange({ mode })}
          />
        </Field>
      </div>
      <Field label="Content-Type">
        <Select
          value={request.contentType}
          options={contentTypes}
          onChange={(contentType) => onChange({ contentType })}
        />
      </Field>
      <fieldset className={styles.checks}>
        <legend className={styles.fieldLabel}>Other headers</legend>
        {(Object.keys(extraHeaders) as ExtraHeaderId[]).map((key) => (
          <label key={key} className={styles.check} htmlFor={`${id}-${key}`}>
            <input
              id={`${id}-${key}`}
              type="checkbox"
              checked={request.headers.includes(key)}
              onChange={(e) => toggleHeader(key, e.target.checked)}
            />
            <code>
              {extraHeaders[key].name}: {extraHeaders[key].value}
            </code>
          </label>
        ))}
      </fieldset>
    </fieldset>
  );
}

function ServerForm({
  server,
  onChange,
}: {
  server: CorsServer;
  onChange: (patch: Partial<CorsServer>) => void;
}) {
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>The API answers</legend>
      <Field
        label="Access-Control-Allow-Origin"
        hint={
          server.allowOrigin === 'allowlist'
            ? `Allowlist: ${server.allowlist.join(', ') || '(empty)'}`
            : allowOriginNotes[server.allowOrigin]
        }
      >
        <Select
          value={server.allowOrigin}
          options={allowOriginModes}
          onChange={(allowOrigin) => onChange({ allowOrigin })}
          describe={(mode) =>
            mode === 'none'
              ? 'Not sent'
              : mode === '*'
                ? '*'
                : mode === 'reflect'
                  ? 'Reflect the Origin'
                  : 'Allowlist'
          }
        />
      </Field>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={server.allowCredentials}
          onChange={(e) => onChange({ allowCredentials: e.target.checked })}
        />
        <code>Access-Control-Allow-Credentials: true</code>
      </label>
      <TextField
        label="Access-Control-Allow-Methods"
        value={server.allowMethods}
        placeholder="Not sent"
        onChange={(allowMethods) => onChange({ allowMethods })}
      />
      <TextField
        label="Access-Control-Allow-Headers"
        value={server.allowHeaders}
        placeholder="Not sent"
        onChange={(allowHeaders) => onChange({ allowHeaders })}
      />
      <TextField
        label="Access-Control-Expose-Headers"
        value={server.exposeHeaders}
        placeholder="Not sent"
        onChange={(exposeHeaders) => onChange({ exposeHeaders })}
      />
      <TextField
        label="Access-Control-Max-Age"
        value={server.maxAge}
        placeholder="Not sent"
        onChange={(maxAge) => onChange({ maxAge })}
      />
      <div className={styles.row}>
        <Field label="OPTIONS answer">
          <Select
            value={server.optionsStatus}
            options={optionsStatuses}
            onChange={(optionsStatus) => onChange({ optionsStatus })}
          />
        </Field>
        <Field label="Response status">
          <Select
            value={server.status}
            options={responseStatuses}
            onChange={(status) => onChange({ status })}
          />
        </Field>
      </div>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={server.corsOnErrors}
          onChange={(e) => onChange({ corsOnErrors: e.target.checked })}
        />
        <span>CORS headers on error responses too</span>
      </label>
    </fieldset>
  );
}

function TextField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <input
        className={styles.input}
        type="text"
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

// ── Output ────────────────────────────────────────────────────────────────────

function Verdict({ run }: { run: CorsRun }) {
  const { result } = run;
  const preflight =
    run.preflightReasons.length === 0 ? 'Not needed' : run.preflight?.ok ? 'Passed' : 'Failed';
  const readable = result.kind === 'response' ? 'Yes' : result.kind === 'opaque' ? 'Opaque' : 'No';

  return (
    <section className={styles.verdict} aria-live="polite" aria-label="Result">
      <p className={styles.outcome} data-ok={result.kind === 'response'}>
        <span aria-hidden="true">{result.kind === 'response' ? '✓' : '✕'}</span>
        <span>{headline(run)}</span>
      </p>

      <dl className={styles.facts}>
        <Fact label="Cross-origin" value={run.crossOrigin ? 'Yes' : 'No'} />
        <Fact label="Preflight" value={preflight} />
        <Fact label="Reached the server" value={run.reachedServer ? 'Yes' : 'No'} />
        <Fact label="Cookies" value={run.cookiesSent ? 'Sent' : 'Not sent'} />
        <Fact label="Page reads response" value={readable} />
      </dl>

      {run.preflightReasons.length > 0 && (
        <div className={styles.reasons}>
          <span className={styles.fieldLabel}>Why a preflight</span>
          <ul>
            {run.preflightReasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}
      {run.dropped.length > 0 && (
        <div className={styles.reasons}>
          <span className={styles.fieldLabel}>Dropped by the browser</span>
          <ul>
            {run.dropped.map((d) => (
              <li key={d.header.name}>
                <code>{d.header.name}</code>: {d.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {result.kind === 'response' && (
        <div className={styles.reasons}>
          <span className={styles.fieldLabel}>Headers the page can read</span>
          <p>
            {result.headers.length === 0 ? 'None' : result.headers.map((h) => h.name).join(', ')}
          </p>
        </div>
      )}
    </section>
  );
}

function headline(run: CorsRun): string {
  const { result } = run;
  switch (result.kind) {
    case 'response':
      return run.crossOrigin
        ? `The page reads the ${result.status} response.`
        : `Same origin: the page reads the ${result.status} response, no CORS involved.`;
    case 'opaque':
      return 'The page gets an opaque response: status 0, no headers, empty body. The request still ran on the server.';
    case 'error':
      switch (result.stage) {
        case 'before-send':
          return `fetch() throws before anything is sent. ${result.message}`;
        case 'preflight':
          return `fetch() rejects, and the real request is never sent. ${result.message}`;
        case 'response':
          return `fetch() rejects with TypeError, although the server ran the request. ${result.message}`;
      }
  }
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.fact}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Exchanges({ run }: { run: CorsRun }) {
  if (run.exchanges.length === 0) return null;
  return (
    <div className={styles.exchanges}>
      {run.exchanges.map((exchange) => (
        <details key={exchange.title} className={styles.exchange}>
          <summary>
            {exchange.title}: <code>{exchange.request.line.replace(' HTTP/1.1', '')}</code>, then{' '}
            <code>{exchange.response.line.replace('HTTP/1.1 ', '')}</code>
          </summary>
          <div className={styles.exchangeBody}>
            <HttpBlock title="Request" message={exchange.request} />
            <HttpBlock title="Response" message={exchange.response} />
          </div>
        </details>
      ))}
    </div>
  );
}
