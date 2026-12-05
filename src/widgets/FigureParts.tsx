import { useId, type ReactNode } from 'react';
import type { Playback } from '../engine/playback';
import { Inline } from '../engine/markdown';
import { Icon } from '../ui/Icon';
import styles from './Figure.module.css';

const seconds = (ms: number) => (ms / 1000).toFixed(1);

/**
 * The frame every live figure shares: the stage between two rules, a playback bar,
 * the numbered caption, then the figure's own readouts and settings.
 */
export function FigureFrame({
  caption,
  playback,
  durationMs,
  stage,
  children,
}: {
  caption: { number: string; text: string };
  playback: Playback;
  durationMs: number;
  stage: ReactNode;
  children: ReactNode;
}) {
  const captionId = useId();
  const { time, playing, done, toggle, replay, seek } = playback;

  return (
    <section className={styles.figure} aria-labelledby={captionId}>
      <figure className={styles.stage}>
        <div className={styles.stageBody}>{stage}</div>
        <div className={styles.playbar}>
          <button
            type="button"
            className={styles.playButton}
            onClick={toggle}
            aria-label={playing ? 'Pause' : done ? 'Replay' : 'Play'}
          >
            <Icon name={playing ? 'pause' : done ? 'replay' : 'play'} size={14} />
            <span aria-hidden="true">{playing ? 'Pause' : done ? 'Replay' : 'Play'}</span>
          </button>
          <input
            className={styles.scrub}
            type="range"
            min={0}
            max={durationMs}
            step={100}
            value={Math.round(time)}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Simulated time"
            aria-valuetext={`${seconds(time)} of ${seconds(durationMs)} seconds`}
          />
          <span className={styles.clock} aria-hidden="true">
            {seconds(time)} / {seconds(durationMs)} s
          </span>
          {!done && !playing && time > 0 && (
            <button type="button" className={styles.playButton} onClick={replay}>
              <Icon name="replay" size={14} />
              <span>Replay</span>
            </button>
          )}
        </div>
        <figcaption id={captionId} className={styles.caption}>
          <span className={styles.captionNumber}>Figure {caption.number}:</span>{' '}
          <Inline text={caption.text} />
        </figcaption>
      </figure>
      {children}
    </section>
  );
}

export interface Readout {
  label: string;
  value: string;
  note?: string;
  /** Drawn in the error colour when not zero. */
  bad?: boolean;
  /** A short warning after the value, such as "over the limit". */
  flag?: string;
}

/** The numbers the reader watches, set as a one-row table. */
export function Readouts({ items, label = 'Counts so far' }: { items: Readout[]; label?: string }) {
  return (
    <dl className={styles.readouts} aria-label={label}>
      {items.map((item) => (
        <div
          key={item.label}
          className={styles.readout}
          data-bad={(item.bad && item.value !== '0') || undefined}
          data-flag={item.flag ? true : undefined}
        >
          <dt>{item.label}</dt>
          <dd>
            <span className={styles.readoutValue}>{item.value}</span>
            {item.note && <span className={styles.readoutNote}>{item.note}</span>}
            {item.flag && <span className={styles.readoutFlag}>{item.flag}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function SelectControl<T extends string | number>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  hint?: string;
}) {
  return (
    <label className={styles.control}>
      <span className={styles.controlLabel}>{label}</span>
      <select
        className={styles.select}
        value={String(value)}
        onChange={(e) => {
          const chosen = options.find((o) => String(o.value) === e.target.value);
          if (chosen) onChange(chosen.value);
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && <span className={styles.controlHint}>{hint}</span>}
    </label>
  );
}

export function CheckControl({
  label,
  checked,
  onChange,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={styles.check}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function TextControl({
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
    <label className={styles.control}>
      <span className={styles.controlLabel}>{label}</span>
      <input
        className={styles.input}
        type="text"
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
