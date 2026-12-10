'use client';

import { useEffect, useRef, useState } from 'react';

/** A 0 → 1 ramp on requestAnimationFrame, eased out, holding at 0.99 until
 *  the clock is up.
 *
 *  Shared by the match scanner and the coach so both read at the same speed.
 *  Neither is tied to a real fetch, on purpose: the prediction is computed on
 *  the server and cached long before anyone presses anything, so a real
 *  progress bar would finish in 40ms warm and sit at nine seconds cold, which
 *  is the one thing a progress bar must never do. The hold at 0.99 keeps the
 *  jump to 100% landing with the result rather than before it. */
export function useRamp(running: boolean, totalMs: number): number {
  const [progress, setProgress] = useState(0);
  const frame = useRef<number>();

  useEffect(() => {
    if (!running) {
      setProgress(0);
      return;
    }
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / totalMs);
      const eased = 1 - Math.pow(1 - t, 2.1);
      setProgress(Math.min(0.99, eased));
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else setProgress(1);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, [running, totalMs]);

  return progress;
}

/** Which stage a fraction of the bar falls in, given each stage's share. */
export function stageAt(progress: number, shares: number[]): number {
  let seen = 0;
  for (let i = 0; i < shares.length; i += 1) {
    seen += shares[i];
    if (progress < seen) return i;
  }
  return shares.length - 1;
}
