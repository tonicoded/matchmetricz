import { Suspense } from 'react';
import Link from 'next/link';
import { Card, Empty, PageHeader, SkeletonRows } from '@/components/ui';
import { PredictionCard } from '@/components/MatchCard';
import { JsonLd } from '@/components/JsonLd';
import { itemListLd } from '@/lib/seo';
import { LEAGUES, isLeagueId } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { predictMany, upcomingMatches } from '@/lib/model/engine';
import type { LeagueId, Match, Prediction } from '@/lib/types';

export const revalidate = 1800;
export const maxDuration = 60;

export const metadata = {
  title: 'Football Predictions Today & This Week: Every Fixture, Every Chance',
  description:
    'Free football predictions for every upcoming fixture in the Premier League, Champions League, LaLiga, Serie A, Bundesliga, Ligue 1 and Eredivisie. Win, draw and loss chances, likeliest scores, sortable by confidence.',
  alternates: { canonical: '/predictions' },
  openGraph: { url: '/predictions' },
};

interface SearchParams {
  league?: string;
  sort?: string;
  window?: string;
}

const WINDOWS = [3, 7, 14];

export default function PredictionsPage({ searchParams }: { searchParams: SearchParams }) {
  const leagueFilter = searchParams.league && isLeagueId(searchParams.league) ? searchParams.league : null;
  const sort = searchParams.sort === 'kickoff' ? 'kickoff' : 'confidence';
  const windowDays = WINDOWS.includes(Number(searchParams.window)) ? Number(searchParams.window) : 7;

  return (
    <div>
      <PageHeader
        title="Predictions"
        subtitle="Every fixture we can model in the days ahead. Confidence measures how far the leading outcome sits above a three-way coin flip. Use it to sort, not to pick."
      />

      <Filters league={leagueFilter} sort={sort} windowDays={windowDays} />

      <Suspense
        key={`${leagueFilter}-${sort}-${windowDays}`}
        fallback={
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="skeleton h-[224px] rounded-[14px]" />
            ))}
          </div>
        }
      >
        <PredictionGrid league={leagueFilter} sort={sort} windowDays={windowDays} />
      </Suspense>
    </div>
  );
}

function Filters({ league, sort, windowDays }: { league: LeagueId | null; sort: string; windowDays: number }) {
  const href = (next: Partial<{ league: LeagueId | null; sort: string; window: number }>) => {
    const search = new URLSearchParams();
    const nextLeague = next.league === undefined ? league : next.league;
    const nextSort = next.sort ?? sort;
    const nextWindow = next.window ?? windowDays;
    if (nextLeague) search.set('league', nextLeague);
    if (nextSort !== 'confidence') search.set('sort', nextSort);
    if (nextWindow !== 7) search.set('window', String(nextWindow));
    const query = search.toString();
    return query ? `/predictions?${query}` : '/predictions';
  };

  // Returns props, not a class string: the selected look lives on the shared
  // .pill rule and is switched by a data attribute.
  const pill = (active: boolean) => ({ className: 'focus-ring pill', 'data-active': active });

  return (
    <div className="mb-5 flex flex-col gap-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible">
        <Link href={href({ league: null })} {...pill(!league)}>All leagues</Link>
        {LEAGUES.map((config) => (
          <Link key={config.id} href={href({ league: config.id })} {...pill(league === config.id)}>
            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: config.accent }} />
            {config.shortName}
          </Link>
        ))}
      </div>

      {/* Two groups, each kept whole. Flow-wrapping them as one row split
          "Next" from its own options on a phone, so the stray label read as
          part of the sort control. */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="eyebrow !text-[10px]">Sort</span>
          <Link href={href({ sort: 'confidence' })} {...pill(sort === 'confidence')}>Confidence</Link>
          <Link href={href({ sort: 'kickoff' })} {...pill(sort === 'kickoff')}>Kickoff</Link>
        </div>

        <div className="flex items-center gap-2">
          <span className="eyebrow !text-[10px]">Next</span>
          {WINDOWS.map((days) => (
            <Link key={days} href={href({ window: days })} {...pill(windowDays === days)}>
              {days} days
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

async function PredictionGrid({ league, sort, windowDays }: { league: LeagueId | null; sort: string; windowDays: number }) {
  const leagues = league ? [league] : LEAGUES.map((l) => l.id);
  const matches = await soft(() => upcomingMatches(windowDays, leagues), [] as Match[], 'predictions fixtures');

  if (!matches.length) {
    return (
      <Card>
        <Empty
          title="No fixtures to model"
          detail="Nothing is scheduled in this window for the selected competitions. Try a wider window."
        />
      </Card>
    );
  }

  const predictions = await soft(() => predictMany(matches), new Map<string, Prediction>(), 'predictions');
  const rows = matches
    .map((match) => ({ match, prediction: predictions.get(match.id) }))
    .filter((row): row is { match: Match; prediction: Prediction } => Boolean(row.prediction));

  rows.sort((a, b) =>
    sort === 'confidence'
      ? b.prediction.confidence - a.prediction.confidence
      : a.match.kickoff.localeCompare(b.match.kickoff),
  );

  if (!rows.length) {
    return (
      <Card>
        <Empty title="The model is unavailable" detail="Fixtures loaded, but the historical data needed to fit the model did not. This resolves on its own." />
      </Card>
    );
  }

  return (
    <>
      <JsonLd nodes={[itemListLd('Football predictions', rows.slice(0, 100).map((r) => r.match))]} />
      <p className="mb-3 text-[12px] text-faint">
        <span className="tabular text-silver">{rows.length}</span> fixtures modelled.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {rows.map(({ match, prediction }) => (
          <PredictionCard key={match.id} match={match} prediction={prediction} />
        ))}
      </div>
    </>
  );
}
