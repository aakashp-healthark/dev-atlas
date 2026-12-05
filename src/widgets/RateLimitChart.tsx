import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatMs } from '../engine/format';
import type { Algorithm } from '../models/rate-limit/limiters';
import type { RateLimitRun, RequestResult } from '../models/rate-limit/simulate';
import styles from './Figure.module.css';

const MARGIN = { left: 56, right: 14 };
const ROW = 9;
const DOT_GAP = 7;
const MAX_ROWS = 10;
const LEVEL_HEIGHT = 96;
const AXIS_HEIGHT = 26;
const GAP = 14;

const MIN_WIDTH = 320;

/**
 * Width of an element, kept up to date. Measured before the first paint, so the
 * chart never flashes at the fallback width; the fallback is for test environments.
 */
function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (w: number) => {
      if (w > 0) setWidth(Math.max(MIN_WIDTH, Math.floor(w)));
    };
    measure(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) measure(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

interface Placed {
  request: RequestResult;
  x: number;
  /** Where processing starts, for a delayed request. */
  x2: number;
  lane: number;
  row: number;
}

/** Stacks marks that would overlap into rows, per lane. */
function place(requests: RequestResult[], sx: (t: number) => number, lanes: number) {
  const ends: number[][] = Array.from({ length: lanes }, () => []);
  const placed: Placed[] = requests.map((request) => {
    const x = sx(request.t);
    const x2 = sx(request.t + request.delayMs);
    const lane = lanes > 1 ? request.instance : 0;
    const rows = ends[lane] ?? [];
    let row = rows.findIndex((end) => x - end >= DOT_GAP);
    if (row === -1) {
      row = rows.length < MAX_ROWS ? rows.length : MAX_ROWS - 1;
    }
    rows[row] = Math.max(x, x2);
    ends[lane] = rows;
    return { request, x, x2, lane, row };
  });
  const rowCount = Math.max(1, ...ends.map((r) => r.length));
  return { placed, rowCount };
}

function describe(r: RequestResult): string {
  const at = `${(r.t / 1000).toFixed(2)} s`;
  if (!r.allowed) return `${at}: rejected, retry after ${formatMs(r.retryAfterMs ?? 0)}`;
  if (r.delayMs > 0) return `${at}: allowed after waiting ${formatMs(r.delayMs)}`;
  return `${at}: allowed, ${r.remaining} left`;
}

/**
 * Two plots on one time axis: every request (allowed, delayed or rejected), and
 * the limiter's level (count, tokens or queue) against its ceiling.
 */
export function RateLimitChart({
  run,
  algorithm,
  instances,
  selected,
  onSelect,
  time,
}: {
  run: RateLimitRun;
  algorithm: Algorithm;
  instances: number;
  selected: number | null;
  onSelect: (index: number) => void;
  /** Simulated time to draw up to, with a playhead. Leave out to draw the whole run. */
  time?: number;
}) {
  const [ref, width] = useWidth(640);
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);

  const lanes = instances;
  const plotRight = width - MARGIN.right;
  const sx = (t: number) => MARGIN.left + (t / run.durationMs) * (plotRight - MARGIN.left);
  const { placed, rowCount } = place(run.requests, sx, lanes);
  const laneHeight = rowCount * ROW + 12;
  const requestsHeight = lanes * laneHeight;
  const levelTop = requestsHeight + GAP;
  const height = levelTop + LEVEL_HEIGHT + AXIS_HEIGHT;

  const observedMax = Math.max(0, ...run.samples.flatMap((s) => s.levels));
  const yMax = Math.max(1, run.level.max, Math.ceil(observedMax));
  const sy = (v: number) => levelTop + LEVEL_HEIGHT - (v / yMax) * (LEVEL_HEIGHT - 8);

  const now = time ?? run.durationMs;
  const levelPath = run.samples
    .filter((s) => s.t <= now)
    .map((s, i) => {
      const x = sx(s.t).toFixed(1);
      const y = sy(s.levels[0] ?? 0).toFixed(1);
      return i === 0 ? `M${x},${y}` : `H${x}V${y}`;
    })
    .join('');

  const tickEvery = run.durationMs > 60_000 ? 10_000 : 5000;
  const ticks: number[] = [];
  for (let t = 0; t <= run.durationMs; t += tickEvery) ticks.push(t);
  const windowLines: number[] = [];
  if (algorithm === 'fixed-window' || algorithm === 'sliding-counter') {
    for (let t = run.windowMs; t < run.durationMs; t += run.windowMs) windowLines.push(t);
  }

  const markY = (p: Placed) => p.lane * laneHeight + laneHeight - 8 - p.row * ROW;
  const active = hover ?? (focused ? selected : null);
  const activePlaced = active !== null ? placed[active] : undefined;

  function nearest(clientX: number, svg: SVGSVGElement): number | null {
    if (placed.length === 0) return null;
    const x = clientX - svg.getBoundingClientRect().left;
    let best = 0;
    let bestDistance = Infinity;
    placed.forEach((p, i) => {
      if (p.request.t >= now && now < run.durationMs) return;
      const d = Math.abs(p.x - x);
      if (d < bestDistance) {
        best = i;
        bestDistance = d;
      }
    });
    return bestDistance <= 24 ? best : null;
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    setHover(nearest(e.clientX, e.currentTarget));
  }

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    const i = nearest(e.clientX, e.currentTarget);
    if (i !== null) onSelect(i);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (run.requests.length === 0) return;
    const last = run.requests.length - 1;
    const current = selected ?? -1;
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = Math.min(last, current + 1);
    if (e.key === 'ArrowLeft') next = Math.max(0, current - 1);
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = last;
    if (next === null) return;
    e.preventDefault();
    onSelect(next);
  }

  return (
    <div
      ref={ref}
      className={styles.chart}
      tabIndex={0}
      role="group"
      aria-label="Requests over time. Use the left and right arrow keys to move between requests."
      onKeyDown={onKeyDown}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <svg
        width={width}
        height={height}
        aria-hidden="true"
        onPointerMove={onPointerMove}
        onPointerLeave={() => setHover(null)}
        onPointerDown={onPointerDown}
      >
        {/* Grid: time ticks, and window edges for the window algorithms. */}
        {ticks.map((t) => (
          <line
            key={`tick-${t}`}
            className={styles.grid}
            x1={sx(t)}
            x2={sx(t)}
            y1={0}
            y2={levelTop + LEVEL_HEIGHT}
          />
        ))}
        {windowLines.map((t) => (
          <line
            key={`window-${t}`}
            className={styles.windowEdge}
            x1={sx(t)}
            x2={sx(t)}
            y1={0}
            y2={levelTop + LEVEL_HEIGHT}
          />
        ))}

        {/* Lanes */}
        {Array.from({ length: lanes }, (_, lane) => (
          <g key={lane}>
            <line
              className={styles.baseline}
              x1={MARGIN.left}
              x2={plotRight}
              y1={(lane + 1) * laneHeight - 2}
              y2={(lane + 1) * laneHeight - 2}
            />
            <text
              className={styles.axisLabel}
              x={MARGIN.left - 8}
              y={lane * laneHeight + laneHeight / 2 + 4}
              textAnchor="end"
            >
              {lanes > 1 ? `Server ${lane + 1}` : 'Requests'}
            </text>
          </g>
        ))}

        {/* Requests */}
        <g>
          {placed.map((p, i) => {
            if (p.request.t >= now && now < run.durationMs) return null;
            const y = markY(p);
            const waitEnd = Math.min(p.x2, sx(now));
            const isActive = i === active || i === selected;
            if (!p.request.allowed) {
              return (
                <g key={i} className={styles.rejected} data-active={isActive || undefined}>
                  <path
                    className={styles.ring}
                    d={`M${p.x - 4},${y - 4}L${p.x + 4},${y + 4}M${p.x + 4},${y - 4}L${p.x - 4},${y + 4}`}
                  />
                  <path
                    d={`M${p.x - 4},${y - 4}L${p.x + 4},${y + 4}M${p.x + 4},${y - 4}L${p.x - 4},${y + 4}`}
                  />
                </g>
              );
            }
            if (p.request.delayMs > 0) {
              return (
                <g key={i} className={styles.delayed} data-active={isActive || undefined}>
                  <line x1={p.x} x2={waitEnd} y1={y} y2={y} />
                  <circle cx={p.x} cy={y} r={4} />
                  {p.request.t + p.request.delayMs <= now && (
                    <circle className={styles.done} cx={p.x2} cy={y} r={2.5} />
                  )}
                </g>
              );
            }
            return (
              <circle
                key={i}
                className={styles.allowed}
                data-active={isActive || undefined}
                cx={p.x}
                cy={y}
                r={4}
              />
            );
          })}
        </g>

        {/* Level */}
        <line className={styles.baseline} x1={MARGIN.left} x2={plotRight} y1={sy(0)} y2={sy(0)} />
        <line
          className={styles.limitLine}
          x1={MARGIN.left}
          x2={plotRight}
          y1={sy(run.level.max)}
          y2={sy(run.level.max)}
        />
        {/* Labels closer than a line of text to their neighbour are left out. */}
        {sy(0) - sy(run.level.max) >= 12 && (
          <text
            className={styles.axisLabel}
            x={MARGIN.left - 8}
            y={sy(run.level.max) + 4}
            textAnchor="end"
          >
            {run.level.max}
          </text>
        )}
        {yMax > run.level.max && sy(run.level.max) - sy(yMax) >= 12 && (
          <text className={styles.axisLabel} x={MARGIN.left - 8} y={sy(yMax) + 4} textAnchor="end">
            {yMax}
          </text>
        )}
        <text className={styles.axisLabel} x={MARGIN.left - 8} y={sy(0) + 4} textAnchor="end">
          0
        </text>
        <path className={styles.level} d={levelPath} />

        {/* Time axis */}
        {ticks.map((t) => (
          <text
            key={`label-${t}`}
            className={styles.axisLabel}
            x={sx(t)}
            y={height - 8}
            textAnchor="middle"
          >
            {t / 1000} s
          </text>
        ))}

        {time !== undefined && time < run.durationMs && (
          <line
            className={styles.playhead}
            x1={sx(time)}
            x2={sx(time)}
            y1={0}
            y2={levelTop + LEVEL_HEIGHT}
          />
        )}

        {activePlaced && (
          <line
            className={styles.crosshair}
            x1={activePlaced.x}
            x2={activePlaced.x}
            y1={0}
            y2={levelTop + LEVEL_HEIGHT}
          />
        )}
      </svg>

      {activePlaced && (
        <div
          className={styles.tooltip}
          style={{
            left: Math.min(Math.max(activePlaced.x, 90), width - 90),
            top: markY(activePlaced) - 12,
          }}
        >
          {describe(activePlaced.request)}
        </div>
      )}
      <p className={styles.visuallyHidden} aria-live="polite">
        {selected !== null && run.requests[selected] ? describe(run.requests[selected]) : ''}
      </p>
    </div>
  );
}
