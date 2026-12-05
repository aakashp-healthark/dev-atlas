import { useMemo, useState } from 'react';
import { formatMs } from '../engine/format';
import { usePlayback, usePlaybackKeys } from '../engine/playback';
import { rateLimitResponse } from '../models/rate-limit/headers';
import { algorithms } from '../models/rate-limit/limiters';
import {
  algorithmNames,
  RateLimitScenarioSchema,
  trafficNotes,
  trafficPatterns,
  type RateLimitControl,
  type RateLimitScenario,
} from '../models/rate-limit/scenario';
import {
  peakInWindow,
  simulateRateLimit,
  type RateLimitRun,
  type RequestResult,
} from '../models/rate-limit/simulate';
import type { FigureProps } from './figure';
import styles from './Figure.module.css';
import { FigureFrame, Readouts, SelectControl, type Readout } from './FigureParts';
import { RateLimitChart } from './RateLimitChart';
import { RateLimitFlow } from './RateLimitFlow';

/** Real time for 30 simulated seconds. Longer runs play faster, up to a 24-second cap. */
const SPEED = 2.5;
const MAX_PLAY_MS = 24_000;
/** Real time one hop between two boxes takes. */
const HOP_REAL_MS = 380;

const windowOptions = [1, 5, 10, 30, 60];
const rateOptions = [0.5, 1, 2, 3, 5, 10];
const limitOptions = [3, 5, 10, 20, 50];
const burstOptions = [0, 1, 3, 5, 10, 20];

/**
 * The rate limiting figure: requests flow from the client through the limiter, in
 * simulated time, and land on the timeline under it as the playhead passes. Below
 * the playback bar: the counts so far, the last response and the settings.
 */
export default function RateLimitFigure({ input, controls, onChange, caption }: FigureProps) {
  const scenario = useMemo(() => RateLimitScenarioSchema.parse(input), [input]);
  const run = useMemo(() => simulateRateLimit(scenario), [scenario]);
  const runKey = useMemo(() => JSON.stringify(scenario), [scenario]);
  const speed = Math.max(SPEED, run.durationMs / MAX_PLAY_MS);
  const playback = usePlayback(run.durationMs, run.durationMs / speed, runKey);
  usePlaybackKeys(playback);
  const [selected, setSelected] = useState<{ key: string; index: number } | null>(null);
  const selectedIndex = selected?.key === runKey ? selected.index : null;

  const { time } = playback;
  const hop = HOP_REAL_MS * speed;
  const arrived = run.requests.filter((r) => r.t < time);
  const shownIndex = selectedIndex ?? (arrived.length > 0 ? arrived.length - 1 : null);
  const shown = shownIndex !== null ? run.requests[shownIndex] : undefined;

  function edit(patch: Partial<RateLimitScenario>) {
    onChange({ ...scenario, ...patch });
  }

  return (
    <FigureFrame
      caption={caption}
      playback={playback}
      durationMs={run.durationMs}
      stage={
        <>
          <RateLimitFlow scenario={scenario} run={run} time={time} hop={hop} />
          <div className={styles.chartBlock}>
            <RateLimitChart
              run={run}
              algorithm={scenario.algorithm}
              instances={scenario.instances}
              selected={selectedIndex}
              onSelect={(index) => setSelected({ key: runKey, index })}
              time={time}
            />
            <Legend scenario={scenario} run={run} />
          </div>
        </>
      }
    >
      <Readouts items={readouts(scenario, run, arrived)} />

      <ResponseLine
        request={shown}
        index={shownIndex}
        scenario={scenario}
        chosen={selectedIndex !== null}
      />

      {controls.length > 0 && <Controls scenario={scenario} controls={controls} onEdit={edit} />}

      <RequestTable scenario={scenario} run={run} />
    </FigureFrame>
  );
}

// ── Readouts ──────────────────────────────────────────────────────────────────

