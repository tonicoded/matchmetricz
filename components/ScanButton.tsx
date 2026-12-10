'use client';

import { useState, type ReactNode } from 'react';
import { ScanOverlay, type ScanTarget } from './ScanOverlay';

/** Wraps anything that should open the scanner instead of navigating.
 *
 *  Deliberately not applied to ordinary fixture rows. A three-second animation
 *  in front of every link is a toll booth; it belongs on the button that says
 *  "scan", where the reader asked for it. */
export function ScanButton({
  target,
  className,
  children,
  label,
}: {
  target: ScanTarget;
  className?: string;
  children: ReactNode;
  label?: string;
}) {
  const [running, setRunning] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setRunning(true)}
        aria-label={label}
        className={className}
      >
        {children}
      </button>
      {running && <ScanOverlay target={target} onClose={() => setRunning(false)} />}
    </>
  );
}
