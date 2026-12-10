import { Suspense } from 'react';
import Link from 'next/link';
import { Hero, type FeaturedFixture } from '@/components/Hero';
import { Card, CardHeader, Empty, ErrorNote, SkeletonRows } from '@/components/ui';
import { MatchTile, PredictionCard } from '@/components/MatchCard';
import { LiveRefresh } from '@/components/LiveRefresh';
import { NewsList } from '@/components/NewsList';
import { StandingsTable } from '@/components/StandingsTable';
import { LEAGUES } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { scoreboard, standings } from '@/lib/providers/espn';
import { allNews } from '@/lib/providers/news';
import { eloTable, predictMany, upcomingMatches } from '@/lib/model/engine';
import { ratingOf } from '@/lib/model/elo';
import type { Match } from '@/lib/types';

// Short, because these pages carry live scores. The browser also asks again
// on a timer while a match is in progress — see components/LiveRefresh.
export const revalidate = 15;
export const maxDuration = 60;

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-5">
      <Suspense fallback={<div className="skeleton h-[300px] rounded-2xl" />}>
        <HeroSection />
      </Suspense>

      <Suspense fallback={<CardSkeleton title="Today" />}>
        <TodaySection />
      </Suspense>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Suspense fallback={<CardSkeleton title="Top predictions" />}>
            <TopPredictions />
          </Suspense>
          <Suspense fallback={<CardSkeleton title="Table" />}>
            <TableWidget />
          </Suspense>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Suspense fallback={<CardSkeleton title="Football news" />}>
            <NewsSection />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

function CardSkeleton({ title }: { title: string }) {
  return (
    <Card>
      <CardHeader title={title} />
      <SkeletonRows rows={3} />
    </Card>
  );
}

/* ----------------------------------------------------------------- sections */

async function HeroSection() {
  const fixtures = await soft(() => upcomingMatches(7), [] as Match[], 'hero fixtures');
  const leagues = new Set(fixtures.map((m) => m.leagueId)).size;
  const featured = await soft(() => pickFeatured(fixtures), null, 'featured fixture');

  return (
    <Hero
      fixtures={fixtures.length}
      leagues={leagues || LEAGUES.length}
      featured={featured}
    />
  );
}

/** The fixture that leads the page.
 *
 *  "Biggest" is the two sides' combined Elo, which is a number we already
 *  compute from results rather than an editorial opinion about which clubs
 *  matter. Preference goes to anything kicking off within two days, so the
 *  hero stays about tonight rather than about next weekend; failing that it
 *  falls back to the best fixture in the whole window. */
async function pickFeatured(fixtures: Match[]): Promise<FeaturedFixture | null> {
  if (!fixtures.length) return null;

  const elo = await eloTable();
  const soon = Date.now() + 2 * 86_400_000;
  const weight = (match: Match) =>
    ratingOf(elo, match.home.id) + ratingOf(elo, match.away.id);

  const pool = fixtures.filter((match) => new Date(match.kickoff).getTime() <= soon);
  const candidates = (pool.length ? pool : fixtures)
    .slice()
    .sort((a, b) => weight(b) - weight(a))
    .slice(0, 6);

  const predictions = await predictMany(candidates);
  for (const match of candidates) {
    const prediction = predictions.get(match.id);
    if (prediction) return { match, prediction };
  }
  return null;
}

/** Live matches when there are any, otherwise the next fixtures to come. */
async function TodaySection() {
  const batches = await Promise.all(
    LEAGUES.map((config) => soft(() => scoreboard(config.id), [] as Match[], `scoreboard ${config.id}`)),
  );
  const today = batches.flat().sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const live = today.filter((m) => m.state === 'live');
  const upcoming = today.filter((m) => m.state === 'pre');
  const finished = today.filter((m) => m.state === 'post');

  const headline = live.length ? 'Live now' : upcoming.length ? 'Kicking off next' : 'Latest results';
  // Only while something is actually being played: a refresh is a server
  // render, and a page of finished fixtures has nothing to learn.
  const refresh = live.length > 0;
  const shown = (live.length ? live : upcoming.length ? upcoming : finished).slice(0, 4);

  // Predict whatever has not kicked off yet. The old condition dropped the
  // predictions for the whole strip as soon as one match on the card had
  // finished, which is most of a Saturday evening.
  const toPredict = shown.filter((match) => match.state !== 'post');
  const predictions = toPredict.length
    ? await soft(() => predictMany(toPredict), new Map(), 'today predictions')
    : new Map();

  return (
    <Card>
      {refresh && <LiveRefresh />}
      <CardHeader title={headline} action="All matches" actionHref="/matches" />
      {shown.length === 0 ? (
        <Empty title="Nothing scheduled today" detail="No fixtures in the configured competitions. Check the Matches page for the week ahead." />
      ) : (
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
          {shown.map((match) => (
            <MatchTile key={match.id} match={match} prediction={predictions.get(match.id)} />
          ))}
        </div>
      )}
    </Card>
  );
}

async function TopPredictions() {
  const matches = await soft(() => upcomingMatches(5), [] as Match[], 'top predictions');
  if (!matches.length) {
    return (
      <Card>
        <CardHeader title="Top predictions" />
        <Empty title="No upcoming fixtures" detail="Nothing scheduled in the next five days." />
      </Card>
    );
  }

  const predictions = await soft(() => predictMany(matches.slice(0, 40)), new Map(), 'predict many');
  const rows = matches
    .map((match) => ({ match, prediction: predictions.get(match.id) }))
    .filter((row): row is { match: Match; prediction: NonNullable<ReturnType<typeof predictions.get>> } => Boolean(row.prediction))
    .sort((a, b) => b.prediction.confidence - a.prediction.confidence)
    .slice(0, 6);

  return (
    <Card>
      <CardHeader
        title="Strongest calls"
        action="All predictions"
        actionHref="/predictions"
      />
      {rows.length === 0 ? (
        <ErrorNote what="The model" />
      ) : (
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 2xl:grid-cols-3">
          {rows.map(({ match, prediction }) => (
            <PredictionCard key={match.id} match={match} prediction={prediction} />
          ))}
        </div>
      )}
    </Card>
  );
}

async function TableWidget() {
  const table = await soft(() => standings('eredivisie'), null, 'dashboard standings');
  return (
    <Card>
      <CardHeader title="Eredivisie" action="All tables" actionHref="/leagues" />
      <div className="pb-2">
        <StandingsTable standings={table} limit={6} compact />
      </div>
    </Card>
  );
}

async function NewsSection() {
  const items = await soft(() => allNews(8), [], 'dashboard news');
  return (
    <Card>
      <CardHeader title="Football news" action="All news" actionHref="/news" />
      <NewsList items={items} />
    </Card>
  );
}