function readouts(
  scenario: RateLimitScenario,
  run: RateLimitRun,
  arrived: RequestResult[],
): Readout[] {
  const allowed = arrived.filter((r) => r.allowed);
  const ceiling =
    scenario.algorithm === 'token-bucket'
      ? {
          max: scenario.limit + Math.max(1, scenario.burst),
          note: `limit ${scenario.limit} + bucket ${Math.max(1, scenario.burst)}`,
        }
      : { max: scenario.limit, note: `limit ${scenario.limit}` };
  const peak = peakInWindow(
    allowed.map((r) => r.t + r.delayMs),
    run.windowMs,
  );
  const items: Readout[] = [
    { label: 'Sent', value: String(arrived.length) },
    { label: 'Allowed', value: String(allowed.length) },
    { label: 'Rejected', value: String(arrived.length - allowed.length), bad: true },
    {
      label: `Most in any ${scenario.windowSeconds} s`,
      value: String(peak),
      note: scenario.algorithm === 'none' ? 'no limit' : ceiling.note,
      flag: scenario.algorithm !== 'none' && peak > ceiling.max ? 'over the limit' : undefined,
    },
  ];
  if (scenario.algorithm === 'leaky-bucket') {
    const wait = Math.max(0, ...allowed.map((r) => r.delayMs));
    items.push({ label: 'Longest wait', value: formatMs(wait) });
  }
  return items;
}

// ── The last response ─────────────────────────────────────────────────────────

function ResponseLine({
  request,
  index,
  scenario,
  chosen,
}: {
  request: RequestResult | undefined;
  index: number | null;
  scenario: RateLimitScenario;
  chosen: boolean;
}) {
  if (!request || index === null) {
    return (
      <p className={styles.response} aria-live="off">
        <span className={styles.responseWho}>No request yet</span>
      </p>
    );
  }
  const response = rateLimitResponse(request, scenario);
  const shown = response.headers.filter((h) => h.highlight);
  const waited = request.allowed && request.delayMs > 0;
  return (
    <p className={styles.response} data-bad={!request.allowed || undefined}>
      <span className={styles.responseWho}>
        {chosen ? 'Selected' : 'Last'}: request {index + 1} at {(request.t / 1000).toFixed(2)} s
        {waited ? `, waited ${formatMs(request.delayMs)}` : ''}
      </span>
      <span className={styles.responseStatus}>{response.line.replace('HTTP/1.1 ', '')}</span>
      {shown.map((h) => (
        <span key={h.name} className={styles.responseHeader}>
          {h.name}: {h.value}
        </span>
      ))}
    </p>
  );
}

// ── Legend, controls and table ────────────────────────────────────────────────

function Legend({ scenario, run }: { scenario: RateLimitScenario; run: RateLimitRun }) {
  const bucket =
    scenario.algorithm === 'token-bucket'
      ? 'Bucket size'
      : scenario.algorithm === 'leaky-bucket'
        ? 'Queue size'
        : 'Limit';
  return (
    <ul className={styles.legend} aria-label="Key">
      <li>
        <svg width="12" height="12" aria-hidden="true">
          <circle className={styles.allowed} cx="6" cy="6" r="4" />
        </svg>
        Allowed
      </li>
      {scenario.algorithm === 'leaky-bucket' && (
        <li>
          <svg width="26" height="12" aria-hidden="true">
            <g className={styles.delayed}>
              <line x1="6" x2="22" y1="6" y2="6" />
              <circle cx="6" cy="6" r="4" />
              <circle className={styles.done} cx="22" cy="6" r="2.5" />
            </g>
          </svg>
          Waited, then allowed
        </li>
      )}
      {scenario.algorithm !== 'none' && (
        <li>
          <svg width="12" height="12" aria-hidden="true">
            <g className={styles.rejected}>
              <path d="M2,2L10,10M10,2L2,10" />
            </g>
          </svg>
          Rejected
        </li>
      )}
      <li>
        <svg width="18" height="12" aria-hidden="true">
          <path className={styles.level} d="M1,9H7V4H17" />
        </svg>
        {run.level.label}
        {scenario.instances > 1 && scenario.store === 'local' ? ' (server 1)' : ''}
      </li>
      <li>
        <svg width="18" height="12" aria-hidden="true">
          <line className={styles.limitLine} x1="1" x2="17" y1="6" y2="6" />
        </svg>
        {bucket}
      </li>
    </ul>
  );
}

