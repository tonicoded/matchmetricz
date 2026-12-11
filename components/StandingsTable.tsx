import Link from 'next/link';
import type { Standings } from '@/lib/types';
import { hasTeamPage, teamPath } from '@/lib/teams';
import { Crest, Empty } from './ui';

export function StandingsTable({
  standings, limit, compact = false,
}: { standings: Standings | null; limit?: number; compact?: boolean }) {
  const group = standings?.groups[0];
  if (!group?.rows.length) {
    return <Empty title="No table available" detail="The standings source did not return a table for this competition." />;
  }
  const rows = limit ? group.rows.slice(0, limit) : group.rows;
  const linked = standings ? hasTeamPage(standings.leagueId) : false;

  return (
    <div className="overflow-x-auto">
      {/* The compact widget has four columns and must fit a phone without
          sideways scrolling: the points column is the whole point of it. */}
      <table className={`w-full text-[12.5px] ${compact ? '' : 'min-w-[420px]'}`}>
        <thead>
          <tr className="text-[10.5px] uppercase tracking-wide text-faint">
            <th className="py-2 pl-4 pr-2 text-left font-medium sm:pl-5">#</th>
            <th className="py-2 pr-2 text-left font-medium">Club</th>
            <th className="py-2 px-2 text-right font-medium">P</th>
            {!compact && (
              <>
                <th className="py-2 px-2 text-right font-medium">W</th>
                <th className="py-2 px-2 text-right font-medium">D</th>
                <th className="py-2 px-2 text-right font-medium">L</th>
                <th className="py-2 px-2 text-right font-medium">GD</th>
              </>
            )}
            <th className="py-2 pl-2 pr-4 text-right font-medium sm:pr-5">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.team.id + row.rank} className="border-t border-line transition-colors hover:bg-white/[0.02]">
              <td className="py-2.5 pl-4 pr-2 tabular text-faint sm:pl-5">{row.rank}</td>
              <td className="py-2.5 pr-2">
                <span className="flex items-center gap-2.5">
                  <Crest src={row.team.crest} alt={row.team.shortName} size={20} />
                  {linked ? (
                    <Link href={teamPath(row.team)} className="truncate font-medium text-silver hover:text-chalk hover:underline">
                      {row.team.shortName}
                    </Link>
                  ) : (
                    <span className="truncate font-medium text-silver">{row.team.shortName}</span>
                  )}
                </span>
              </td>
              <td className="py-2.5 px-2 text-right tabular text-muted">{row.played}</td>
              {!compact && (
                <>
                  <td className="py-2.5 px-2 text-right tabular text-muted">{row.wins}</td>
                  <td className="py-2.5 px-2 text-right tabular text-muted">{row.draws}</td>
                  <td className="py-2.5 px-2 text-right tabular text-muted">{row.losses}</td>
                  <td className="py-2.5 px-2 text-right tabular text-muted">
                    {row.goalDifference > 0 ? '+' : ''}{row.goalDifference}
                  </td>
                </>
              )}
              <td className="py-2.5 pl-2 pr-4 text-right font-semibold tabular text-chalk sm:pr-5">{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
