/** Expected goals for both sides: what their chances say, against what their
 *  results say. Server component; reads only this season's xG. */

import type { Match } from '@/lib/types';
import type { Underlying } from '@/lib/model/xg';
import { luckLabel } from '@/lib/model/xg';
import { displayName } from '@/lib/providers/names';
import { Crest } from '../ui';
import { Hint } from './parts';
import { alpha, type Tones } from './tone';

const f1 = (v: number) => v.toFixed(1);
const f2 = (v: number) => v.toFixed(2);

export function XgDuel({
  match,
  tones,
  home,
  away,
}: {
  match: Match;
  tones: Tones;
  home: Underlying;
  away: Underlying;
}) {
  const sides = [
    { team: match.home, tone: tones.home, u: home },
    { team: match.away, tone: tones.away, u: away },
  ];
  const peak = Math.max(
    1.5,
    ...sides.flatMap((s) => s.u.recent.flatMap((m) => [m.xgFor, m.xgAgainst, m.goalsFor, m.goalsAgainst])),
  );

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {sides.map(({ team, tone, u }) => {
        const row = u.season;
        if (!row || row.played === 0) {
          return (
            <div key={team.id} className="card px-5 py-6 text-[13px] text-muted">
              No expected-goals data for {team.shortName} this season yet.
            </div>
          );
        }
        const luck = luckLabel(row);
        const delta = row.points - row.expectedPoints;
        const xgd = (row.xgFor - row.xgAgainst) / row.played;
        return (
          <div key={team.id} className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tone }} />
                <Crest src={team.crest} alt={team.shortName} size={24} />
                <span className="truncate text-[14px] font-semibold text-chalk">{team.shortName}</span>
              </span>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  luck.tone === 'up'
                    ? 'bg-amber-400/[0.12] text-amber-300'
                    : luck.tone === 'down'
                      ? 'bg-sky-400/[0.12] text-sky-300'
                      : 'bg-white/[0.06] text-silver'
                }`}
              >
                {luck.label}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-px bg-white/[0.05]">
              {[
                { label: 'xG for / game', value: f2(row.xgFor / row.played), sub: `${f2(row.goalsFor / row.played)} scored` },
                { label: 'xG against / game', value: f2(row.xgAgainst / row.played), sub: `${f2(row.goalsAgainst / row.played)} conceded` },
                { label: 'xG difference', value: `${xgd >= 0 ? '+' : ''}${f2(xgd)}`, sub: 'per game' },
              ].map((k) => (
                <div key={k.label} className="bg-[#0d120f] px-4 py-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.07em] text-faint">{k.label}</p>
                  <p className="stat mt-1.5 text-[22px] text-chalk">{k.value}</p>
                  <p className="mt-0.5 text-[11px] tabular text-muted">{k.sub}</p>
                </div>
              ))}
            </div>

            <div className="px-5 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-1.5 text-[12px] font-medium text-silver">
                  Points vs expected points
                  <Hint>
                    Expected points: each match replayed from its two xG figures, scored 3 for a win and 1 for a
                    draw. A side well ahead of them has been finishing or keeping out chances better than usual,
                    which rarely lasts all season.
                  </Hint>
                </p>
                <p className="text-[12px] tabular text-muted">
                  <span className="text-chalk">{row.points}</span> vs {f1(row.expectedPoints)}{' '}
                  <span className={delta >= 0 ? 'text-amber-300' : 'text-sky-300'}>
                    ({delta >= 0 ? '+' : ''}
                    {f1(delta)})
                  </span>
                </p>
              </div>
              <div className="relative mt-2.5 h-[10px] rounded-full bg-white/[0.05]">
                <span
                  className="absolute inset-y-0 left-0 origin-left animate-bar-in rounded-full"
                  style={{ width: `${Math.min(100, (row.expectedPoints / (row.played * 3)) * 100)}%`, background: alpha(tone, 0.35) }}
                />
                <span
                  aria-hidden
                  className="absolute -inset-y-1 w-[3px] rounded-full bg-chalk"
                  style={{ left: `calc(${Math.min(100, (row.points / (row.played * 3)) * 100)}% - 1.5px)` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-faint">Bar: expected points · white mark: actual points · out of {row.played * 3}</p>
            </div>

            {u.recent.length > 0 && (
              <div className="border-t border-line px-5 pb-4 pt-4 sm:px-6">
                <p className="mb-3 flex items-center gap-1.5 text-[12px] font-medium text-silver">
                  Last {u.recent.length} matches, oldest first
                  <Hint>
                    Upper bar: chances created (xG). Lower bar: chances conceded. The dots are the goals actually
                    scored and let in.
                  </Hint>
                </p>
                <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${u.recent.length}, minmax(0, 1fr))` }}>
                  {u.recent.map((m) => {
                    const won = m.goalsFor > m.goalsAgainst;
                    const drew = m.goalsFor === m.goalsAgainst;
                    return (
                      <div
                        key={m.date}
                        className="flex flex-col items-center"
                        title={`${m.venue === 'H' ? 'v' : '@'} ${displayName(m.opponent)}: ${m.goalsFor}-${m.goalsAgainst}, xG ${f2(m.xgFor)}-${f2(m.xgAgainst)}`}
                      >
                        <div className="relative flex h-[56px] w-full items-end justify-center">
                          <span
                            className="w-[70%] max-w-[22px] origin-bottom animate-grow-up rounded-t-[5px]"
                            style={{ height: `${(m.xgFor / peak) * 100}%`, background: tone }}
                          />
                          <Dots count={m.goalsFor} bottom />
                        </div>
                        <div className="h-px w-full bg-white/25" />
                        <div className="relative flex h-[56px] w-full items-start justify-center">
                          <span
                            className="w-[70%] max-w-[22px] rounded-b-[5px]"
                            style={{ height: `${(m.xgAgainst / peak) * 100}%`, background: 'rgba(255,255,255,0.18)' }}
                          />
                          <Dots count={m.goalsAgainst} />
                        </div>
                        <span
                          className={`mt-1.5 flex h-5 w-5 items-center justify-center rounded-[6px] text-[10px] font-bold ${
                            won ? 'bg-chalk text-[#06100a]' : drew ? 'bg-white/[0.12] text-silver' : 'bg-loss/[0.14] text-loss'
                          }`}
                        >
                          {won ? 'W' : drew ? 'D' : 'L'}
                        </span>
                        <span className="mt-1 w-full truncate text-center text-[9.5px] text-faint">
                          {abbr(displayName(m.opponent))}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Dots({ count, bottom = false }: { count: number; bottom?: boolean }) {
  if (!count) return null;
  return (
    <span className={`absolute left-1/2 flex -translate-x-1/2 flex-col gap-[2px] ${bottom ? 'bottom-1' : 'top-1'}`}>
      {Array.from({ length: Math.min(count, 5) }, (_, i) => (
        <span key={i} className="h-[5px] w-[5px] rounded-full bg-chalk shadow-[0_0_4px_rgba(0,0,0,0.8)]" />
      ))}
    </span>
  );
}

function abbr(name: string) {
  return name.length <= 4 ? name : name.slice(0, 3).toUpperCase();
}
