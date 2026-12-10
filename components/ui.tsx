/** Shared presentational pieces. Server components unless state forces
 *  otherwise, so data never crosses into the client bundle. */

import Link from 'next/link';
import type { ReactNode } from 'react';
import { CrestImage } from './Crest';
import { IconArrow } from './icons';

export function Card({
  children,
  className = '',
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
}) {
  return <Tag className={`card ${className}`}>{children}</Tag>;
}

/** Section header: a quiet eyebrow label and an optional link out.
 *
 *  Deliberately no icon. A coloured glyph beside every heading was what made
 *  the first pass look like a template — the type carries the hierarchy. */
export function CardHeader({
  title,
  action,
  actionHref,
  meta,
}: {
  title: string;
  action?: string;
  actionHref?: string;
  meta?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 pb-1 pt-5">
      <div className="flex min-w-0 items-baseline gap-3">
        <h2 className="eyebrow truncate !text-silver">{title}</h2>
        {meta}
      </div>
      {action && actionHref && (
        <Link
          href={actionHref}
          className="focus-ring group -mr-1 inline-flex shrink-0 items-center gap-1 rounded-md px-1 text-[12px] font-medium text-muted transition-colors hover:text-chalk"
        >
          {action}
          <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="display text-[34px] text-chalk sm:text-[42px]">{title}</h1>
        {subtitle && (
          <p className="mt-2.5 max-w-2xl text-[13.5px] leading-relaxed text-muted">{subtitle}</p>
        )}
      </div>
      {children}
    </header>
  );
}

export function Empty({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <p className="text-[13.5px] font-medium text-silver">{title}</p>
      {detail && <p className="max-w-sm text-[12.5px] leading-relaxed text-muted">{detail}</p>}
    </div>
  );
}

export function ErrorNote({ what }: { what: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <p className="text-[13.5px] font-medium text-silver">{what} is unavailable right now</p>
      <p className="max-w-sm text-[12.5px] leading-relaxed text-muted">
        The source did not answer. Everything else on this page still works, and this panel
        refreshes on its own.
      </p>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function SkeletonRows({ rows = 4, height = 'h-14' }: { rows?: number; height?: string }) {
  return (
    <div className="flex flex-col gap-2 p-5">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={height} />
      ))}
    </div>
  );
}

/** Live indicator. The ring pulses, the dot does not — a pulsing dot on a dark
 *  ground reads as a rendering fault.
 *
 *  Red, not neon. Green here sat a few pixels from a green win probability and
 *  both were saying something different; red is what "live" means everywhere
 *  else on earth, and it leaves the green to mean one thing. */
export function LiveDot({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="relative flex h-2 w-2 items-center justify-center">
        <span className="absolute h-2 w-2 animate-ping rounded-full bg-live/60" />
        <span className="relative h-[5px] w-[5px] rounded-full bg-live" />
      </span>
      {label && (
        <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-live-soft">
          {label}
        </span>
      )}
    </span>
  );
}

/** W/D/L chips, most recent first. */
export function FormChips({ results, max = 5 }: { results: ('W' | 'D' | 'L')[]; max?: number }) {
  if (!results.length) return <span className="text-[11.5px] text-faint">No recent matches</span>;
  // Form is history, not a forecast, so it does not get the verdict colour.
  // A win is bright, a draw is half-lit, a loss is barely there — the shape of
  // a run is readable without asking the reader to decode three hues.
  const tone = {
    W: 'bg-chalk text-[#080a09]',
    D: 'bg-white/[0.10] text-silver',
    L: 'bg-white/[0.04] text-faint',
  };
  return (
    <span className="flex gap-[3px]" aria-label={`Form: ${results.slice(0, max).join(', ')}`}>
      {results.slice(0, max).map((result, index) => (
        <span
          key={index}
          className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] text-[10px] font-bold ${tone[result]}`}
        >
          {result}
        </span>
      ))}
    </span>
  );
}

/** The probabilities to put in front of a reader.
 *
 *  Once a match is under way the pre-match number is history: it ignores the
 *  score. The prediction keeps both, so every surface shows the live one when
 *  there is one, and the status badge beside it says why it moved. */
export function shownProbabilities(prediction: {
  probabilities: { home: number; draw: number; away: number };
  live?: { probabilities: { home: number; draw: number; away: number } };
}) {
  return prediction.live?.probabilities ?? prediction.probabilities;
}

export function pct(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

/** Club crest. Always from the provider's CDN — nothing is bundled, and there
 *  are no player photographs anywhere in the app.
 *
 *  The image itself is a client component so it can fall back when a club has
 *  no dark-mode badge; see components/Crest.tsx for why that matters. */
export function Crest({ src, alt, size = 28 }: { src?: string; alt: string; size?: number }) {
  if (!src) {
    return (
      <span
        aria-hidden
        className="flex shrink-0 items-center justify-center rounded-full bg-white/[0.08] font-semibold text-silver ring-1 ring-inset ring-white/[0.07]"
        style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
      >
        {alt.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return <CrestImage src={src} size={size} />;
}

/** A labelled figure. The number leads, upright and tabular. */
export function Stat({
  label,
  value,
  note,
  size = 'md',
  accent = false,
}: {
  label: string;
  value: string;
  note?: string;
  size?: 'sm' | 'md' | 'lg';
  accent?: boolean;
}) {
  const scale = { sm: 'text-[20px]', md: 'text-[28px]', lg: 'text-[38px]' }[size];
  return (
    <div className="min-w-0">
      <p className={`stat ${scale} ${accent ? 'text-neon' : 'text-chalk'}`}>{value}</p>
      <p className="mt-1.5 text-[12px] font-medium leading-tight text-silver">{label}</p>
      {note && <p className="mt-0.5 text-[11px] leading-tight text-faint">{note}</p>}
    </div>
  );
}
