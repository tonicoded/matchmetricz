import { Suspense } from 'react';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import { Crest, PageHeader } from '@/components/ui';
import { JsonLd } from '@/components/JsonLd';
import { IconArrow } from '@/components/icons';
import { LEAGUES, isLeagueId } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { leagueBadge, standings } from '@/lib/providers/espn';
import { breadcrumbLd, leaguePath } from '@/lib/seo';
import type { LeagueConfig } from '@/lib/config/leagues';

export const revalidate = 3600;
export const maxDuration = 60;

export const metadata: Metadata = {
  title: 'Football Competitions: Predictions & Tables',
  description:
    'Predictions, fixtures and live tables for the Premier League, Champions League, LaLiga, Serie A, Bundesliga, Ligue 1 and Eredivisie.',
  alternates: { canonical: '/leagues' },
};

export default function LeaguesPage({ searchParams }: { searchParams: { league?: string } }) {
  // The tables used to live at /leagues?league=…; those links keep working.
  if (searchParams.league && isLeagueId(searchParams.league)) permanentRedirect(leaguePath(searchParams.league));

  return (
    <div>
      <JsonLd nodes={[breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Competitions', path: '/leagues' }])]} />
      <PageHeader
        title="Competitions"
        subtitle={`${LEAGUES.length} competitions, every fixture modelled. Pick one for its predictions, its table and the questions people ask about it.`}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {LEAGUES.map((config) => (
          <Suspense key={config.id} fallback={<div className="skeleton h-[230px] !rounded-[24px]" />}>
            <LeagueCard config={config} />
          </Suspense>
        ))}
      </div>
    </div>
  );
}

async function LeagueCard({ config }: { config: LeagueConfig }) {
  const [table, badge] = await Promise.all([
    soft(() => standings(config.id), null, `hub standings ${config.id}`),
    soft(() => leagueBadge(config.id), undefined, `hub badge ${config.id}`),
  ]);
  const top = table?.groups[0]?.rows.slice(0, 4) ?? [];

  return (
    <Link href={leaguePath(config.id)} className="card tap group flex flex-col overflow-hidden p-5">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-3xl"
        style={{ background: `radial-gradient(closest-side, ${config.accent}40, transparent)` }}
      />
      <div className="relative flex items-center gap-3">
        {badge ? <Crest src={badge} alt={config.name} size={36} /> : <span className="h-3 w-3 rounded-full" style={{ background: config.accent }} />}
        <div className="min-w-0">
          <h2 className="truncate text-[16px] font-semibold text-chalk">{config.name}</h2>
          <p className="text-[12px] text-faint">{config.country}</p>
        </div>
      </div>
      <ol className="relative mt-4 flex flex-1 flex-col gap-1.5">
        {top.map((row) => (
          <li key={row.team.id} className="flex items-center gap-2.5 text-[12.5px]">
            <span className="w-4 tabular text-faint">{row.rank}</span>
            <Crest src={row.team.crest} alt={row.team.shortName} size={18} />
            <span className="min-w-0 flex-1 truncate text-silver">{row.team.shortName}</span>
            <span className="tabular font-semibold text-chalk">{row.points}</span>
          </li>
        ))}
        {!top.length && <li className="text-[12.5px] text-faint">No table right now. Fixtures and predictions still work.</li>}
      </ol>
      <p className="relative mt-4 flex items-center gap-1.5 text-[12.5px] font-semibold text-neon">
        Predictions & table
        <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </p>
    </Link>
  );
}
