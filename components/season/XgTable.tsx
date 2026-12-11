/** The league ordered by the chances clubs create and concede, with each
 *  side's actual points beside its expected points. */

import type { XgRow } from '@/lib/model/xg';
import { displayName } from '@/lib/providers/names';
import { Crest } from '../ui';
import { Hint } from '../analysis/parts';
import type { TeamLookup } from './TitleRace';
import Link from 'next/link';
import { teamPath } from '@/lib/teams';

export function XgLeagueTable({ rows, teams }: { rows: XgRow[]; teams: TeamLookup }) {
  const spread = Math.max(4, ...rows.map((r) => Math.abs(r.points - r.expectedPoints)));
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-[10.5px] font-semibold uppercase tracking-[0.07em] text-faint">
              <th className="py-3 pl-5 pr-2 sm:pl-6">#</th>
              <th className="px-2 py-3">Team</th>
              <th className="px-2 py-3 text-right">P</th>
              <th className="px-2 py-3 text-right">xG</th>
              <th className="px-2 py-3 text-right">xGA</th>
              <th className="px-2 py-3 text-right">xGD</th>
              <th className="px-2 py-3 text-right">
                <span className="inline-flex items-center gap-1">
                  xPts
                  <Hint>Expected points: every match replayed from its two xG figures.</Hint>
                </span>
              </th>
              <th className="px-2 py-3 text-right">Pts</th>
              <th className="px-2 py-3 pr-5 text-center sm:pr-6">
                <span className="inline-flex items-center gap-1">
                  Luck
                  <Hint>Points minus expected points. Right of centre: results ahead of the chances. Left: behind them.</Hint>
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const t = teams.get(r.teamId);
              const name = t?.shortName || t?.name || displayName(r.teamId);
              const delta = r.points - r.expectedPoints;
              const xgd = r.xgFor - r.xgAgainst;
              const width = (Math.abs(delta) / spread) * 50;
              return (
                <tr key={r.teamId} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02]">
                  <td className="py-2.5 pl-5 pr-2 tabular text-faint sm:pl-6">{i + 1}</td>
                  <td className="px-2 py-2.5">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Crest src={t?.crest} alt={name} size={20} />
                      {t?.name ? (
                        <Link href={teamPath(t)} className="truncate font-semibold text-chalk hover:underline">{name}</Link>
                      ) : (
                        <span className="truncate font-semibold text-chalk">{name}</span>
                      )}
                    </span>
                  </td>
                  <td className="px-2 py-2.5 text-right tabular text-muted">{r.played}</td>
                  <td className="px-2 py-2.5 text-right tabular text-silver">{r.xgFor.toFixed(1)}</td>
                  <td className="px-2 py-2.5 text-right tabular text-silver">{r.xgAgainst.toFixed(1)}</td>
                  <td className={`px-2 py-2.5 text-right tabular ${xgd >= 0 ? 'text-chalk' : 'text-muted'}`}>
                    {xgd >= 0 ? '+' : ''}
                    {xgd.toFixed(1)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular font-semibold text-chalk">{r.expectedPoints.toFixed(1)}</td>
                  <td className="px-2 py-2.5 text-right tabular text-silver">{r.points}</td>
                  <td className="px-2 py-2.5 pr-5 sm:pr-6">
                    <span className="relative mx-auto flex h-[14px] w-[120px] items-center">
                      <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
                      <span
                        className="absolute h-[8px] rounded-full"
                        style={{
                          width: `${width}%`,
                          left: delta >= 0 ? '50%' : `${50 - width}%`,
                          background: delta >= 0 ? 'rgba(252,211,77,0.75)' : 'rgba(125,211,252,0.75)',
                        }}
                      />
                    </span>
                    <span className={`block text-center text-[10.5px] tabular ${delta >= 0 ? 'text-amber-300' : 'text-sky-300'}`}>
                      {delta >= 0 ? '+' : ''}
                      {delta.toFixed(1)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line bg-black/20 px-5 py-3 text-[11.5px] leading-relaxed text-faint sm:px-6">
        Ordered by expected points.
        A big gap between points and expected points usually narrows as the season goes on.
      </p>
    </div>
  );
}
