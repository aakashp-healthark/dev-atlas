import { useMemo, useState, type ReactNode } from 'react';
import type { SimulatorData } from '../content/schema';
import { formatMs } from '../engine/format';
import { algorithms } from '../models/rate-limit/limiters';
import {
  algorithmNames,
  defaultRateLimitScenario,
  trafficNotes,
  trafficPatterns,
  type RateLimitControl,
  type RateLimitScenario,
} from '../models/rate-limit/scenario';
import { simulateRateLimit } from '../models/rate-limit/simulate';
import controls from './Playground.module.css';
import { RateLimitChart } from './RateLimitChart';
import { RateLimitResponse } from './RateLimitResponse';
import styles from './Simulator.module.css';

type RateLimitData = Extract<SimulatorData, { model: 'rate-limit' }>;

const windowOptions = [1, 5, 10, 30, 60];
const rateOptions = [0.5, 1, 2, 3, 5, 10];
const limitOptions = [3, 5, 10, 20, 50];
const burstOptions = [0, 1, 3, 5, 10, 20];

/**
 * Rate limiting simulator: pick an algorithm, its limits and a traffic pattern,
 * and see every request's fate on a timeline. Runs the model in src/models/rate-limit.
 */
export function RateLimitSimulator({ data }: { data: RateLimitData }) {
  const [preset, setPreset] = useState<number | null>(0);
  const [scenario, setScenario] = useState<RateLimitScenario>(
    data.presets[0]?.scenario ?? defaultRateLimitScenario,
  );
  const run = useMemo(() => simulateRateLimit(scenario), [scenario]);
  const [selected, setSelected] = useState<number | null>(null);
  const firstRejected = run.requests.findIndex((r) => !r.allowed);
  const shown =
    selected ?? (firstRejected >= 0 ? firstRejected : run.requests.length > 0 ? 0 : null);
  const shownRequest = shown !== null ? run.requests[shown] : undefined;

  function choosePreset(i: number) {
    const next = data.presets[i];
    if (!next) return;
    setPreset(i);
    setScenario(next.scenario);
    setSelected(null);
  }

  function edit(patch: Partial<RateLimitScenario>) {
    setPreset(null);
    setSelected(null);
    setScenario((s) => ({ ...s, ...patch }));
  }

  const can = (control: RateLimitControl) => data.controls.includes(control);
  const note = preset !== null ? data.presets[preset]?.note : undefined;
  const usesBurst = scenario.algorithm === 'token-bucket' || scenario.algorithm === 'leaky-bucket';
  const { stats } = run;
  const perWindow = `${scenario.windowSeconds} s`;
  // What a correct limiter can let through in one window: the limit, plus the bucket for a token bucket.
  const ceiling =
    scenario.algorithm === 'token-bucket'
      ? {
          max: scenario.limit + Math.max(1, scenario.burst),
          note: `rate ${scenario.limit} + bucket ${Math.max(1, scenario.burst)}`,
        }
      : { max: scenario.limit, note: `limit ${scenario.limit}` };

  return (
    <div className={controls.playground}>
      {data.presets.length > 1 && (
        <div className={controls.presets} role="group" aria-label="Scenarios">
          <span className={controls.presetsLabel}>Scenarios</span>
          {data.presets.map((p, i) => (
            <button
              key={p.label}
              type="button"
              className={controls.preset}
              aria-pressed={preset === i}
              onClick={() => choosePreset(i)}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      {note && <p className={controls.note}>{note}</p>}

      <div className={styles.controls}>
        {can('algorithm') && (
          <Control label="Algorithm" wide>
            <select
              className={controls.select}
              value={scenario.algorithm}
              onChange={(e) => {
                const algorithm = algorithms.find((a) => a === e.target.value);
                if (algorithm) edit({ algorithm });
              }}
            >
              {algorithms.map((a) => (
                <option key={a} value={a}>
                  {algorithmNames[a]}
                </option>
              ))}
            </select>
          </Control>
        )}
        {can('limit') && (
          <NumberSelect
            label={usesBurst ? 'Rate (requests)' : 'Limit'}
            value={scenario.limit}
            options={limitOptions}
            onChange={(limit) => edit({ limit })}
          />
        )}
        {can('windowSeconds') && (
          <NumberSelect
            label={usesBurst ? 'Per (seconds)' : 'Window (seconds)'}
            value={scenario.windowSeconds}
            options={windowOptions}
            onChange={(windowSeconds) => edit({ windowSeconds })}
          />
        )}
        {can('burst') && usesBurst && (
          <NumberSelect
            label={scenario.algorithm === 'token-bucket' ? 'Bucket size' : 'Queue size'}
            value={scenario.burst}
            options={burstOptions}
            onChange={(burst) => edit({ burst })}
          />
        )}
        {can('traffic') && (
          <Control label="Traffic" hint={trafficNotes[scenario.traffic]}>
            <select
              className={controls.select}
              value={scenario.traffic}
              onChange={(e) => {
                const traffic = trafficPatterns.find((p) => p === e.target.value);
                if (traffic) edit({ traffic });
              }}
            >
              {trafficPatterns.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Control>
        )}
        {can('rate') && scenario.traffic !== 'boundary' && (
          <NumberSelect
            label="Client sends (per second)"
            value={scenario.rate}
            options={rateOptions}
            onChange={(rate) => edit({ rate })}
          />
        )}
        {can('instances') && (
          <NumberSelect
            label="Server instances"
            value={scenario.instances}
            options={[1, 2, 3, 4]}
            onChange={(instances) => edit({ instances })}
          />
        )}
        {can('store') && scenario.instances > 1 && (
          <Control label="Counters">
            <select
              className={controls.select}
              value={scenario.store}
              onChange={(e) => edit({ store: e.target.value === 'local' ? 'local' : 'shared' })}
            >
              <option value="shared">Shared store</option>
              <option value="local">Each server its own</option>
            </select>
          </Control>
        )}
      </div>

      <dl className={styles.stats}>
        <Stat label="Sent" value={stats.sent} />
        <Stat label="Allowed" value={stats.allowed} />
        <Stat label="Rejected" value={stats.rejected} />
        <Stat
          label={`Most in any ${perWindow}`}
          value={stats.peakPerWindow}
          note={ceiling.note}
          over={stats.peakPerWindow > ceiling.max}
        />
        {scenario.algorithm === 'leaky-bucket' && (
          <Stat label="Longest wait" value={formatMs(stats.maxDelayMs)} />
        )}
      </dl>

      <div className={styles.legend} aria-hidden="true">
        <span>
          <svg width="12" height="12">
            <circle className={styles.allowed} cx="6" cy="6" r="4" />
          </svg>
          Allowed
        </span>
        <span>
          <svg width="26" height="12">
            <g className={styles.delayed}>
              <line x1="6" x2="22" y1="6" y2="6" />
              <circle cx="6" cy="6" r="4" />
              <circle className={styles.done} cx="22" cy="6" r="2.5" />
            </g>
          </svg>
          Allowed after waiting
        </span>
        <span>
          <svg width="12" height="12">
            <g className={styles.rejected}>
              <path d="M2,2L10,10M10,2L2,10" />
            </g>
          </svg>
          Rejected
        </span>
        <span>
          <svg width="18" height="12">
            <path className={styles.level} d="M1,9H7V4H17" />
          </svg>
          {run.level.label}
          {scenario.instances > 1 && scenario.store === 'local' ? ' (server 1)' : ''}
        </span>
        <span>
          <svg width="18" height="12">
            <line className={styles.limitLine} x1="1" x2="17" y1="6" y2="6" />
          </svg>
          {usesBurst
            ? scenario.algorithm === 'token-bucket'
              ? 'Bucket size'
              : 'Queue size'
            : 'Limit'}
        </span>
      </div>

      <RateLimitChart
        key={JSON.stringify(scenario)}
        run={run}
        algorithm={scenario.algorithm}
        instances={scenario.instances}
        selected={shown}
        onSelect={setSelected}
      />

      {shownRequest && (
        <RateLimitResponse request={shownRequest} scenario={scenario} index={shown ?? 0} />
      )}

      <details className={controls.exchange}>
        <summary>Show the requests as a table</summary>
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
                    {r.allowed ? (r.delayMs > 0 ? 'Allowed after waiting' : 'Allowed') : 'Rejected'}
                  </td>
                  <td>
                    {r.allowed
                      ? r.delayMs > 0
                        ? formatMs(r.delayMs)
                        : '—'
                      : formatMs(r.retryAfterMs ?? 0)}
                  </td>
                  <td>{r.remaining}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function Control({
  label,
  hint,
  wide,
  children,
}: {
  label: string;
  hint?: string;
  /** Takes two columns when there is room, for long option names. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={wide ? `${styles.control} ${styles.controlWide}` : styles.control}>
      <span className={controls.fieldLabel}>{label}</span>
      {children}
      {hint && <span className={controls.hint}>{hint}</span>}
    </label>
  );
}

function NumberSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: number[];
  onChange: (value: number) => void;
}) {
  const all = options.includes(value) ? options : [...options, value].sort((a, b) => a - b);
  return (
    <Control label={label}>
      <select
        className={controls.select}
        value={String(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {all.map((o) => (
          <option key={o} value={String(o)}>
            {o}
          </option>
        ))}
      </select>
    </Control>
  );
}

function Stat({
  label,
  value,
  note,
  over,
}: {
  label: string;
  value: number | string;
  note?: string;
  over?: boolean;
}) {
  return (
    <div className={styles.stat} data-over={over || undefined}>
      <dt>{label}</dt>
      <dd>
        {value}
        {note && <span className={styles.statNote}> {note}</span>}
        {over && <span className={styles.statFlag}> Over the limit</span>}
      </dd>
    </div>
  );
}
