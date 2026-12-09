/** Small presentational pieces shared across pages. Everything here is a
 *  server component unless it needs state — keeping data out of the client. */

import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconArrow } from './icons';

export function Card({
  children, className = '', as: Tag = 'section',
}: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' }) {
  return <Tag className={`card ${className}`}>{children}</Tag>;
}

export function CardHeader({
  title, icon, action, actionHref,
}: { title: string; icon?: ReactNode; action?: string; actionHref?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
      <h2 className="card-title">
        {icon && <span className="text-neon">{icon}</span>}
        {title}
      </h2>
      {action && actionHref && (
        <Link
          href={actionHref}
          className="focus-ring group inline-flex items-center gap-1.5 rounded-md text-[12px] font-medium text-muted transition-colors hover:text-neon"
        >
          {action}
          <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export function PageHeader({
  title, subtitle, children,
}: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-[30px] font-extrabold italic leading-none tracking-tight text-chalk sm:text-[36px]">
          {title}
        </h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-12 text-center">
      <p className="text-[13.5px] font-medium text-silver">{title}</p>
      {detail && <p className="max-w-sm text-[12.5px] leading-relaxed text-muted">{detail}</p>}
    </div>
  );
}

export function ErrorNote({ what }: { what: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
      <p className="text-[13.5px] font-medium text-silver">{what} is unavailable right now</p>
      <p className="max-w-sm text-[12.5px] leading-relaxed text-muted">
        The source did not answer. Everything else on this page still works, and this panel refreshes on its own.
      </p>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function SkeletonRows({ rows = 4, height = 'h-14' }: { rows?: number; height?: string }) {
  return (
    <div className="flex flex-col gap-2 p-4 sm:p-5">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={height} />
      ))}
    </div>
  );
}

export function LiveDot({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-pulse-live rounded-full bg-neon" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-neon" />
      </span>
      {label && <span className="text-[11px] font-semibold uppercase tracking-wide text-neon">{label}</span>}
    </span>
  );
}

/** W/D/L chips, most recent first. */
export function FormChips({ results, max = 5 }: { results: ('W' | 'D' | 'L')[]; max?: number }) {
  if (!results.length) return <span className="text-[11.5px] text-faint">No recent matches</span>;
  const tone = { W: 'bg-neon/15 text-neon', D: 'bg-white/[0.07] text-muted', L: 'bg-loss/15 text-loss' };
  return (
    <span className="flex gap-1" aria-label={`Form: ${results.slice(0, max).join(', ')}`}>
      {results.slice(0, max).map((result, index) => (
        <span
          key={index}
          className={`flex h-[21px] w-[21px] items-center justify-center rounded-[6px] text-[10.5px] font-bold ${tone[result]}`}
        >
          {result}
        </span>
      ))}
    </span>
  );
}

export function pct(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function Crest({ src, alt, size = 28 }: { src?: string; alt: string; size?: number }) {
  if (!src) {
    return (
      <span
        aria-hidden
        className="flex shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-[10px] font-bold text-faint"
        style={{ width: size, height: size }}
      >
        {alt.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  // Club crests come straight from the provider's CDN; we never bundle them.
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}
