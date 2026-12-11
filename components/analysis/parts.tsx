/** Small pieces shared by every panel on the analysis page. */

import type { ReactNode } from 'react';
import { IconInfo } from '../icons';
import type { Tones } from './tone';
import { alpha, drawFill, inkOn } from './tone';
import { callOf, type Probs } from '@/lib/explain';

const pc = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;

/** A numbered chapter of the page. */
export function Section({
  id,
  index,
  kicker,
  title,
  intro,
  aside,
  children,
}: {
  id: string;
  index: string;
  kicker: string;
  title: string;
  intro?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-[132px] lg:scroll-mt-[140px]">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-5">
        <div className="min-w-0">
          <p className="section-kicker">
            <b>{index}</b>
            <span aria-hidden className="h-px w-6 bg-white/20" />
            {kicker}
          </p>
          <h2 className="display mt-2.5 text-[28px] text-chalk sm:text-[36px]">{title}</h2>
          {intro && (
            <p className="mt-2.5 max-w-[68ch] text-[13.5px] leading-relaxed text-muted">{intro}</p>
          )}
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** "What does this mean?", on hover or tap. */
export function Hint({ children, label = 'What does this mean?' }: { children: ReactNode; label?: string }) {
  return (
    <span className="hint" tabIndex={0} aria-label={label}>
      <IconInfo className="h-[14px] w-[14px]" />
      <span role="tooltip" className="hint-bubble">
        {children}
      </span>
    </span>
  );
}

/** Home / draw / away as one strip, in the two clubs' own colours. The
 *  model's call is marked above its segment. */
export function ProbabilityStrip({
  probabilities,
  tones,
  names,
  size = 'lg',
  showPick = true,
}: {
  probabilities: Probs;
  tones: Tones;
  names: { home: string; away: string };
  size?: 'md' | 'lg';
  showPick?: boolean;
}) {
  const call = callOf(probabilities);
  const segments = [
    { key: 'home' as const, value: probabilities.home, color: tones.home, label: names.home },
    { key: 'draw' as const, value: probabilities.draw, color: 'rgba(255,255,255,0.22)', label: 'Draw' },
    { key: 'away' as const, value: probabilities.away, color: tones.away, label: names.away },
  ];
  const height = size === 'lg' ? 'h-[46px] sm:h-[54px]' : 'h-[34px]';

  return (
    <div>
      <div
        className={`flex ${height} w-full gap-[3px]`}
        role="img"
        aria-label={`${names.home} ${pc(probabilities.home)}, draw ${pc(probabilities.draw)}, ${names.away} ${pc(probabilities.away)}`}
      >
        {segments.map((segment, index) => {
          const picked = showPick && segment.key === call;
          const wide = segment.value >= 0.13;
          return (
            <div
              key={segment.key}
              className="relative min-w-[6px] origin-left animate-bar-in first:rounded-l-[14px] last:rounded-r-[14px]"
              style={{
                width: `${segment.value * 100}%`,
                animationDelay: `${index * 90}ms`,
                background:
                  segment.key === 'draw'
                    ? drawFill(0.2)
                    : `linear-gradient(180deg, ${segment.color}, ${alpha(segment.color, 0.78)})`,
                boxShadow: picked
                  ? `0 0 0 2px var(--neon), 0 0 26px -2px rgba(28,223,51,0.55)`
                  : 'inset 0 1px 0 rgba(255,255,255,0.25)',
                borderRadius: index === 0 ? '14px 4px 4px 14px' : index === 2 ? '4px 14px 14px 4px' : '4px',
              }}
            >
              {wide && (
                <span
                  className={`absolute inset-0 flex items-center px-3 font-bold tabular ${
                    size === 'lg' ? 'text-[17px] sm:text-[21px]' : 'text-[14px]'
                  } ${index === 2 ? 'justify-end' : index === 1 ? 'justify-center' : 'justify-start'}`}
                  style={{
                    color: segment.key === 'draw' ? '#f8f9f8' : inkOn(segment.color),
                    textShadow: segment.key === 'draw' || inkOn(segment.color) === '#ffffff' ? '0 1px 8px rgba(0,0,0,0.45)' : 'none',
                  }}
                >
                  {pc(segment.value)}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-[12px] sm:text-[12.5px]">
        {segments.map((segment, index) => (
          <span
            key={segment.key}
            className={`flex min-w-0 items-center gap-1.5 ${
              index === 1 ? 'justify-center' : index === 2 ? 'justify-end' : ''
            }`}
          >
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: segment.key === 'draw' ? drawFill(0.5) : segment.color }}
            />
            <span className={`truncate ${segment.key === call ? 'font-semibold text-chalk' : 'text-muted'}`}>
              {segment.label}
              {segment.value < 0.13 && <span className="tabular"> {pc(segment.value)}</span>}
            </span>
            {showPick && segment.key === call && (
              <span className="hidden shrink-0 rounded-full bg-neon px-1.5 py-[1px] text-[9.5px] font-bold uppercase tracking-wide text-[#04120a] sm:inline">
                Pick
              </span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Five bars, lit up to the tier's level. */
export function ConfidenceGauge({ level, size = 'md' }: { level: number; size?: 'sm' | 'md' }) {
  return (
    <span className="flex items-end gap-[3px]" aria-label={`Clarity ${level} of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          className={`${size === 'md' ? 'w-[7px]' : 'w-[5px]'} rounded-[2px]`}
          style={{
            height: (size === 'md' ? 8 : 6) + i * (size === 'md' ? 4 : 3),
            background: i < level ? 'var(--neon)' : 'rgba(255,255,255,0.12)',
            boxShadow: i < level ? '0 0 10px rgba(28,223,51,0.45)' : 'none',
          }}
        />
      ))}
    </span>
  );
}

/** A figure with its label underneath and an optional explanation. */
export function Kpi({
  label,
  value,
  note,
  hint,
  accent,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  hint?: ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-[16px] border border-white/[0.07] bg-white/[0.025] px-4 py-3.5">
      <p className="flex items-start justify-between gap-1.5 text-[10.5px] font-semibold uppercase leading-tight tracking-[0.06em] text-faint sm:text-[11px]">
        <span>{label}</span>
        {hint && <Hint>{hint}</Hint>}
      </p>
      <p className={`stat mt-2 text-[26px] sm:text-[28px] ${accent ? 'neon-text' : 'text-chalk'}`}>{value}</p>
      {note && <p className="mt-1.5 text-[11.5px] leading-snug text-muted">{note}</p>}
    </div>
  );
}
