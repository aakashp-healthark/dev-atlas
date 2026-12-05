import { useLayoutEffect, useRef, useState } from 'react';
import type { Algorithm } from '../models/rate-limit/limiters';
import { algorithmNames, type RateLimitScenario } from '../models/rate-limit/scenario';
import type { RateLimitRun } from '../models/rate-limit/simulate';
import styles from './Figure.module.css';

/**
 * The flow: client, limiter, API, or client, balancer and servers. Requests travel
 * along the wires in simulated time; rejections travel back to the client.
 * Below 560 pixels the drawing stands upright, so its text stays readable on a phone.
 */

interface Pt {
  x: number;
  y: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const NARROW = 560;

/** Whether the element is narrower than `limit`. Measured before paint; wide when unknown. */
function useNarrow(limit: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (w: number) => {
      if (w > 0) setNarrow(w < limit);
    };
    measure(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) measure(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [limit]);
  return [ref, narrow] as const;
}

/** A point a fraction `p` of the way along a polyline, by length. */
function along(points: Pt[], p: number): Pt {
  const clamped = Math.max(0, Math.min(1, p));
  const lengths = points.slice(1).map((b, i) => {
    const a = points[i]!;
    return Math.hypot(b.x - a.x, b.y - a.y);
  });
  const total = lengths.reduce((s, l) => s + l, 0);
  let left = clamped * total;
  for (let i = 0; i < lengths.length; i++) {
    const l = lengths[i]!;
    const a = points[i]!;
    const b = points[i + 1]!;
    if (left <= l || i === lengths.length - 1) {
      const f = l === 0 ? 0 : Math.min(1, left / l);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
    left -= l;
  }
  return points[points.length - 1] ?? { x: 0, y: 0 };
}

/** Level of limiter `i` at a time, from the run's 100 ms samples. */
function levelAt(run: RateLimitRun, time: number, i: number): number {
  const index = Math.min(run.samples.length - 1, Math.max(0, Math.floor(time / 100)));
  return run.samples[index]?.levels[i] ?? 0;
}

function levelText(algorithm: Algorithm, level: number, max: number, short = false): string {
  const n = Math.round(level);
  if (short) {
    return algorithm === 'token-bucket'
      ? `${Math.floor(level + 1e-9)}/${max} tokens`
      : `${algorithm === 'sliding-counter' ? level.toFixed(1) : n}/${max}`;
  }
  switch (algorithm) {
    case 'none':
      return `${n} in the last window`;
    case 'token-bucket':
      return `${Math.floor(level + 1e-9)} of ${max} tokens`;
    case 'leaky-bucket':
      return `${n} of ${max} waiting`;
    case 'sliding-counter':
      return `about ${level.toFixed(1)} of ${max}`;
    default:
      return `${n} of ${max} used`;
  }
}

/** The client's two lines: how fast it sends, and in what pattern. Short enough for the box. */
function clientLines(scenario: RateLimitScenario): [string, string] {
  if (scenario.traffic === 'boundary') return ['bursts at each', 'window edge'];
  const rate = `${scenario.rate} per second`;
  if (scenario.traffic === 'bursts') return [rate, 'avg, in bursts'];
  if (scenario.traffic === 'random') return [rate, 'avg, at random'];
  return [rate, 'evenly spaced'];
}

function ClientBox({ box, scenario, pad }: { box: Box; scenario: RateLimitScenario; pad: number }) {
  const [rate, pattern] = clientLines(scenario);
  return (
    <g className={styles.node}>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} />
      <text className={styles.nodeName} x={box.x + pad} y={box.y + 25}>
        client
      </text>
      <text className={styles.nodeSub} x={box.x + pad} y={box.y + 46}>
        {rate}
      </text>
      <text className={styles.nodeSub} x={box.x + pad} y={box.y + 64}>
        {pattern}
      </text>
    </g>
  );
}

/** A row of cells, one per unit of the limiter's ceiling, filled up to the level. */
function Meter({
  x,
  y,
  width,
  level,
  max,
}: {
  x: number;
  y: number;
  width: number;
  level: number;
  max: number;
}) {
  if (max <= 0) return null;
  const cells = Math.min(max, 20);
  const per = max / cells;
  const gap = 2;
  const cw = (width - gap * (cells - 1)) / cells;
  const filled = Math.round(level / per);
  return (
    <g className={styles.meter}>
      {Array.from({ length: cells }, (_, i) => (
        <rect
          key={i}
          x={x + i * (cw + gap)}
          y={y}
          width={cw}
          height={7}
          data-on={i < filled || undefined}
        />
      ))}
    </g>
  );
}

function Cross({ at }: { at: Pt }) {
  const { x, y } = at;
  const d = `M${x - 5},${y - 5}L${x + 5},${y + 5}M${x + 5},${y - 5}L${x - 5},${y + 5}`;
  return (
    <g className={styles.reject}>
      <path className={styles.rejectRing} d={d} />
      <path d={d} />
    </g>
  );
}

function Packet({ at }: { at: Pt }) {
  return <circle className={styles.packet} cx={at.x} cy={at.y} r={5} />;
}

function Wire({ from, to, kind = 'wire' }: { from: Pt; to: Pt; kind?: 'wire' | 'back' | 'store' }) {
  const className =
    kind === 'back' ? styles.wireBack : kind === 'store' ? styles.wireStore : styles.wire;
  return <line className={className} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
}

interface Props {
  scenario: RateLimitScenario;
  run: RateLimitRun;
  time: number;
  /** Simulated milliseconds one trip along a wire takes. */
  hop: number;
}

export function RateLimitFlow(props: Props) {
  const [ref, narrow] = useNarrow(NARROW);
  return (
    <div ref={ref}>
      {props.scenario.instances > 1 ? (
        <ClusterFlow {...props} narrow={narrow} />
      ) : (
        <SingleFlow {...props} narrow={narrow} />
      )}
    </div>
  );
}

/** One server: client, limiter, API, with rejections returning to the client. */
function SingleFlow({ scenario, run, time, hop, narrow }: Props & { narrow: boolean }) {
  const limited = scenario.algorithm !== 'none';
  const level = levelAt(run, time, 0);
  const served = run.requests.filter((r) => r.allowed && r.t + r.delayMs + hop <= time).length;

  // Wide: left to right, no wider than the column it sits in, so its 12-unit text
  // renders at 12 pixels or more. Narrow: top to bottom.
  const g = narrow
    ? (() => {
        const client: Box = { x: 100, y: 8, w: 180, h: 76 };
        const limiter: Box = { x: 90, y: 148, w: 200, h: 100 };
        const api: Box = { x: 100, y: 320, w: 180, h: 56 };
        const cx = 190;
        return {
          width: 380,
          height: 384,
          client,
          limiter,
          api,
          inPath: [
            { x: cx, y: client.y + client.h },
            { x: cx, y: limiter.y },
          ],
          outPath: [
            { x: cx, y: limiter.y + limiter.h },
            { x: cx, y: api.y },
          ],
          backPath: [
            { x: cx + 26, y: limiter.y },
            { x: cx + 26, y: client.y + client.h },
          ],
          label: {
            x: cx + 36,
            y: (client.y + client.h + limiter.y) / 2 + 4,
            anchor: 'start' as const,
          },
        };
      })()
    : (() => {
        const client: Box = { x: 1, y: 20, w: 160, h: 76 };
        const limiter: Box = { x: 230, y: 8, w: 200, h: 100 };
        const api: Box = { x: 499, y: 26, w: 140, h: 64 };
        const y = limiter.y + limiter.h / 2;
        // Rejections drop out of the limiter and run back under the drawing to the client.
        const under = limiter.y + limiter.h + 22;
        const drop = limiter.x + 24;
        const rise = client.x + client.w / 2;
        return {
          width: 640,
          height: 156,
          client,
          limiter,
          api,
          inPath: [
            { x: client.x + client.w, y },
            { x: limiter.x, y },
          ],
          outPath: [
            { x: limiter.x + limiter.w, y },
            { x: api.x, y },
          ],
          backPath: [
            { x: drop, y: limiter.y + limiter.h },
            { x: drop, y: under },
            { x: rise, y: under },
            { x: rise, y: client.y + client.h },
          ],
          label: { x: (drop + rise) / 2, y: under + 20, anchor: 'middle' as const },
        };
      })();

  const { client, limiter, api } = g;

  return (
    <svg
      className={styles.flow}
      viewBox={`0 0 ${g.width} ${g.height}`}
      role="img"
      aria-label={`Client, ${limited ? `${algorithmNames[scenario.algorithm]} limiter` : 'no limiter'}, API. ${levelText(scenario.algorithm, level, run.level.max)}.`}
    >
      <Wire from={g.inPath[0]!} to={g.inPath[1]!} />
      <Wire from={g.outPath[0]!} to={g.outPath[1]!} />
      {limited && (
        <>
          <polyline
            className={styles.wireBack}
            points={g.backPath.map((pt) => `${pt.x},${pt.y}`).join(' ')}
          />
          <text
            className={styles.backLabel}
            x={g.label.x}
            y={g.label.y}
            textAnchor={g.label.anchor}
          >
            429 Too Many Requests
          </text>
        </>
      )}

      {run.requests.map((r, i) => {
        const arrive = r.t;
        const leave = r.t + r.delayMs;
        if (time < arrive - hop) return null;
        if (time < arrive)
          return <Packet key={i} at={along(g.inPath, (time - arrive + hop) / hop)} />;
        if (!r.allowed) {
          if (time >= arrive + hop) return null;
          return <Cross key={i} at={along(g.backPath, (time - arrive) / hop)} />;
        }
        if (time < leave || time >= leave + hop) return null;
        return <Packet key={i} at={along(g.outPath, (time - leave) / hop)} />;
      })}

      <ClientBox box={client} scenario={scenario} pad={14} />

      <g className={styles.node} data-role="limiter" data-off={!limited || undefined}>
        <rect x={limiter.x} y={limiter.y} width={limiter.w} height={limiter.h} />
        <text className={styles.nodeName} x={limiter.x + 14} y={limiter.y + 25}>
          {limited ? 'limiter' : 'no limiter'}
        </text>
        <text className={styles.nodeSub} x={limiter.x + 14} y={limiter.y + 45}>
          {limited ? algorithmNames[scenario.algorithm].toLowerCase() : 'every request passes'}
        </text>
        {limited && (
          <Meter
            x={limiter.x + 14}
            y={limiter.y + 57}
            width={limiter.w - 28}
            level={level}
            max={run.level.max}
          />
        )}
        <text className={styles.nodeData} x={limiter.x + 14} y={limiter.y + 87}>
          {levelText(scenario.algorithm, level, run.level.max)}
        </text>
      </g>

      <g className={styles.node}>
        <rect x={api.x} y={api.y} width={api.w} height={api.h} />
        <text className={styles.nodeName} x={api.x + 14} y={api.y + 25}>
          API
        </text>
        <text className={styles.nodeData} x={api.x + 14} y={api.y + 46}>
          {served} served
        </text>
      </g>
    </svg>
  );
}

/**
 * Several servers behind a round-robin load balancer. With local counters each server
 * limits on its own; with a shared store they all count in one place.
 */
function ClusterFlow({ scenario, run, time, hop, narrow }: Props & { narrow: boolean }) {
  const n = scenario.instances;
  const shared = scenario.store === 'shared';
  const sharedLevel = levelAt(run, time, 0);

  let width: number;
  let height: number;
  let client: Box;
  let balancer: Box;
  let servers: Box[];
  let store: Box;
  let toBalancer: Pt[];
  let toServer: (s: Box) => Pt[];
  let fromServer: (s: Box) => Pt[];
  let storeLink: (s: Box) => [Pt, Pt];

  if (narrow) {
    width = 380;
    const gap = 8;
    const sw = (width - gap * (n - 1)) / n;
    client = { x: 100, y: 8, w: 180, h: 76 };
    balancer = { x: 100, y: 132, w: 180, h: 56 };
    servers = Array.from({ length: n }, (_, i) => ({ x: i * (sw + gap), y: 252, w: sw, h: 86 }));
    store = { x: 100, y: 390, w: 180, h: 84 };
    height = shared ? 482 : 346;
    const cx = 190;
    toBalancer = [
      { x: cx, y: client.y + client.h },
      { x: cx, y: balancer.y },
    ];
    toServer = (s) => [
      { x: cx, y: balancer.y + balancer.h },
      { x: s.x + s.w / 2, y: s.y },
    ];
    fromServer = (s) => [
      { x: s.x + s.w / 2 + 14, y: s.y },
      { x: cx + 20, y: balancer.y + balancer.h },
      { x: cx + 20, y: balancer.y },
      { x: cx + 20, y: client.y + client.h },
    ];
    storeLink = (s) => [
      { x: s.x + s.w / 2, y: s.y + s.h },
      { x: store.x + store.w / 2, y: store.y },
    ];
  } else {
    width = 640;
    const rowH = 58;
    const gap = 12;
    const stack = n * rowH + (n - 1) * gap;
    height = Math.max(156, stack + 28);
    const top = (height - stack) / 2;
    client = { x: 1, y: height / 2 - 38, w: 128, h: 76 };
    balancer = { x: 176, y: height / 2 - 32, w: 116, h: 64 };
    servers = Array.from({ length: n }, (_, i) => ({
      x: 338,
      y: top + i * (rowH + gap),
      w: shared ? 148 : 301,
      h: rowH,
    }));
    store = { x: 520, y: height / 2 - 50, w: 119, h: 100 };
    const y = height / 2;
    toBalancer = [
      { x: client.x + client.w, y },
      { x: balancer.x, y },
    ];
    toServer = (s) => [
      { x: balancer.x + balancer.w, y },
      { x: s.x, y: s.y + s.h / 2 },
    ];
    fromServer = (s) => [
      { x: s.x, y: s.y + s.h / 2 + 12 },
      { x: balancer.x + balancer.w, y: y + 16 },
      { x: balancer.x, y: y + 16 },
      { x: client.x + client.w, y: y + 16 },
    ];
    storeLink = (s) => [
      { x: s.x + s.w, y: s.y + s.h / 2 },
      { x: store.x, y: store.y + store.h / 2 },
    ];
  }

  const [b0, b1] = toBalancer;

  return (
    <svg
      className={styles.flow}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Client, load balancer, ${n} servers, ${shared ? 'counting in one shared store' : 'each counting on its own'}.`}
    >
      <Wire from={b0!} to={b1!} />
      {narrow ? (
        <Wire
          from={{ x: 210, y: balancer.y }}
          to={{ x: 210, y: client.y + client.h }}
          kind="back"
        />
      ) : (
        <Wire
          from={{ x: balancer.x, y: height / 2 + 16 }}
          to={{ x: client.x + client.w, y: height / 2 + 16 }}
          kind="back"
        />
      )}
      {servers.map((s, i) => {
        const [a, b] = toServer(s);
        return <Wire key={i} from={a!} to={b!} />;
      })}
      {shared &&
        servers.map((s, i) => {
          const [a, b] = storeLink(s);
          return <Wire key={i} from={a} to={b} kind="store" />;
        })}

      {run.requests.map((r, i) => {
        const s = servers[r.instance];
        if (!s) return null;
        const arrive = r.t;
        const half = hop / 2;
        if (time < arrive - hop) return null;
        if (time < arrive - half)
          return <Packet key={i} at={along(toBalancer, (time - arrive + hop) / half)} />;
        if (time < arrive)
          return <Packet key={i} at={along(toServer(s), (time - arrive + half) / half)} />;
        if (r.allowed || time >= arrive + hop) return null;
        return <Cross key={i} at={along(fromServer(s), (time - arrive) / hop)} />;
      })}

      <ClientBox box={client} scenario={scenario} pad={narrow ? 14 : 12} />
      <g className={styles.node}>
        <rect x={balancer.x} y={balancer.y} width={balancer.w} height={balancer.h} />
        <text className={styles.nodeName} x={balancer.x + 14} y={balancer.y + 24}>
          balancer
        </text>
        <text className={styles.nodeSub} x={balancer.x + 14} y={balancer.y + 44}>
          round robin
        </text>
      </g>

      {servers.map((s, i) => {
        const served = run.requests.filter(
          (r) => r.instance === i && r.allowed && r.t + r.delayMs <= time,
        ).length;
        const level = levelAt(run, time, i);
        const pad = narrow ? 8 : 14;
        return (
          <g key={i} className={styles.node} data-role={shared ? undefined : 'limiter'}>
            <rect x={s.x} y={s.y} width={s.w} height={s.h} />
            <text className={styles.nodeName} x={s.x + pad} y={s.y + 22}>
              server {i + 1}
            </text>
            <text className={styles.nodeData} x={s.x + pad} y={s.y + 40}>
              {served} served
            </text>
            {!shared &&
              (narrow ? (
                <>
                  <Meter
                    x={s.x + pad}
                    y={s.y + 52}
                    width={s.w - 2 * pad}
                    level={level}
                    max={run.level.max}
                  />
                  <text className={styles.nodeData} x={s.x + pad} y={s.y + 78}>
                    {levelText(scenario.algorithm, level, run.level.max, true)}
                  </text>
                </>
              ) : (
                <>
                  <Meter
                    x={s.x + 150}
                    y={s.y + 16}
                    width={s.w - 164}
                    level={level}
                    max={run.level.max}
                  />
                  <text className={styles.nodeData} x={s.x + 150} y={s.y + 42}>
                    {levelText(scenario.algorithm, level, run.level.max)}
                  </text>
                </>
              ))}
          </g>
        );
      })}

      {shared && (
        <g className={styles.node} data-role="limiter">
          <rect x={store.x} y={store.y} width={store.w} height={store.h} />
          <text className={styles.nodeName} x={store.x + 12} y={store.y + 24}>
            shared store
          </text>
          <Meter
            x={store.x + 12}
            y={store.y + 40}
            width={store.w - 24}
            level={sharedLevel}
            max={run.level.max}
          />
          <text className={styles.nodeData} x={store.x + 12} y={store.y + 70}>
            {levelText(scenario.algorithm, sharedLevel, run.level.max, true)}
          </text>
        </g>
      )}
    </svg>
  );
}
