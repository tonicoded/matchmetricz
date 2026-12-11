/** Who is missing, from the Premier League's own fantasy game. */

import type { Match } from '@/lib/types';
import type { AbsentPlayer, TeamAvailability } from '@/lib/providers/fpl';
import { Crest } from '../ui';
import { Hint } from './parts';
import type { Tones } from './tone';

const pc = (v: number) => `${Math.round(v * 100)}%`;

const STATUS_STYLE: Record<AbsentPlayer['status'], { label: string; cls: string }> = {
  injured: { label: 'Injured', cls: 'bg-loss/[0.14] text-loss' },
  suspended: { label: 'Suspended', cls: 'bg-loss/[0.14] text-loss' },
  unavailable: { label: 'Unavailable', cls: 'bg-white/[0.08] text-silver' },
  doubtful: { label: 'Doubtful', cls: 'bg-amber-400/[0.12] text-amber-300' },
};

export function AvailabilityPanel({
  match,
  tones,
  home,
  away,
}: {
  match: Match;
  tones: Tones;
  home?: TeamAvailability;
  away?: TeamAvailability;
}) {
  const sides = [
    { team: match.home, tone: tones.home, a: home },
    { team: match.away, tone: tones.away, a: away },
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      {sides.map(({ team, tone, a }) => (
        <div key={team.id} className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tone }} />
              <Crest src={team.crest} alt={team.shortName} size={24} />
              <span className="truncate text-[14px] font-semibold text-chalk">{team.shortName}</span>
            </span>
            {a && (
              <span className="flex shrink-0 items-center gap-1.5 text-[11.5px] tabular text-muted">
                Out: {pc(a.missingInvolvement)} of season xG + xA
                <Hint>
                  Players rated 50% or less to play, as a share of the squad&rsquo;s season expected goals plus
                  expected assists. A rough sense of how much of the attack is absent, not a model input.
                </Hint>
              </span>
            )}
          </div>
          {!a || a.players.length === 0 ? (
            <p className="px-5 py-6 text-[13px] text-muted sm:px-6">No injuries, suspensions or doubts reported.</p>
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {a.players.map((p) => {
                const style = STATUS_STYLE[p.status];
                return (
                  <li key={p.name} className="grid grid-cols-[1fr_auto] items-center gap-3 px-5 py-3 sm:px-6">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-chalk">
                        <span className="truncate">{p.name}</span>
                        <span className="text-[10.5px] font-semibold text-faint">{p.position}</span>
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-muted">{p.news || style.label}</p>
                      <p className="mt-1 text-[11px] tabular text-faint">
                        {p.starts} starts · {p.minutes} min · {p.goals}G {p.assists}A · {pc(p.minutesShare)} of squad minutes
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${style.cls}`}>{style.label}</span>
                      {p.chance !== null && (
                        <span className="text-[11px] tabular text-muted">{p.chance}% to play</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
