import type { SequenceData } from '../content/schema';
import styles from './Widgets.module.css';

const statusLabels = {
  ok: undefined,
  blocked: 'Blocked',
  failed: 'Failed',
  danger: 'Should not happen',
} as const;

/**
 * Static sequence view: actors, then each message in order.
 * Milestone M3 replaces this with an animated diagram driven by the same data.
 */
export function SequenceList({ data }: { data: SequenceData }) {
  const labels = new Map(data.actors.map((a) => [a.id, a.label]));

  return (
    <div className={styles.sequence}>
      <ul className={styles.actors} aria-label="Participants">
        {data.actors.map((actor) => (
          <li key={actor.id} className={styles.actor} data-kind={actor.kind}>
            <span className={styles.actorLabel}>{actor.label}</span>
            {actor.sub && <span className={styles.actorSub}>{actor.sub}</span>}
          </li>
        ))}
      </ul>

      <ol className={styles.messages} aria-label="Messages, in order">
        {data.messages.map((message, i) => {
          const status = statusLabels[message.status];
          const self = message.from === message.to;
          return (
            <li
              key={i}
              className={styles.message}
              data-status={message.status}
              data-kind={message.kind}
              data-highlight={message.highlight || undefined}
            >
              <span className={styles.messageNum}>{i + 1}</span>
              <div className={styles.messageBody}>
                <div className={styles.messageRoute}>
                  <span>{labels.get(message.from)}</span>
                  <span aria-hidden="true" className={styles.arrow}>
                    {self ? '↻' : '→'}
                  </span>
                  <span className={styles.visuallyHidden}>{self ? 'itself' : 'to'}</span>
                  {!self && <span>{labels.get(message.to)}</span>}
                  {message.kind === 'preflight' && <span className={styles.tag}>preflight</span>}
                </div>
                <div className={styles.messageLabel}>{message.label}</div>
                {message.detail && <div className={styles.messageDetail}>{message.detail}</div>}
              </div>
              {status && <span className={styles.status}>{status}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
