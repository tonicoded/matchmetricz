import { Suspense } from 'react';
import Link from 'next/link';
import { Card, CardHeader, Empty, ErrorNote, Skeleton, SkeletonRows } from '@/components/ui';
import { MatchTile, PredictionCard, matchHref } from '@/components/MatchCard';
import { LiveRefresh } from '@/components/LiveRefresh';
import { NewsFeature, NewsRow } from '@/components/NewsList';
import { StandingsTable } from '@/components/StandingsTable';
import {
  EdgeCard,
  FeaturedPrediction,
  HeroBanner,
  HeroStatRow,
  Strapline,
  type EdgeReading,
} from '@/components/Showcase';
import { TopLeagues, type LeagueReading } from '@/components/TopLeagues';
import { CoachPanel, type CoachSeed } from '@/components/Coach';
import { IconArrow, IconNews, IconSpark } from '@/components/icons';
import { LEAGUES, league as leagueConfig } from '@/lib/config/leagues';
import { minimumFreshness, soft } from '@/lib/providers/http';
import { leagueBadge, scoreboard, standings } from '@/lib/providers/espn';
import { allNews } from '@/lib/providers/news';
import { eloTable, predictMany, upcomingMatches } from '@/lib/model/engine';
import { ratingOf } from '@/lib/model/elo';
import { pct } from '@/components/ui';
import type { Match, Prediction } from '@/lib/types';
import { seasonSimulation } from '@/lib/model/season';
import { chance } from '@/components/season/TitleRace';
import { valueLabel, valueReadings } from '@/lib/value';
import { Crest } from '@/components/ui';

// Every regeneration of this page re-runs the model (seconds of CPU on a
// serverless function), and Vercel bills that as Active CPU: a 15-second window
// meant a rebuild nearly every time someone visited. Live scores still move on
// their own: the browser asks again on a timer while a match is in progress
// (components/LiveRefresh), and gets a page at most this many seconds old.
export const metadata = {
  title: { absolute: 'MatchMetricz · Football Predictions, Explained | Premier League, Champions League & More' },
  alternates: { canonical: '/' },
};

export const revalidate = 600;
export const maxDuration = 60;

