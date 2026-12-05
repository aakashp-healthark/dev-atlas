import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from './motion';

export interface Playback {
  /** Simulated time in milliseconds, from 0 to the run's duration. */
  time: number;
  playing: boolean;
  done: boolean;
  /** Pause, resume, or replay from the start when the run has finished. */
  toggle: () => void;
  replay: () => void;
  /** Jump to a time and pause there. */
  seek: (time: number) => void;
}

/**
 * Plays a simulated run in real time: `durationMs` of simulated time over about
 * `playMs` of real time. Starts playing on mount and whenever `runKey` changes.
 * With reduced motion it shows the end state and does not play on its own.
 */
export function usePlayback(durationMs: number, playMs: number, runKey: string): Playback {
  const reduced = useReducedMotion();
  const [time, setTime] = useState(reduced ? durationMs : 0);
  const [playing, setPlaying] = useState(!reduced);
  const [lastKey, setLastKey] = useState(runKey);
  const speed = durationMs / playMs;

  // A new run starts from the beginning. Adjusting state during render, as React recommends.
  if (lastKey !== runKey) {
    setLastKey(runKey);
    setTime(reduced ? durationMs : 0);
    setPlaying(!reduced);
  }

  // The current time, readable inside the animation frame without re-subscribing.
  const timeRef = useRef(time);
  useLayoutEffect(() => {
    timeRef.current = time;
  }, [time]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let id = 0;
    const tick = (now: number) => {
      const elapsed = Math.min(100, now - last);
      last = now;
      const next = Math.min(durationMs, timeRef.current + elapsed * speed);
      timeRef.current = next;
      setTime(next);
      if (next >= durationMs) {
        setPlaying(false);
        return;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, durationMs, speed]);

  const done = time >= durationMs;

  const replay = useCallback(() => {
    setTime(0);
    setPlaying(true);
  }, []);

  const toggle = useCallback(() => {
    if (time >= durationMs) {
      setTime(0);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  }, [time, durationMs]);

  const seek = useCallback(
    (to: number) => {
      setPlaying(false);
      setTime(Math.max(0, Math.min(durationMs, to)));
    },
    [durationMs],
  );

  return { time, playing, done, toggle, replay, seek };
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A', 'SUMMARY'].includes(target.tagName)
  );
}

/** R replays and Space pauses or resumes, unless the reader is in a control. */
export function usePlaybackKeys(playback: Pick<Playback, 'toggle' | 'replay'>): void {
  const { toggle, replay } = playback;
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTyping(event.target)) return;
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        replay();
      } else if (event.key === ' ') {
        event.preventDefault();
        toggle();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, replay]);
}
