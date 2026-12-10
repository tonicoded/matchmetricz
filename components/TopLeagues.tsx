import Link from 'next/link';
import type { LeagueConfig } from '@/lib/config/leagues';
import { IconArrow, IconTable } from './icons';

export interface LeagueReading {
  config: LeagueConfig;
  badge?: string;
  /** The strongest call we hold in this competition right now. */
  value: number;
  pick: string;
  href: string;
}

/** Top Leagues.
 *
 *  The layout this follows showed a percentage under each league badge with
 *  nothing to say what it measured. Here it is the strongest call the model
 *  holds in that competition over the next week, and the club it belongs to
 *  is named under it, so the figure means something you can click into.
 *
 *  A row each, not a strip of five across: beside a news column this card is
 *  narrow and tall, and five columns left two thirds of it empty. */
export function TopLeagues({ rows }: { rows: LeagueReading[] }) {

  return (
    <section className="panel flex flex-col p-4 sm:p-5">
      <header className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <IconTable className="h-[17px] w-[17px] text-neon" />
          <span className="text-[13.5px] font-semibold text-chalk">Top Leagues</span>
        </span>
        <Link
          href="/leagues"
          className="focus-ring group inline-flex shrink-0 items-center gap-1 rounded-md text-[12px] font-medium text-muted transition-colors hover:text-chalk"
        >
          View All
          <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </header>

      {rows.length === 0 ? (
        <p className="mt-4 text-[12.5px] text-muted">No fixtures on the board this week.</p>
      ) : (
        <ul className="mt-3 flex flex-1 flex-col justify-between gap-1">
          {rows.map((row, index) => (
            <li key={row.config.id}>
              <Link
                href={row.href}
                className="focus-ring group flex items-center gap-3 rounded-[var(--r-md)] px-2 py-2 transition-colors hover:bg-white/[0.035]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center">
                  {row.badge ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={row.badge}
                      alt=""
                      width={30}
                      height={30}
                      loading="lazy"
                      className="h-[30px] w-[30px] object-contain"
                    />
                  ) : (
                    <span
                      aria-hidden
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold"
                      style={{ background: `${row.config.accent}22`, color: row.config.accent }}
                    >
                      {row.config.shortName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] font-medium text-silver transition-colors group-hover:text-chalk">
                      {row.config.shortName}
                    </span>
                    <span className="stat shrink-0 text-[13.5px] text-chalk">
                      {Math.round(row.value * 100)}%
                    </span>
                  </span>
                  <span className="mt-1.5 block h-[3px] overflow-hidden rounded-full bg-white/[0.07]">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${row.value * 100}%`,
                        background:
                          index === 0 ? 'rgba(28,223,51,0.75)' : 'rgba(255,255,255,0.28)',
                      }}
                    />
                  </span>
                  <span className="mt-1 block truncate text-[10.5px] text-faint">{row.pick}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 border-t border-line pt-3 text-[10.5px] leading-relaxed text-faint">
        Strongest call in each competition over the next seven days.
      </p>
    </section>
  );
}