export default function DashboardPage() {
  // Fetches on this page may be as old as the page itself (lib/providers/http).
  minimumFreshness(revalidate);
  return (
    <div className="flex flex-col gap-5">
      <HeroBanner
        stats={
          <Suspense fallback={<div className="h-[78px]" />}>
            <HeroStats />
          </Suspense>
        }
      />

      <Suspense fallback={<Skeleton className="h-[220px] rounded-[var(--r-lg)]" />}>
        <LeadRow />
      </Suspense>

      <Suspense fallback={<Skeleton className="h-[260px] rounded-[var(--r-lg)]" />}>
        <TripleRow />
      </Suspense>

      <Strapline />

      <Suspense fallback={<Skeleton className="h-[300px] rounded-[var(--r-lg)]" />}>
        <ToolsRow />
      </Suspense>

      <Suspense fallback={<CardSkeleton title="Today" />}>
        <TodaySection />
      </Suspense>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Suspense fallback={<CardSkeleton title="Strongest calls" />}>
            <TopPredictions />
          </Suspense>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Suspense fallback={<CardSkeleton title="Table" />}>
            <TableWidget />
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

/** Counted, not claimed: fixtures in the week ahead, matches in play right
 *  now, and the competitions and sources behind them. */
async function HeroStats() {
  const [fixtures, today] = await Promise.all([
    soft(() => upcomingMatches(7), [] as Match[], 'hero fixtures'),
    Promise.all(LEAGUES.map((config) => soft(() => scoreboard(config.id), [] as Match[], `hero ${config.id}`))),
  ]);
  const live = today.flat().filter((match) => match.state === 'live').length;
  return (
    <HeroStatRow
      items={[
        { value: String(fixtures.length), label: 'Fixtures modelled this week' },
        { value: String(live), label: live === 1 ? 'Match live now' : 'Matches live now', live: live > 0 },
        { value: String(LEAGUES.length), label: 'Competitions' },
        { value: '5', label: 'Seasons of history per league' },
      ]}
    />
  );
}

/* --------------------------------------------------------------- lead row */

/** The featured fixture and the edge card, which share one query.
 *
 *  Both need the same predictions, so they are rendered from a single pass
 *  rather than two Suspense boundaries racing for the same fit. */
async function LeadRow() {
  const fixtures = await soft(() => upcomingMatches(7), [] as Match[], 'dashboard fixtures');
  if (!fixtures.length) {
    return (
      <Card>
        <Empty
          title="Nothing scheduled"
          detail="No fixtures in the next week across the competitions we model."
        />
      </Card>
    );
  }

  const elo = await soft(
    () => eloTable(),
    { ratings: new Map(), games: new Map(), asOf: new Date().toISOString() },
    'dashboard elo',
  );
  const soon = Date.now() + 2 * 86_400_000;
  const weight = (match: Match) => ratingOf(elo, match.home.id) + ratingOf(elo, match.away.id);
  const pool = fixtures.filter((match) => new Date(match.kickoff).getTime() <= soon);
  const ranked = (pool.length ? pool : fixtures).slice().sort((a, b) => weight(b) - weight(a));

  const predictions = await soft(
    () => predictMany(fixtures.slice(0, 40)),
    new Map<string, Prediction>(),
    'dashboard predictions',
  );

  const featured = ranked.map((match) => ({ match, prediction: predictions.get(match.id) })).find(
    (row): row is { match: Match; prediction: Prediction } => Boolean(row.prediction),
  );

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      {featured ? (
        <FeaturedPrediction match={featured.match} prediction={featured.prediction} />
      ) : (
        <Card>
          <ErrorNote what="The model" />
        </Card>
      )}
      <EdgeCard edge={readEdge(fixtures, predictions)} />
    </div>
  );
}

/** What the card reads when there is a market to disagree with, and what it
 *  falls back to when there is not.
 *
 *  `edge` is on every prediction that had a price to compare against: our
 *  probability minus the market's, per outcome. A week out, most fixtures are
 *  unpriced, and an empty card is worse than a different true number — so the
 *  fallback is the model's own sharpest call. */
function readEdge(matches: Match[], predictions: Map<string, Prediction>): EdgeReading | null {
  const priced = matches
    .map((match) => {
      const prediction = predictions.get(match.id);
      if (!prediction?.edge) return null;
      const outcomes = [
        { key: 'home' as const, value: prediction.edge.home, name: match.home.shortName },
        { key: 'draw' as const, value: prediction.edge.draw, name: 'the draw' },
        { key: 'away' as const, value: prediction.edge.away, name: match.away.shortName },
      ];
      const best = outcomes.reduce((a, b) => (b.value > a.value ? b : a));
      if (best.value <= 0) return null;
      return { match, prediction, best };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((a, b) => b.best.value - a.best.value);

  if (priced.length) {
    const top = priced[0];
    const ours = top.prediction.probabilities[top.best.key];
    return {
      kind: 'market',
      points: top.best.value * 100,
      label: `${top.match.home.shortName} v ${top.match.away.shortName}`,
      outcome: `We say ${pct(ours)} on ${top.best.name}, the market says ${pct(
        ours - top.best.value,
      )}`,
      href: matchHref(top.match),
      // Oldest on the left so the line climbs towards the biggest gap.
      series: priced.slice(0, 12).map((row) => row.best.value * 100).reverse(),
    };
  }

  const calls = matches
    .map((match) => {
      const prediction = predictions.get(match.id);
      if (!prediction) return null;
      const p = prediction.probabilities;
      const top = Math.max(p.home, p.draw, p.away);
      const name =
        top === p.home ? match.home.shortName : top === p.away ? match.away.shortName : 'the draw';
      return { match, top, name };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((a, b) => b.top - a.top);

  if (!calls.length) return null;
  const best = calls[0];
  return {
    kind: 'confidence',
    points: best.top * 100,
    label: `${best.match.home.shortName} v ${best.match.away.shortName}`,
    outcome: `${pct(best.top)} on ${best.name}. No bookmaker price to compare against yet.`,
    href: matchHref(best.match),
    series: calls.slice(0, 12).map((row) => row.top * 100).reverse(),
  };
}

/* ------------------------------------------------------------- triple row */

async function TripleRow() {
  const [fixtures, news] = await Promise.all([
    soft(() => upcomingMatches(7), [] as Match[], 'leagues strip fixtures'),
    soft(() => allNews(4), [], 'dashboard news'),
  ]);

  const predictions = fixtures.length
    ? await soft(
        () => predictMany(fixtures.slice(0, 40)),
        new Map<string, Prediction>(),
        'leagues strip predictions',
      )
    : new Map<string, Prediction>();

  const rows = await leagueReadings(fixtures, predictions);
  const seed = coachSeed(fixtures, predictions);

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <TopLeagues rows={rows} />

      <section className="panel flex flex-col p-4 sm:p-5">
        <header className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <IconNews className="h-[17px] w-[17px] text-neon" />
            <span className="text-[13.5px] font-semibold text-chalk">Latest Football News</span>
          </span>
          <Link
            href="/news"
            className="focus-ring group inline-flex shrink-0 items-center gap-1 rounded-md text-[12px] font-medium text-muted transition-colors hover:text-chalk"
          >
            View All
            <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </header>
        {news.length === 0 ? (
          <p className="mt-4 text-[12.5px] text-muted">The feeds are quiet right now.</p>
        ) : (
          <div className="mt-3 flex flex-col gap-1">
            <NewsFeature item={news[0]} />
            {news.slice(1, 3).map((item) => (
              <NewsRow key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      <section className="panel flex flex-col">
        <header className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
          <span className="flex items-center gap-2">
            <IconSpark className="h-[17px] w-[17px] text-neon" />
            <span className="text-[13.5px] font-semibold text-chalk">AI Coach</span>
          </span>
          <span className="chip !bg-white/[0.06] !text-[10.5px] uppercase tracking-wide !text-muted">
            Preview
          </span>
        </header>
        <CoachPanel seed={seed} />
      </section>
    </div>
  );
}

/** Strongest call per competition, with the competition's own badge. */
async function leagueReadings(
  fixtures: Match[],
  predictions: Map<string, Prediction>,
): Promise<LeagueReading[]> {
  const best = new Map<string, { value: number; pick: string; href: string }>();

  for (const match of fixtures) {
    const prediction = predictions.get(match.id);
    if (!prediction) continue;
    const { home, draw, away } = prediction.probabilities;
    const top = Math.max(home, draw, away);
    const pick = top === home ? match.home.shortName : top === away ? match.away.shortName : 'Draw';
    const current = best.get(match.leagueId);
    if (!current || top > current.value) {
      best.set(match.leagueId, { value: top, pick, href: matchHref(match) });
    }
  }

  const ranked = LEAGUES.filter((config) => best.has(config.id))
    .sort((a, b) => best.get(b.id)!.value - best.get(a.id)!.value)
    .slice(0, 5);

  const badges = await Promise.all(
    ranked.map((config) => soft(() => leagueBadge(config.id), undefined, `badge ${config.id}`)),
  );

  return ranked.map((config, index) => ({
    config,
    badge: badges[index],
    ...best.get(config.id)!,
  }));
}

/** Real figures for the coach to quote, so the preview never contradicts the
 *  model sitting above it. */
function coachSeed(fixtures: Match[], predictions: Map<string, Prediction>): CoachSeed | null {
  for (const match of fixtures) {
    const prediction = predictions.get(match.id);
    if (!prediction) continue;
    const p = prediction.probabilities;
    const leadsHome = p.home >= p.away;
    return {
      home: leadsHome ? match.home.shortName : match.away.shortName,
      away: leadsHome ? match.away.shortName : match.home.shortName,
      homePct: pct(leadsHome ? p.home : p.away),
      drawPct: pct(p.draw),
      awayPct: pct(leadsHome ? p.away : p.home),
      score: `${prediction.predictedScore.home}–${prediction.predictedScore.away}`,
      topFactor: prediction.factors.find((factor) => factor.key !== 'base')?.detail,
    };
  }
  return null;
}

/* ----------------------------------------------------------------- bottom */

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
  const refresh = live.length > 0;
  const shown = (live.length ? live : upcoming.length ? upcoming : finished).slice(0, 4);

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
        <CardHeader title="Strongest calls" />
        <Empty title="No upcoming fixtures" detail="Nothing scheduled in the next five days." />
      </Card>
    );
  }

  const predictions = await soft(() => predictMany(matches.slice(0, 40)), new Map(), 'predict many');
  const rows = matches
    .map((match) => ({ match, prediction: predictions.get(match.id) }))
    .filter((row): row is { match: Match; prediction: Prediction } => Boolean(row.prediction))
    .sort((a, b) => b.prediction.confidence - a.prediction.confidence)
    .slice(0, 6);

  return (
    <Card>
      <CardHeader title="Strongest calls" action="All predictions" actionHref="/predictions" />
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
  const table = await soft(() => standings('premier-league'), null, 'dashboard standings');
  const config = leagueConfig('premier-league');
  return (
    <Card>
      <CardHeader title={config?.shortName ?? 'Table'} action="All tables" actionHref="/leagues" />
      <div className="pb-2">
        <StandingsTable standings={table} limit={6} compact />
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------- tools row */

/** The three newer readouts, each with a live number from today's data so the
 *  card is a preview of the page rather than an advert for it. */
async function ToolsRow() {
  const [sim, table, fixtures] = await Promise.all([
    soft(() => seasonSimulation('premier-league'), null, 'home sim'),
    soft(() => standings('premier-league'), null, 'home sim standings'),
    soft(() => upcomingMatches(7), [] as Match[], 'home value fixtures'),
  ]);
  const pre = fixtures.filter((m) => m.state === 'pre').slice(0, 60);
  const predictions = pre.length
    ? await soft(() => predictMany(pre), new Map<string, Prediction>(), 'home value predictions')
    : new Map<string, Prediction>();
  const readings = pre
    .flatMap((m) => {
      const p = predictions.get(m.id);
      return p ? valueReadings(m, p) : [];
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);
  const teams = new Map((table?.groups.flatMap((g) => g.rows) ?? []).map((r) => [r.team.id, r.team]));
  const contenders = sim ? [...sim.teams].sort((a, b) => b.title - a.title).slice(0, 3) : [];
  const featured = pre.find((m) => predictions.has(m.id));

  const Tool = ({
    href,
    kicker,
    title,
    children,
    glow,
  }: {
    href: string;
    kicker: string;
    title: string;
    children: React.ReactNode;
    glow: string;
  }) => (
    <Link
      href={href}
      className="focus-ring group card relative flex flex-col overflow-hidden px-5 py-5 transition-colors hover:border-white/20 sm:px-6"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full blur-3xl transition-opacity group-hover:opacity-100"
        style={{ background: `radial-gradient(closest-side, ${glow}, transparent)`, opacity: 0.7 }}
      />
      <p className="section-kicker relative">
        <b>{kicker}</b>
      </p>
      <p className="display relative mt-2 text-[24px] text-chalk">{title}</p>
      <div className="relative mt-4 flex-1">{children}</div>
      <p className="relative mt-4 flex items-center gap-1 text-[12.5px] font-semibold text-silver">
        Open
        <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </p>
    </Link>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Tool href="/title-race" kicker="Season simulator" title="Who wins the league?" glow="rgba(28,223,51,0.22)">
        {contenders.length ? (
          <ul className="flex flex-col gap-2">
            {contenders.map((t, i) => {
              const team = teams.get(t.teamId);
              return (
                <li key={t.teamId} className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5">
                  <Crest src={team?.crest} alt={team?.shortName ?? t.teamId} size={20} />
                  <span className="relative h-[24px] overflow-hidden rounded-[8px] bg-white/[0.04]">
                    <span
                      className="absolute inset-y-0 left-0 origin-left animate-bar-in rounded-[8px]"
                      style={{ width: `${Math.max(2, t.title * 100)}%`, background: i === 0 ? 'rgba(28,223,51,0.5)' : 'rgba(255,255,255,0.15)' }}
                    />
                    <span className="absolute inset-0 flex items-center px-2 text-[12px] font-semibold text-chalk">
                      {team?.shortName ?? t.teamId}
                    </span>
                  </span>
                  <span className={`w-12 text-right text-[13px] font-semibold tabular ${i === 0 ? 'text-neon' : 'text-silver'}`}>
                    {chance(t.title)}
                  </span>
                </li>
              );
            })}
            <li className="mt-1 text-[11.5px] text-faint">Premier League title, from 10,000 simulated seasons</li>
          </ul>
        ) : (
          <p className="text-[13px] text-muted">Title, promotion-zone and relegation chances for every league we model.</p>
        )}
      </Tool>

      <Tool href="/value" kicker="Value finder" title="Model vs the odds" glow="rgba(125,211,252,0.18)">
        {readings.length ? (
          <ul className="flex flex-col gap-2">
            {readings.map((r) => (
              <li key={`${r.match.id}-${r.market}`} className="flex items-center justify-between gap-3 rounded-[12px] bg-white/[0.035] px-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-[12.5px] font-semibold text-chalk">{valueLabel(r.market, r.match)}</span>
                  <span className="block truncate text-[11px] text-faint">
                    {r.match.home.shortName} v {r.match.away.shortName} · {r.price.toFixed(2)}
                  </span>
                </span>
                <span className="shrink-0 text-[14px] font-semibold tabular text-chalk">
                  {r.value >= 0 ? '+' : ''}
                  {(r.value * 100).toFixed(0)}%
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-muted">Where the goals model and the bookmakers disagree most, with fair prices.</p>
        )}
      </Tool>

      <Tool
        href={featured ? `${matchHref(featured)}#builder` : '/predictions'}
        kicker="Bet builder"
        title="Combine any outcomes"
        glow="rgba(252,211,77,0.16)"
      >
        <div className="flex flex-wrap gap-1.5">
          {['Home win', '+', 'Over 2.5', '+', 'Both score'].map((t, i) =>
            t === '+' ? (
              <span key={i} className="self-center text-faint">+</span>
            ) : (
              <span key={i} className="rounded-[10px] border border-neon/40 bg-neon/[0.10] px-2.5 py-1.5 text-[12px] font-semibold text-chalk">
                {t}
              </span>
            ),
          )}
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          On every match page: stack results, goals, clean sheets and exact scores and see the real chance they all
          land together, with the fair price.
        </p>
      </Tool>
    </div>
  );
}
