'use client';

import { useEffect, useState } from 'react';

/** ESPN publishes a dark-mode cut of most club badges at the same path with
 *  `500-dark` in place of `500`, and it is the one this app wants: plenty of
 *  badges are solid black, and on a dark page those become a hole where a
 *  logo should be. Juventus is pure #000000 in the default cut and pure white
 *  in the dark one.
 *
 *  Measured over the 127 clubs in the seven competitions we model: 94 have a
 *  dark cut byte-identical to the default (nothing to gain, nothing to lose),
 *  30 have a genuinely different one, and 3 have none at all and answer 404
 *  (Coventry, Le Mans, Fenerbahce). Those three are why this falls back
 *  rather than rewriting the URL on the server: one `onError` and the badge
 *  that does exist is shown. */
export function darkVariant(src: string): string | null {
  if (!/(^|\.)espncdn\.com\//.test(src)) return null;
  if (src.includes('/500-dark/')) return null;
  return src.includes('/500/') ? src.replace('/500/', '/500-dark/') : null;
}

export function CrestImage({
  src,
  size,
  className,
}: {
  src: string;
  size: number;
  className?: string;
}) {
  const [current, setCurrent] = useState(() => darkVariant(src) ?? src);

  // A different fixture can reuse this slot; without this the previous club's
  // badge stays until the new one loads.
  useEffect(() => setCurrent(darkVariant(src) ?? src), [src]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={current}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setCurrent(src)}
      className={`shrink-0 object-contain ${className ?? ''}`}
      style={{ width: size, height: size }}
    />
  );
}
