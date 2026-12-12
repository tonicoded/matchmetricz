import { Suspense } from 'react';
import { LiveRefresh } from '@/components/LiveRefresh';
import Link from 'next/link';
import { Card, Empty, PageHeader, SkeletonRows } from '@/components/ui';
import { MatchRow } from '@/components/MatchCard';
import { LEAGUES, isLeagueId } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { scoreboard } from '@/lib/providers/espn';
import { predictMany } from '@/lib/model/engine';
import type { LeagueId, Match } from '@/lib/types';

// Every regeneration of this page re-runs the model (seconds of CPU on a
// serverless function), and Vercel bills that as Active CPU: a 15-second window
// meant a rebuild nearly every time someone visited. Live scores still move on
// their own: the browser asks again on a timer while a match is in progress
// (components/LiveRefresh), and gets a page at most this many seconds old.
export const revalidate = 120;
export const maxDuration = 60;

export const metadata = {
  title: 'Football Fixtures, Live Scores & Results',
  description:
    "Today's football fixtures, live scores and results across Europe's top competitions, each with a model prediction and a full breakdown.",
  alternates: { canonical: '/matches' },
  openGraph: { url: '/matches' },
};

interface SearchParams {
  date?: string;
  league?: string;
  q?: string;
}

function parseDate(value: string | undefined): Date {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T12:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function shiftDay(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

export default function MatchesPage({ searchParams }: { searchParams: SearchParams }) {
  const date = parseDate(searchParams.date);
  const leagueFilter = searchParams.league && isLeagueId(searchParams.league) ? searchParams.league : null;
  const query = (searchParams.q ?? '').trim();

  return (
    <div>
      <PageHeader
        title="Matches"
        subtitle="Fixtures, live scores and results across every competition we model."
      />

      <DayStrip date={date} league={leagueFilter} query={query} />
      <LeagueFilter active={leagueFilter} date={date} query={query} />

      {query && (
        <p className="mb-4 text-[12.5px] text-muted">
          Filtering by <span className="font-medium text-chalk">&ldquo;{query}&rdquo;</span>.{' '}
          <Link href={`/matches?date=${isoDay(date)}`} className="font-medium text-chalk underline underline-offset-2">Clear</Link>
        </p>
      )}

      <Suspense
        key={`${isoDay(date)}-${leagueFilter}-${query}`}
        fallback={<Card><SkeletonRows rows={6} height="h-20" /></Card>}
      >
        <DayFixtures date={date} league={leagueFilter} query={query} />
      </Suspense>
    </div>
  );
}

function DayStrip({ date, league, query }: { date: Date; league: LeagueId | null; query: string }) {
  const today = new Date();
  const days = Array.from({ length: 9 }, (_, index) => shiftDay(today, index - 2));
  const href = (day: Date) => {
    const search = new URLSearchParams({ date: isoDay(day) });
    if (league) search.set('league', league);
    if (query) search.set('q', query);
    return `/matches?${search}`;
  };

  return (
    <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      {days.map((day) => {
        const active = isoDay(day) === isoDay(date);
        const isToday = isoDay(day) === isoDay(today);
        return (
          <Link
            key={isoDay(day)}
            href={href(day)}
            aria-current={active ? 'page' : undefined}
            className={`focus-ring flex shrink-0 flex-col items-center rounded-[var(--r-sm)] border px-3.5 py-2 transition-colors ${
              active ? 'border-chalk bg-chalk' : 'border-line hover:border-line-strong hover:bg-white/[0.03]'
            }`}
          >
            <span className={`text-[10.5px] font-medium uppercase tracking-wide ${active ? 'text-[#080a09]/70' : 'text-faint'}`}>
              {isToday ? 'Today' : day.toLocaleDateString('en-GB', { weekday: 'short' })}
            </span>
            <span className={`tabular text-[14px] font-semibold ${active ? 'text-[#080a09]' : 'text-silver'}`}>
              {day.getDate()}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function LeagueFilter({ active, date, query }: { active: LeagueId | null; date: Date; query: string }) {
  const href = (leagueId: LeagueId | null) => {
    const search = new URLSearchParams({ date: isoDay(date) });
    if (leagueId) search.set('league', leagueId);
    if (query) search.set('q', query);
    return `/matches?${search}`;
  };

  return (
    <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible">
      <Link
        href={href(null)}
        className="focus-ring pill"
        data-active={!active}
      >
        All
      </Link>
      {LEAGUES.map((config) => (
        <Link
          key={config.id}
          href={href(config.id)}
          className="focus-ring pill"
          data-active={active === config.id}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: config.accent }} />
          {config.shortName}
        </Link>
      ))}
    </div>
  );
}

async function DayFixtures({ date, league, query }: { date: Date; league: LeagueId | null; query: string }) {
  const leagues = league ? LEAGUES.filter((l) => l.id === league) : LEAGUES;
  const batches = await Promise.all(
    leagues.map((config) => soft(() => scoreboard(config.id, date), [] as Match[], `scoreboard ${config.id}`)),
  );

  const needle = query.toLowerCase();
  const matches = batches
    .flat()
    .filter(
      (match) =>
        !needle ||
        match.home.name.toLowerCase().includes(needle) ||
        match.away.name.toLowerCase().includes(needle) ||
        match.home.shortName.toLowerCase().includes(needle) ||
        match.away.shortName.toLowerCase().includes(needle),
    )
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff));

  if (!matches.length) {
    return (
      <Card>
        <Empty
          title={query ? 'No matches for that search' : 'No fixtures on this date'}
          detail={
            query
              ? 'Try another spelling, or clear the filter.'
              : 'Pick another day above, or widen the league filter.'
          }
        />
      </Card>
    );
  }

  const upcoming = matches.filter((m) => m.state !== 'post');
  // Only while something is actually being played: a refresh is a server
  // render, and a day of finished fixtures has nothing to learn.
  const anyLive = matches.some((m) => m.state === 'live');
  const predictions = upcoming.length
    ? await soft(() => predictMany(upcoming), new Map(), 'matches predictions')
    : new Map();

  // Grouped by competition so a busy Saturday stays readable.
  const grouped = LEAGUES.map((config) => ({
    config,
    rows: matches.filter((match) => match.leagueId === config.id),
  })).filter((group) => group.rows.length > 0);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      {anyLive && <LiveRefresh />}
      {grouped.map(({ config, rows }) => (
        <Card key={config.id}>
          <div className="flex items-center gap-2.5 px-4 pt-4 sm:px-5 sm:pt-5">
            <span className="h-2 w-2 rounded-full" style={{ background: config.accent }} />
            <h2 className="text-[13px] font-semibold text-chalk">{config.name}</h2>
            <span className="text-[11.5px] text-faint">{config.country}</span>
            <span className="ml-auto text-[11.5px] tabular text-faint">{rows.length}</span>
          </div>
          <div className="grid gap-1 p-2 sm:grid-cols-2 sm:p-3">
            {rows.map((match) => (
              <MatchRow key={match.id} match={match} prediction={predictions.get(match.id)} />
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
