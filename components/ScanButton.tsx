'use client';

import { useState, type ReactNode } from 'react';
import { ScanOverlay, type ScanTarget } from './ScanOverlay';

/** Anything that should open the scanner instead of navigating straight to
 *  the result.
 *
 *  Rendered as a div with a button role rather than a real `<button>`. The
 *  fixture cards it wraps contain divs and paragraphs, and a `<button>` may
 *  only hold phrasing content: browsers render it anyway, but the layout
 *  quirks that follow are not worth the argument. The role, the tab stop and
 *  the Enter/Space handler give a screen reader the same thing a button
 *  would. */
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
      <div
        role="button"
        tabIndex={0}
        onClick={() => setRunning(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setRunning(true);
          }
        }}
        aria-label={label}
        className={`cursor-pointer ${className ?? ''}`}
      >
        {children}
      </div>
      {running && <ScanOverlay target={target} onClose={() => setRunning(false)} />}
    </>
  );
}
