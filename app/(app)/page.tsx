import { Suspense } from 'react';
import Link from 'next/link';
import { Hero } from '@/components/Hero';
import { Card, CardHeader, Empty, ErrorNote, SkeletonRows, pct } from '@/components/ui';
import { MatchTile, PredictionCard } from '@/components/MatchCard';
import { NewsList } from '@/components/NewsList';
import { StandingsTable } from '@/components/StandingsTable';
import { IconCoach, IconMatches, IconNews, IconPredictions, IconTable, IconTarget } from '@/components/icons';
import { LEAGUES } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { scoreboard, standings } from '@/lib/providers/espn';
import { allNews } from '@/lib/providers/news';
import { predictMany, upcomingMatches } from '@/lib/model/engine';
import { trackRecord } from '@/lib/model/track-record';
import type { Match } from '@/lib/types';

export const revalidate = 60;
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
          <CoachCard />
          <Suspense fallback={<CardSkeleton title="Accuracy" />}>
            <AccuracyCard />
          </Suspense>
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
  return <Hero fixtures={fixtures.length} leagues={leagues || LEAGUES.length} />;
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
  const shown = (live.length ? live : upcoming.length ? upcoming : finished).slice(0, 4);

  const predictions = shown.length && !finished.length ? await soft(() => predictMany(shown), new Map(), 'today predictions') : new Map();

  return (
    <Card>
      <CardHeader title={headline} icon={<IconMatches className="h-4 w-4" />} action="All matches" actionHref="/matches" />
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
        <CardHeader title="Top predictions" icon={<IconPredictions className="h-4 w-4" />} />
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
        icon={<IconPredictions className="h-4 w-4" />}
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
      <CardHeader title="Eredivisie" icon={<IconTable className="h-4 w-4" />} action="All tables" actionHref="/leagues" />
      <div className="pb-2">
        <StandingsTable standings={table} limit={6} compact />
      </div>
    </Card>
  );
}

async function AccuracyCard() {
  const record = await soft(() => trackRecord(), null, 'dashboard track record');
  if (!record || record.overall.matches === 0) {
    return (
      <Card>
        <CardHeader title="Track record" icon={<IconTarget className="h-4 w-4" />} />
        <ErrorNote what="The track record" />
      </Card>
    );
  }

  const { overall } = record;
  const stats = [
    { label: '1X2 correct', value: pct(overall.accuracy, 1), note: `${overall.correct} of ${overall.matches}` },
    { label: 'Brier score', value: overall.brier.toFixed(3), note: 'lower is better' },
    {
      label: 'Market baseline',
      value: overall.baselineAccuracy ? pct(overall.baselineAccuracy, 1) : '—',
      note: 'bookmaker favourite',
    },
  ];

  return (
    <Card>
      <CardHeader title="Track record" icon={<IconTarget className="h-4 w-4" />} action="Full detail" actionHref="/track-record" />
      <div className="grid grid-cols-3 gap-2 px-4 pb-2 pt-3.5 sm:px-5">
        {stats.map((stat) => (
          <div key={stat.label}>
            <p className="font-display text-[26px] font-extrabold italic leading-none tabular text-chalk">{stat.value}</p>
            <p className="mt-1.5 text-[11px] font-medium text-silver">{stat.label}</p>
            <p className="text-[10.5px] text-faint">{stat.note}</p>
          </div>
        ))}
      </div>
      <p className="px-4 pb-4 pt-2 text-[11.5px] leading-relaxed text-faint sm:px-5">
        Measured by replaying the last {Math.round(180 / 30)} months: for each finished match the model
        is refitted on earlier results only, then asked to predict it cold.
      </p>
    </Card>
  );
}

async function NewsSection() {
  const items = await soft(() => allNews(7), [], 'dashboard news');
  return (
    <Card>
      <CardHeader title="Football news" icon={<IconNews className="h-4 w-4" />} action="All news" actionHref="/news" />
      <NewsList items={items} />
    </Card>
  );
}

function CoachCard() {
  return (
    <Card className="border-neon/20 bg-forest/50">
      <div className="p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-neon/12 text-neon">
            <IconCoach className="h-[18px] w-[18px]" />
          </span>
          <div>
            <p className="text-[13.5px] font-semibold text-chalk">AI Coach</p>
            <p className="text-[11.5px] text-muted">Ask anything about a fixture</p>
          </div>
        </div>
        <p className="mt-3.5 text-[12.5px] leading-relaxed text-muted">
          A conversational explainer needs a paid language model, which this build does not ship
          with. The seam is in place — until then, every match page already states its reasoning in
          plain language.
        </p>
        <Link href="/premium" className="btn btn-ghost mt-4 w-full">
          What&rsquo;s planned
        </Link>
      </div>
    </Card>
  );
}
