import { Suspense } from 'react';
import Link from 'next/link';
import { Card, CardHeader, Empty, PageHeader, SkeletonRows } from '@/components/ui';
import { StandingsTable } from '@/components/StandingsTable';
import { IconTable } from '@/components/icons';
import { LEAGUES, isLeagueId, league as leagueConfig } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { standings } from '@/lib/providers/espn';
import type { LeagueId } from '@/lib/types';

export const revalidate = 3600;
export const maxDuration = 60;

export const metadata = {
  title: 'Leagues',
  description: 'Live standings for the Eredivisie, Premier League, LaLiga, Bundesliga, Serie A, Ligue 1 and the Champions League.',
};

export default function LeaguesPage({ searchParams }: { searchParams: { league?: string } }) {
  const selected: LeagueId =
    searchParams.league && isLeagueId(searchParams.league) ? searchParams.league : LEAGUES[0].id;
  const config = leagueConfig(selected)!;

  return (
    <div>
      <PageHeader title="Leagues" subtitle="Tables straight from the source, refreshed hourly." />

      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {LEAGUES.map((entry) => {
          const active = entry.id === selected;
          return (
            <Link
              key={entry.id}
              href={`/leagues?league=${entry.id}`}
              aria-current={active ? 'page' : undefined}
              className={`focus-ring flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                active ? 'border-neon/45 bg-neon/10 text-neon' : 'border-line text-muted hover:text-chalk'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: entry.accent }} />
              {entry.shortName}
            </Link>
          );
        })}
      </div>

      <Suspense key={selected} fallback={<Card><SkeletonRows rows={10} height="h-9" /></Card>}>
        <LeagueTable leagueId={selected} name={config.name} country={config.country} />
      </Suspense>
    </div>
  );
}

async function LeagueTable({ leagueId, name, country }: { leagueId: LeagueId; name: string; country: string }) {
  const table = await soft(() => standings(leagueId), null, `standings ${leagueId}`);

  if (!table) {
    return (
      <Card>
        <CardHeader title={name} icon={<IconTable className="h-4 w-4" />} />
        <Empty
          title="No table for this competition right now"
          detail="A knockout round or a between-seasons gap can leave the source without a table. Fixtures and predictions still work."
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {table.groups.map((group) => (
        <Card key={group.name}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-4 sm:px-5 sm:pt-5">
            <h2 className="text-[13px] font-semibold text-chalk">
              {table.groups.length > 1 ? group.name : name}
            </h2>
            <span className="text-[11.5px] text-faint">
              {country} · {table.season}/{String((table.season + 1) % 100).padStart(2, '0')}
            </span>
          </div>
          <div className="pb-2 pt-1">
            <StandingsTable standings={{ ...table, groups: [group] }} />
          </div>
        </Card>
      ))}
    </div>
  );
}