function Controls({
  scenario,
  controls,
  onEdit,
}: {
  scenario: RateLimitScenario;
  controls: string[];
  onEdit: (patch: Partial<RateLimitScenario>) => void;
}) {
  const can = (control: RateLimitControl) => controls.includes(control);
  const usesBurst = scenario.algorithm === 'token-bucket' || scenario.algorithm === 'leaky-bucket';
  const numbers = (options: number[], value: number) =>
    (options.includes(value) ? options : [...options, value].sort((a, b) => a - b)).map((o) => ({
      value: o,
      label: String(o),
    }));

  return (
    <fieldset className={styles.controls}>
      <legend className={styles.controlsTitle}>Try it</legend>
      {can('algorithm') && (
        <SelectControl
          label="Algorithm"
          value={scenario.algorithm}
          options={algorithms.map((a) => ({ value: a, label: algorithmNames[a] }))}
          onChange={(algorithm) => onEdit({ algorithm })}
        />
      )}
      {can('limit') && scenario.algorithm !== 'none' && (
        <SelectControl
          label={usesBurst ? 'Rate (requests)' : 'Limit'}
          value={scenario.limit}
          options={numbers(limitOptions, scenario.limit)}
          onChange={(limit) => onEdit({ limit })}
        />
      )}
      {can('windowSeconds') && (
        <SelectControl
          label={usesBurst ? 'Per (seconds)' : 'Window (seconds)'}
          value={scenario.windowSeconds}
          options={numbers(windowOptions, scenario.windowSeconds)}
          onChange={(windowSeconds) => onEdit({ windowSeconds })}
        />
      )}
      {can('burst') && usesBurst && (
        <SelectControl
          label={scenario.algorithm === 'token-bucket' ? 'Bucket size' : 'Queue size'}
          value={scenario.burst}
          options={numbers(burstOptions, scenario.burst)}
          onChange={(burst) => onEdit({ burst })}
        />
      )}
      {can('traffic') && (
        <SelectControl
          label="Traffic"
          hint={trafficNotes[scenario.traffic]}
          value={scenario.traffic}
          options={trafficPatterns.map((p) => ({ value: p, label: p }))}
          onChange={(traffic) => onEdit({ traffic })}
        />
      )}
      {can('rate') && scenario.traffic !== 'boundary' && (
        <SelectControl
          label="Client sends per second"
          value={scenario.rate}
          options={numbers(rateOptions, scenario.rate)}
          onChange={(rate) => onEdit({ rate })}
        />
      )}
      {can('instances') && (
        <SelectControl
          label="Servers"
          value={scenario.instances}
          options={numbers([1, 2, 3, 4], scenario.instances)}
          onChange={(instances) => onEdit({ instances })}
        />
      )}
      {can('store') && scenario.instances > 1 && (
        <SelectControl
          label="Counters"
          value={scenario.store}
          options={[
            { value: 'shared', label: 'One shared store' },
            { value: 'local', label: 'Each server its own' },
          ]}
          onChange={(store) => onEdit({ store })}
        />
      )}
    </fieldset>
  );
}

function RequestTable({ scenario, run }: { scenario: RateLimitScenario; run: RateLimitRun }) {
  return (
    <details className={styles.more}>
      <summary>Every request as a table</summary>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Arrived</th>
              {scenario.instances > 1 && <th scope="col">Server</th>}
              <th scope="col">Result</th>
              <th scope="col">Wait or retry after</th>
              <th scope="col">Left</th>
            </tr>
          </thead>
          <tbody>
            {run.requests.map((r, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{(r.t / 1000).toFixed(2)} s</td>
                {scenario.instances > 1 && <td>{r.instance + 1}</td>}
                <td>
                  {r.allowed ? (r.delayMs > 0 ? 'Waited, then allowed' : 'Allowed') : 'Rejected'}
                </td>
                <td>
                  {r.allowed
                    ? r.delayMs > 0
                      ? formatMs(r.delayMs)
                      : '–'
                    : formatMs(r.retryAfterMs ?? 0)}
                </td>
                <td>{r.remaining}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
