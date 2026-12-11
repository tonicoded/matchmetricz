import type { Match } from '@/lib/types';
import { Crest } from '../ui';
import { Hint } from './parts';
import { alpha, type Tones } from './tone';

export interface TapeRow {
  label: string;
  hint?: string;
  home: number | null;
  away: number | null;
  /** How each value is printed. */
  format: (value: number) => string;
  /** Which way is better, or `elo` for a rating gap read as win expectancy. */
  better: 'high' | 'low' | 'elo';
}

/** The home side's share of the bar, 0..1, with "better" pointing its way. */
function share(row: TapeRow): number {
  const { home, away } = row;
  if (home === null || away === null) return 0.5;
  if (row.better === 'elo') return 1 / (1 + Math.pow(10, -(home - away) / 400));
  const h = Math.max(0, home);
  const a = Math.max(0, away);
  if (h + a === 0) return 0.5;
  return row.better === 'high' ? h / (h + a) : a / (h + a);
}

/** Head to head on paper: one tug-of-war bar per measure. The longer side
 *  is the better one, whichever way "better" runs for that measure. */
export function TaleOfTape({ match, rows, tones }: { match: Match; rows: TapeRow[]; tones: Tones }) {
  const shown = rows.filter((r) => r.home !== null && r.away !== null);
  const wins = shown.reduce(
    (acc, row) => {
      const s = share(row);
      if (s > 0.52) acc.home += 1;
      else if (s < 0.48) acc.away += 1;
      return acc;
    },
    { home: 0, away: 0 },
  );

  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <Crest src={match.home.crest} alt={match.home.shortName} size={28} />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-chalk">{match.home.shortName}</p>
            <p className="text-[11px] tabular" style={{ color: tones.home }}>
              Better on {wins.home}
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">vs</span>
        <div className="flex min-w-0 flex-row-reverse items-center gap-2.5 text-right">
          <Crest src={match.away.crest} alt={match.away.shortName} size={28} />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-chalk">{match.away.shortName}</p>
            <p className="text-[11px] tabular" style={{ color: tones.away }}>
              Better on {wins.away}
            </p>
          </div>
        </div>
      </div>

      <ul className="flex flex-col px-5 py-2 sm:px-6">
        {shown.map((row, index) => {
          const s = share(row);
          const homeBetter = s > 0.52;
          const awayBetter = s < 0.48;
          return (
            <li key={row.label} className="border-b border-white/[0.05] py-3.5 last:border-0">
              <div className="mb-2 grid grid-cols-[1fr_auto_1fr] items-baseline gap-3">
                <span className={`stat text-[17px] ${homeBetter ? 'text-chalk' : 'text-muted'}`}>{row.format(row.home!)}</span>
                <span className="flex items-center gap-1.5 text-center text-[12px] font-medium text-silver">
                  {row.label}
                  {row.hint && <Hint>{row.hint}</Hint>}
                </span>
                <span className={`stat text-right text-[17px] ${awayBetter ? 'text-chalk' : 'text-muted'}`}>{row.format(row.away!)}</span>
              </div>
              <div className="relative flex h-[8px] gap-[3px]">
                <span
                  className="h-full origin-right animate-bar-in rounded-l-full"
                  style={{
                    width: `${s * 100}%`,
                    background: homeBetter ? `linear-gradient(90deg, ${alpha(tones.home, 0.4)}, ${tones.home})` : alpha(tones.home, 0.28),
                    animationDelay: `${index * 50}ms`,
                  }}
                />
                <span
                  className="h-full origin-left animate-bar-in rounded-r-full"
                  style={{
                    width: `${(1 - s) * 100}%`,
                    background: awayBetter ? `linear-gradient(270deg, ${alpha(tones.away, 0.4)}, ${tones.away})` : alpha(tones.away, 0.28),
                    animationDelay: `${index * 50}ms`,
                  }}
                />
                <span aria-hidden className="absolute -inset-y-1 left-1/2 w-px bg-white/30" />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-line bg-black/20 px-5 py-3 text-[11.5px] leading-relaxed text-faint sm:px-6">
        The longer side of each bar is the better figure. Home and away rows compare {match.home.shortName} at
        home with {match.away.shortName} on the road, which is the match being played.
      </p>
    </div>
  );
}

/** The last six results, as a row of tiles, for both sides. */
export function FormGuide({
  match,
  tones,
  form,
}: {
  match: Match;
  tones: Tones;
  form: {
    home: { results: ('W' | 'D' | 'L')[]; ppg: number; gf: number; ga: number };
    away: { results: ('W' | 'D' | 'L')[]; ppg: number; gf: number; ga: number };
  };
}) {
  const sides = [
    { team: match.home, tone: tones.home, f: form.home },
    { team: match.away, tone: tones.away, f: form.away },
  ];
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-chalk">
          Form guide
          <Hint>Last six league results, newest on the left. W win, D draw, L loss.</Hint>
        </p>
        <span className="text-[11.5px] text-faint">Newest first →</span>
      </div>
      <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
        {sides.map(({ team, tone, f }) => (
          <div key={team.id}>
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tone }} />
                <Crest src={team.crest} alt={team.shortName} size={20} />
                <span className="truncate text-[13px] font-semibold text-chalk">{team.shortName}</span>
              </span>
              <span className="shrink-0 text-[11.5px] tabular text-muted">
                {f.ppg.toFixed(2)} pts/game · {f.gf}–{f.ga} goals
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {Array.from({ length: 6 }, (_, i) => {
                const r = f.results[i];
                const style =
                  r === 'W'
                    ? 'bg-chalk text-[#06100a]'
                    : r === 'D'
                      ? 'bg-white/[0.12] text-silver'
                      : r === 'L'
                        ? 'bg-loss/[0.14] text-loss ring-1 ring-inset ring-loss/30'
                        : 'bg-white/[0.03] text-faint';
                return (
                  <span
                    key={i}
                    className={`flex h-10 items-center justify-center rounded-[10px] text-[13px] font-bold ${style} ${i === 0 ? 'ring-2 ring-white/20' : ''}`}
                  >
                    {r ?? '·'}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
