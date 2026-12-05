import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import type { SequenceData } from '../content/schema';
import { useReducedMotion } from '../engine/motion';
import styles from './Sequence.module.css';

/** Time each message gets before the next one appears. */
const MESSAGE_MS = 1000;
const FIRST_MS = 250;

const statusLabels = {
  ok: undefined,
  blocked: 'Blocked',
  failed: 'Failed',
  danger: 'Should not happen',
} as const;

type Direction = 'right' | 'left' | 'self';

/**
 * Text that may wrap only after a slash, dot, comma or colon, so a URL or header list
 * breaks between its parts and never inside a word.
 */
function Breakable({ text }: { text: string }) {
  const parts = text.split(/(?<=[/.,:])/);
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </>
  );
}

/** An origin or URL, with its scheme in a span that narrow diagrams hide. */
function Address({ text }: { text: string }) {
  const match = /^([a-z]+:\/\/)(.+)$/.exec(text);
  if (!match) return <Breakable text={text} />;
  return (
    <>
      <span className={styles.scheme}>{match[1]}</span>
      <Breakable text={match[2]!} />
    </>
  );
}

/**
 * Animated sequence diagram: one column per actor, one row per message.
 *
 * Messages appear one at a time, with a dot travelling along each arrow.
 * With reduced motion, every message is shown at once. The markup is an
 * ordered list, so screen readers get the full sequence as text.
 */
export function SequenceDiagram({
  data,
  autoplay = true,
  shown: controlled,
}: {
  data: SequenceData;
  /** Play from the first message on mount. Otherwise start with every message shown. */
  autoplay?: boolean;
  /** Messages to show, when a parent drives the playback. The diagram's own controls are then hidden. */
  shown?: number;
}) {
  const reduced = useReducedMotion();
  const total = data.messages.length;
  const animate = autoplay && !reduced && controlled === undefined;
  const [ownShown, setShown] = useState(animate ? 0 : total);
  const [playing, setPlaying] = useState(animate);
  const shown = controlled ?? ownShown;
  const running = controlled === undefined && playing && shown < total;
  const done = shown >= total;

  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? FIRST_MS : MESSAGE_MS);
    return () => window.clearTimeout(id);
  }, [running, shown]);

  const column = new Map(data.actors.map((a, i) => [a.id, i]));
  const label = new Map(data.actors.map((a) => [a.id, a.label]));

  function playOrPause() {
    if (done) {
      setShown(0);
      setPlaying(true);
    } else {
      setPlaying(!running);
    }
  }

  function step() {
    setPlaying(false);
    setShown((n) => Math.min(total, n + 1));
  }

  function showAll() {
    setPlaying(false);
    setShown(total);
  }

  return (
    <figure className={styles.diagram} aria-label="Sequence diagram">
      {controlled === undefined && (
        <div className={styles.controls}>
          <button type="button" className={styles.control} onClick={playOrPause}>
            {running ? 'Pause' : done ? 'Replay' : 'Play'}
          </button>
          <button type="button" className={styles.control} onClick={step} disabled={done}>
            Step
          </button>
          <button type="button" className={styles.control} onClick={showAll} disabled={done}>
            Show all
          </button>
          <span className={styles.counter} aria-live="polite">
            {shown} of {total} messages
          </span>
        </div>
      )}

      <div className={styles.scroll}>
        <div className={styles.grid} style={{ '--cols': data.actors.length } as CSSProperties}>
          <ul className={styles.actors} aria-label="Participants">
            {data.actors.map((actor, i) => (
              <li
                key={actor.id}
                className={styles.actor}
                data-kind={actor.kind}
                style={{ gridColumn: i + 1 }}
              >
                <span className={styles.actorLabel}>{actor.label}</span>
                {actor.sub && (
                  <span className={styles.actorSub}>
                    <Address text={actor.sub} />
                  </span>
                )}
              </li>
            ))}
          </ul>

          {data.actors.map((actor, i) => (
            <div
              key={actor.id}
              className={styles.lifeline}
              aria-hidden="true"
              style={{ gridColumn: i + 1, gridRow: `2 / span ${total}` }}
            />
          ))}

          <ol className={styles.messages} aria-label="Messages, in order">
            {data.messages.map((message, i) => {
              const from = column.get(message.from) ?? 0;
              const to = column.get(message.to) ?? 0;
              const lo = Math.min(from, to);
              const hi = Math.max(from, to);
              const dir: Direction = from === to ? 'self' : from < to ? 'right' : 'left';
              const state = i >= shown ? 'pending' : i === shown - 1 && !done ? 'current' : 'shown';
              const status = statusLabels[message.status];

              return (
                <li
                  key={i}
                  className={styles.message}
                  data-dir={dir}
                  data-kind={message.kind}
                  data-status={message.status}
                  data-highlight={message.highlight || undefined}
                  data-state={state}
                  style={
                    {
                      gridColumn: `${lo + 1} / ${hi + 2}`,
                      gridRow: i + 2,
                      '--span': hi - lo + 1,
                    } as CSSProperties
                  }
                >
                  <div className={styles.label}>
                    <span className={styles.num} aria-hidden="true">
                      {i + 1}
                    </span>
                    <span className={styles.visuallyHidden}>
                      {dir === 'self'
                        ? `${label.get(message.from)}: `
                        : `${label.get(message.from)} to ${label.get(message.to)}: `}
                    </span>
                    <span className={styles.labelText}>
                      <Breakable text={message.label} />
                    </span>
                    {status && <span className={styles.status}>{status}</span>}
                  </div>
                  {dir !== 'self' && (
                    <div className={styles.line} aria-hidden="true">
                      <span className={styles.dot} />
                    </div>
                  )}
                  {message.detail && (
                    <div className={styles.detail}>
                      <Breakable text={message.detail} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </figure>
  );
}
