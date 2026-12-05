import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { SceneData } from '../content/schema';
import { useReducedMotion } from '../engine/motion';
import styles from './Scene.module.css';

/** Seconds a request takes per hop. */
const HOP_SECONDS = 0.8;
/** Pause at the end of each cycle. */
const REST_SECONDS = 0.8;

const statusLabels = {
  ok: 'reaches its target',
  blocked: 'is stopped',
  failed: 'fails',
  danger: 'gets through, but should not',
} as const;

type Point = { x: number; y: number };

/**
 * A scene: nodes on a grid, links between them, and requests travelling along
 * paths, on a loop. Positions are percentages of the scene, so it scales with
 * its container. Every request is also listed as text below the scene.
 */
export function SceneDiagram({ data }: { data: SceneData }) {
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(!reduced);
  const dots = useRef<(HTMLSpanElement | null)[]>([]);

  const centers = new Map<string, Point>(
    data.nodes.map((n) => [
      n.id,
      { x: ((n.col + 0.5) / data.columns) * 100, y: ((n.row + 0.5) / data.rows) * 100 },
    ]),
  );
  const labels = new Map(data.nodes.map((n) => [n.id, n.label]));
  const cycle =
    Math.max(...data.flows.map((f) => f.start + (f.path.length - 1) * HOP_SECONDS)) + REST_SECONDS;

  useEffect(() => {
    if (!playing) {
      dots.current.forEach((dot) => dot?.style.setProperty('opacity', '0'));
      return;
    }
    let frame = 0;
    const began = performance.now();

    function tick(now: number) {
      const time = ((now - began) / 1000) % cycle;
      data.flows.forEach((flow, i) => {
        const dot = dots.current[i];
        if (!dot) return;
        const hops = flow.path.length - 1;
        const local = time - flow.start;
        if (local < 0 || local > hops * HOP_SECONDS + REST_SECONDS / 2) {
          dot.style.opacity = '0';
          return;
        }
        const progress = Math.min(hops, local / HOP_SECONDS);
        const hop = Math.min(hops - 1, Math.floor(progress));
        const from = centers.get(flow.path[hop] ?? '');
        const to = centers.get(flow.path[hop + 1] ?? '');
        if (!from || !to) return;
        const f = progress - hop;
        dot.style.left = `${from.x + (to.x - from.x) * f}%`;
        dot.style.top = `${from.y + (to.y - from.y) * f}%`;
        dot.style.opacity = '1';
        dot.dataset.arrived = progress >= hops ? 'true' : 'false';
      });
      frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // centers is derived from data; data identity is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, data, cycle]);

  return (
    <figure className={styles.scene}>
      <div className={styles.controls}>
        <button type="button" className={styles.control} onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Pause' : 'Play'}
        </button>
      </div>

      <div
        className={styles.stage}
        style={{ height: `${data.rows * 104}px` } as CSSProperties}
        aria-hidden="true"
      >
        <svg className={styles.links} width="100%" height="100%">
          {data.links.map((link, i) => {
            const a = centers.get(link.from);
            const b = centers.get(link.to);
            if (!a || !b) return null;
            return <line key={i} x1={`${a.x}%`} y1={`${a.y}%`} x2={`${b.x}%`} y2={`${b.y}%`} />;
          })}
        </svg>

        {data.nodes.map((node) => {
          const c = centers.get(node.id);
          return (
            <div
              key={node.id}
              className={styles.node}
              data-kind={node.kind}
              style={{ left: `${c?.x ?? 0}%`, top: `${c?.y ?? 0}%` }}
            >
              <span className={styles.nodeLabel}>{node.label}</span>
              {node.sub && <span className={styles.nodeSub}>{node.sub}</span>}
            </div>
          );
        })}

        {data.flows.map((flow, i) => (
          <span
            key={i}
            ref={(el) => {
              dots.current[i] = el;
            }}
            className={styles.dot}
            data-status={flow.status}
          />
        ))}
      </div>

      <figcaption>
        <ol className={styles.flows}>
          {data.flows.map((flow, i) => (
            <li key={i} data-status={flow.status}>
              <span className={styles.flowKey} aria-hidden="true" />
              <span>
                <strong>{flow.label}</strong>: {flow.path.map((id) => labels.get(id)).join(' → ')}{' '}
                <span className={styles.flowStatus}>({statusLabels[flow.status]})</span>
              </span>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
