import { useMemo } from 'react';
import { usePlayback, usePlaybackKeys } from '../engine/playback';
import {
  allowOriginModes,
  allowOriginNotes,
  contentTypes,
  CorsScenarioSchema,
  extraHeaders,
  methods,
  optionsStatuses,
  pageOriginNotes,
  pageOrigins,
  responseStatuses,
  type CorsControl,
  type CorsRequest,
  type CorsScenario,
  type CorsServer,
  type ExtraHeaderId,
} from '../models/cors/scenario';
import { simulateCors, type CorsRun } from '../models/cors/simulate';
import type { FigureProps } from './figure';
import styles from './Figure.module.css';
import { CheckControl, FigureFrame, Readouts, SelectControl, TextControl } from './FigureParts';
import { HttpBlock } from './RequestView';
import { SequenceDiagram } from './SequenceDiagram';

/** Time each message gets before the next one appears. */
const MESSAGE_MS = 800;

const allowOriginLabels: Record<(typeof allowOriginModes)[number], string> = {
  none: 'Not sent',
  '*': '*',
  reflect: 'Reflect the Origin',
  allowlist: 'Allowlist',
};

/**
 * The CORS figure: the page's fetch() and the server's answer, played message by
 * message, with what the page ends up with. Every run comes from src/models/cors.
 */
export default function CorsFigure({ input, controls, onChange, caption }: FigureProps) {
  const scenario = useMemo(() => CorsScenarioSchema.parse(input), [input]);
  const run = useMemo(() => simulateCors(scenario), [scenario]);
  const total = run.sequence.messages.length;
  const durationMs = (total + 0.5) * MESSAGE_MS;
  const playback = usePlayback(durationMs, durationMs, JSON.stringify(scenario));
  usePlaybackKeys(playback);
  const shown = Math.min(total, Math.floor(playback.time / MESSAGE_MS + 0.25));
  const settled = shown >= total;

  function editRequest(patch: Partial<CorsRequest>) {
    onChange({ ...scenario, request: { ...scenario.request, ...patch } });
  }
  function editServer(patch: Partial<CorsServer>) {
    onChange({ ...scenario, server: { ...scenario.server, ...patch } });
  }

  return (
    <FigureFrame
      caption={caption}
      playback={playback}
      durationMs={durationMs}
      stage={<SequenceDiagram data={run.sequence} shown={shown} />}
    >
      <Readouts label="Outcome" items={outcome(run, settled)} />
      <Verdict run={run} settled={settled} />

      {controls.length > 0 && (
        <Controls
          scenario={scenario}
          controls={controls}
          onRequest={editRequest}
          onServer={editServer}
        />
      )}

      {run.exchanges.length > 0 && (
        <details className={styles.more}>
          <summary>The raw HTTP</summary>
          <div className={styles.exchanges}>
            {run.exchanges.map((exchange) => (
              <div key={exchange.title} className={styles.exchange}>
                <p className={styles.exchangeTitle}>{exchange.title}</p>
                <HttpBlock title="Request" message={exchange.request} />
                <HttpBlock title="Response" message={exchange.response} />
              </div>
            ))}
          </div>
        </details>
      )}
    </FigureFrame>
  );
}

function outcome(run: CorsRun, settled: boolean) {
  const { result } = run;
  const pending = '…';
  const preflight =
    run.preflightReasons.length === 0 ? 'not needed' : run.preflight?.ok ? 'passed' : 'failed';
  const readable = result.kind === 'response' ? 'yes' : result.kind === 'opaque' ? 'opaque' : 'no';
  return [
    { label: 'Cross-origin', value: run.crossOrigin ? 'yes' : 'no' },
    { label: 'Preflight', value: settled ? preflight : pending },
    { label: 'Reached the server', value: settled ? (run.reachedServer ? 'yes' : 'no') : pending },
    { label: 'Cookies sent', value: settled ? (run.cookiesSent ? 'yes' : 'no') : pending },
    {
      label: 'Page can read it',
      value: settled ? readable : pending,
      flag: settled && result.kind === 'error' ? 'fetch() rejects' : undefined,
    },
  ];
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

function Verdict({ run, settled }: { run: CorsRun; settled: boolean }) {
  return (
    <div className={styles.verdict} aria-live="polite">
      {settled ? (
        <>
          <p className={styles.verdictLine} data-bad={run.result.kind !== 'response' || undefined}>
            {headline(run)}
          </p>
          {run.preflightReasons.length > 0 && (
            <p className={styles.verdictDetail}>
              <span className={styles.verdictLabel}>Why a preflight:</span>{' '}
              {run.preflightReasons.join('; ')}.
            </p>
          )}
          {run.dropped.length > 0 && (
            <p className={styles.verdictDetail}>
              <span className={styles.verdictLabel}>Dropped by the browser:</span>{' '}
              {run.dropped.map((d) => `${d.header.name} (${d.reason})`).join('; ')}.
            </p>
          )}
          {run.result.kind === 'response' && run.crossOrigin && (
            <p className={styles.verdictDetail}>
              <span className={styles.verdictLabel}>Headers the page can read:</span>{' '}
              {run.result.headers.length === 0
                ? 'none'
                : run.result.headers.map((h) => h.name).join(', ')}
            </p>
          )}
        </>
      ) : (
        <p className={styles.verdictLine}>Playing…</p>
      )}
    </div>
  );
}

function Controls({
  scenario,
  controls,
  onRequest,
  onServer,
}: {
  scenario: CorsScenario;
  controls: string[];
  onRequest: (patch: Partial<CorsRequest>) => void;
  onServer: (patch: Partial<CorsServer>) => void;
}) {
  const can = (control: CorsControl) => controls.includes(control);
  const { request, server } = scenario;
  const requestControls = (
    ['pageOrigin', 'method', 'contentType', 'headers', 'credentials', 'mode'] as const
  ).some(can);
  const serverControls = (
    [
      'allowOrigin',
      'allowCredentials',
      'allowMethods',
      'allowHeaders',
      'exposeHeaders',
      'maxAge',
      'optionsStatus',
      'status',
      'corsOnErrors',
    ] as const
  ).some(can);
  const options = <T extends string | number>(values: readonly T[]) =>
    values.map((v) => ({ value: v, label: String(v) }));

  function toggleHeader(header: ExtraHeaderId, on: boolean) {
    const headers = on ? [...request.headers, header] : request.headers.filter((h) => h !== header);
    onRequest({ headers });
  }

  return (
    <div className={styles.controlGroups}>
      {requestControls && (
        <fieldset className={styles.controls}>
          <legend className={styles.controlsTitle}>The page calls fetch()</legend>
          {can('pageOrigin') && (
            <SelectControl
              label="Page origin"
              hint={pageOriginNotes[request.pageOrigin]}
              value={request.pageOrigin}
              options={options(pageOrigins)}
              onChange={(pageOrigin) => onRequest({ pageOrigin })}
            />
          )}
          {can('method') && (
            <SelectControl
              label="method"
              value={request.method}
              options={options(methods)}
              onChange={(method) => onRequest({ method })}
            />
          )}
          {can('contentType') && (
            <SelectControl
              label="Content-Type"
              value={request.contentType}
              options={options(contentTypes)}
              onChange={(contentType) => onRequest({ contentType })}
            />
          )}
          {can('credentials') && (
            <SelectControl
              label="credentials"
              value={request.credentials}
              options={options(['omit', 'same-origin', 'include'] as const)}
              onChange={(credentials) => onRequest({ credentials })}
            />
          )}
          {can('mode') && (
            <SelectControl
              label="mode"
              value={request.mode}
              options={options(['cors', 'no-cors'] as const)}
              onChange={(mode) => onRequest({ mode })}
            />
          )}
          {can('headers') && (
            <fieldset className={styles.checks}>
              <legend className={styles.controlLabel}>Other headers</legend>
              {(Object.keys(extraHeaders) as ExtraHeaderId[]).map((key) => (
                <CheckControl
                  key={key}
                  checked={request.headers.includes(key)}
                  onChange={(on) => toggleHeader(key, on)}
                  label={
                    <code>
                      {extraHeaders[key].name}: {extraHeaders[key].value}
                    </code>
                  }
                />
              ))}
            </fieldset>
          )}
        </fieldset>
      )}

      {serverControls && (
        <fieldset className={styles.controls}>
          <legend className={styles.controlsTitle}>The API answers</legend>
          {can('allowOrigin') && (
            <SelectControl
              label="Access-Control-Allow-Origin"
              hint={
                server.allowOrigin === 'allowlist'
                  ? `Allowlist: ${server.allowlist.join(', ') || '(empty)'}`
                  : allowOriginNotes[server.allowOrigin]
              }
              value={server.allowOrigin}
              options={allowOriginModes.map((m) => ({ value: m, label: allowOriginLabels[m] }))}
              onChange={(allowOrigin) => onServer({ allowOrigin })}
            />
          )}
          {can('allowMethods') && (
            <TextControl
              label="Access-Control-Allow-Methods"
              value={server.allowMethods}
              placeholder="Not sent"
              onChange={(allowMethods) => onServer({ allowMethods })}
            />
          )}
          {can('allowHeaders') && (
            <TextControl
              label="Access-Control-Allow-Headers"
              value={server.allowHeaders}
              placeholder="Not sent"
              onChange={(allowHeaders) => onServer({ allowHeaders })}
            />
          )}
          {can('exposeHeaders') && (
            <TextControl
              label="Access-Control-Expose-Headers"
              value={server.exposeHeaders}
              placeholder="Not sent"
              onChange={(exposeHeaders) => onServer({ exposeHeaders })}
            />
          )}
          {can('maxAge') && (
            <TextControl
              label="Access-Control-Max-Age"
              value={server.maxAge}
              placeholder="Not sent"
              onChange={(maxAge) => onServer({ maxAge })}
            />
          )}
          {can('optionsStatus') && (
            <SelectControl
              label="OPTIONS answer"
              value={server.optionsStatus}
              options={options(optionsStatuses)}
              onChange={(optionsStatus) => onServer({ optionsStatus })}
            />
          )}
          {can('status') && (
            <SelectControl
              label="Response status"
              value={server.status}
              options={options(responseStatuses)}
              onChange={(status) => onServer({ status })}
            />
          )}
          {can('allowCredentials') && (
            <CheckControl
              checked={server.allowCredentials}
              onChange={(allowCredentials) => onServer({ allowCredentials })}
              label={<code>Access-Control-Allow-Credentials: true</code>}
            />
          )}
          {can('corsOnErrors') && (
            <CheckControl
              checked={server.corsOnErrors}
              onChange={(corsOnErrors) => onServer({ corsOnErrors })}
              label="CORS headers on error responses too"
            />
          )}
        </fieldset>
      )}
    </div>
  );
}
