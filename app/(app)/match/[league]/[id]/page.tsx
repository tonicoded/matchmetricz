import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { Card, CardHeader, LiveDot, SkeletonRows } from '@/components/ui';
import { LiveRefresh } from '@/components/LiveRefresh';
import { LivePanel } from '@/components/Probability';
import { NewsRow } from '@/components/NewsList';
import { PitchLineups } from '@/components/Pitch';
import { OddsBoardPanel } from '@/components/OddsBoard';
import { MatchHero } from '@/components/analysis/Hero';
import { Verdict } from '@/components/analysis/Verdict';
import { Waterfall } from '@/components/analysis/Waterfall';
import { GoalCount, ScoreMap } from '@/components/analysis/Goals';
import { MarketCompare } from '@/components/analysis/Market';
import { FormGuide, TaleOfTape, type TapeRow } from '@/components/analysis/Tape';
import { HeadToHead } from '@/components/analysis/HeadToHead';
import { Glossary } from '@/components/analysis/Glossary';
import { BetBuilder } from '@/components/analysis/BetBuilder';
import { XgDuel } from '@/components/analysis/Underlying';
import { AvailabilityPanel } from '@/components/analysis/Availability';
import { DeservedCard, MomentumChart, ShotMap, TeamStats, Timeline, WinProbabilityChart, XgRaceChart } from '@/components/analysis/MatchCentre';
import { matchFlow } from '@/lib/model/matchflow';
import { Section } from '@/components/analysis/parts';
import { SectionNav } from '@/components/analysis/client';
import { teamTones } from '@/components/analysis/tone';
import { isLeagueId, league as leagueConfig } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { leagueBadge, matchSummary, oddsBoard, scoreboard, standings } from '@/lib/providers/espn';
import { matchNews } from '@/lib/providers/news';
import { contextFor, predictForMatch } from '@/lib/model/engine';
import { formOf, headToHead, venueSplit } from '@/lib/model/features';
import { ratingOf } from '@/lib/model/elo';
import { scoreMatrix } from '@/lib/model/poisson';
import { BLEND } from '@/lib/model/blend';
import { history } from '@/lib/providers/history';
import { goalBreakdown } from '@/lib/explain';
import { alignGrid } from '@/lib/model/builder';
import { underlying } from '@/lib/model/xg';
import { premierLeagueAvailability } from '@/lib/providers/fpl';
import { JsonLd } from '@/components/JsonLd';
import {
  breadcrumbLd,
  idFromSegment,
  leaguePath,
  matchDescription,
  matchPath,
  matchTitle,
  SITE_NAME,
  sportsEventLd,
} from '@/lib/seo';
import type { Metadata } from 'next';
import type { LeagueId, Match, Prediction } from '@/lib/types';

// Every regeneration of this page re-runs the model (seconds of CPU on a
// serverless function), and Vercel bills that as Active CPU: a 15-second window
// meant a rebuild nearly every time someone visited. Live scores still move on
// their own: the browser asks again on a timer while a match is in progress
// (components/LiveRefresh), and gets a page at most this many seconds old.
export const revalidate = 120;

/** Seasons of league CSV read for the head-to-head list. A decade: enough for
 *  roughly twenty meetings between two settled clubs, and past that the sides
 *  share no players with the ones taking the field. */
const H2H_SEASONS = 10;
export const maxDuration = 60;

interface Params {
  params: { league: string; id: string };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  if (!isLeagueId(params.league)) return { title: 'Match' };
  const leagueId = params.league as LeagueId;
  const id = idFromSegment(params.id);
  const summary = await soft(() => matchSummary(leagueId, id), { match: null, h2h: [], form: {} }, 'metadata summary');
  const match = summary.match;
  if (!match) return { title: 'Match', robots: { index: false } };

  // The prediction is cached per league, so asking for it here costs nothing
  // the page itself does not already pay, and puts real numbers in the snippet.
  const prediction = await soft(
    async () => predictForMatch(await contextFor(leagueId), match, { market: summary.odds }),
    undefined,
    'metadata prediction',
  );
  const path = matchPath(match);
  const title = matchTitle(match);
  const description = matchDescription(match, prediction);
  const config = leagueConfig(leagueId);
  return {
    // Absolute: the template would push the most important words past the
    // point a results page cuts the title off.
    title: { absolute: title },
    description,
    keywords: [
      `${match.home.name} vs ${match.away.name}`,
      `${match.home.name} vs ${match.away.name} prediction`,
      `${match.home.shortName} ${match.away.shortName} prediction`,
      `${match.home.name} ${match.away.name} correct score`,
      `${config?.name ?? ''} predictions`,
    ],
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: 'article',
      siteName: SITE_NAME,
      publishedTime: prediction?.generatedAt,
      section: config?.name,
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

/** Pulls together everything the page needs in one pass, so the fit and the
 *  fixture are fetched once rather than per panel. */
async function loadMatch(leagueId: LeagueId, id: string) {
  const summary = await soft(
    () => matchSummary(leagueId, id),
    { match: null, h2h: [], form: {} as Record<string, never> },
    `summary ${id}`,
  );

  let match = summary.match;
  if (!match) {
    const day = await soft(() => scoreboard(leagueId), [] as Match[], `scoreboard ${leagueId}`);
    match = day.find((m) => m.id === id) ?? null;
  }
  if (!match) return null;

  const context = await contextFor(leagueId);
  const kickoff = new Date(match.kickoff);

  const prediction = predictForMatch(context, match, { market: summary.odds, kickoff });

  // Head to head is a *display*, so it gets its own, far deeper read of the
  // same free CSVs than the fit does. The table and the competition badge
  // come in alongside it, all cached and all optional.
  const [deep, table, badge] = await Promise.all([
    soft(() => history(leagueId, H2H_SEASONS), context.matches, `h2h history ${leagueId}`),
    soft(() => standings(leagueId), null, 'match standings'),
    soft(() => leagueBadge(leagueId), undefined, `badge ${leagueId}`),
  ]);
  const h2h = headToHead(deep, match.home.id, match.away.id, kickoff, Number.MAX_SAFE_INTEGER);
  const tableRows = table?.groups.flatMap((g) => g.rows) ?? [];

  // The grid the headline numbers were read from, rebuilt from the same
  // rates and the league's own low-score correction. Nothing new is modelled.
  const grid = scoreMatrix(prediction.expectedGoals.home, prediction.expectedGoals.away, context.fit.rho).grid;
  // The builder reads the same table, scaled so its home/draw/away agree
  // with the published numbers (which also carry the market).
  const builderGrid = alignGrid(grid, prediction.probabilities).map((row) => row.map((p) => Math.round(p * 1e6) / 1e6));

  return {
    match,
    prediction,
    h2h,
    espnH2h: summary.h2h,
    form: {
      home: formOf(context.matches, match.home.id, kickoff),
      away: formOf(context.matches, match.away.id, kickoff),
    },
    splits: {
      home: venueSplit(context.matches, match.home.id, 'home', kickoff),
      away: venueSplit(context.matches, match.away.id, 'away', kickoff),
    },
    elo: {
      home: context.elo.ratings.has(match.home.id) ? ratingOf(context.elo, match.home.id) : null,
      away: context.elo.ratings.has(match.away.id) ? ratingOf(context.elo, match.away.id) : null,
    },
    rows: {
      home: tableRows.find((r) => r.team.id === match!.home.id),
      away: tableRows.find((r) => r.team.id === match!.away.id),
    },
    badge,
    grid,
    builderGrid,
    xg: {
      home: underlying(context.matches, match.home.id, kickoff),
      away: underlying(context.matches, match.away.id, kickoff),
    },
    venue: summary.venue ?? match.venue,
    lineups: summary.lineups,
    centre: summary.centre,
  };
}

export default function MatchPage({ params }: Params) {
  if (!isLeagueId(params.league)) notFound();
  return (
    <Suspense fallback={<MatchSkeleton />}>
      <MatchDetail leagueId={params.league} id={idFromSegment(params.id)} />
    </Suspense>
  );
}

function MatchSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="skeleton h-[420px] !rounded-[28px]" />
      <div className="skeleton h-[380px] !rounded-[28px]" />
      <div className="skeleton h-[520px] !rounded-[24px]" />
    </div>
  );
}

const fixed = (digits: number) => (v: number) => v.toFixed(digits);
const ordinal = (n: number) => {
  const s = n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th';
  return `${n}${s}`;
};

async function MatchDetail({ leagueId, id }: { leagueId: LeagueId; id: string }) {
  const data = await loadMatch(leagueId, id);
  if (!data) notFound();

  const { match, prediction, h2h, espnH2h, form, splits, elo, rows, badge, grid, builderGrid, xg, venue, lineups, centre } = data;
  const flow =
    match.state !== 'pre' && centre && (centre.shots.length > 0 || centre.events.some((e) => e.score))
      ? matchFlow(centre, prediction, {
          finished: match.state === 'post',
          currentMinute: match.minute,
          finalScore: match.score,
        })
      : null;
  const config = leagueConfig(leagueId);
  const tones = teamTones(match.home, match.away);
  const breakdown = goalBreakdown(grid);
  const home = match.home.shortName;
  const away = match.away.shortName;

  const tape: TapeRow[] = [
    { label: 'League position', home: rows.home?.rank ?? null, away: rows.away?.rank ?? null, format: (v) => ordinal(v), better: 'low' },
    { label: 'Points', home: rows.home?.points ?? null, away: rows.away?.points ?? null, format: fixed(0), better: 'high' },
    {
      label: 'Elo strength',
      hint: 'A rating built from every result. The bar shows how often the stronger side would be expected to come out on top, ignoring home advantage.',
      home: elo.home === null ? null : Math.round(elo.home),
      away: elo.away === null ? null : Math.round(elo.away),
      format: fixed(0),
      better: 'elo',
    },
    {
      label: 'Form, pts per game',
      hint: 'Points per game over the last six league matches.',
      home: form.home.played ? form.home.pointsPerGame : null,
      away: form.away.played ? form.away.pointsPerGame : null,
      format: fixed(2),
      better: 'high',
    },
    {
      label: 'Home / away pts per game',
      hint: `${home} at home this season, against ${away} away from home.`,
      home: splits.home.played ? splits.home.pointsPerGame : null,
      away: splits.away.played ? splits.away.pointsPerGame : null,
      format: fixed(2),
      better: 'high',
    },
    {
      label: 'Scored per game',
      hint: `${home} at home, ${away} away.`,
      home: splits.home.played ? splits.home.goalsForPerGame : null,
      away: splits.away.played ? splits.away.goalsForPerGame : null,
      format: fixed(1),
      better: 'high',
    },
    {
      label: 'Conceded per game',
      hint: `${home} at home, ${away} away. Lower is better.`,
      home: splits.home.played ? splits.home.goalsAgainstPerGame : null,
      away: splits.away.played ? splits.away.goalsAgainstPerGame : null,
      format: fixed(1),
      better: 'low',
    },
    {
      label: 'Expected goals today',
      hint: 'What the model expects each side to score in this match.',
      home: prediction.expectedGoals.home,
      away: prediction.expectedGoals.away,
      format: fixed(2),
      better: 'high',
    },
  ];

  const showBuilder = match.state === 'pre';
  const showXg = Boolean(xg.home.season?.played || xg.away.season?.played);
  const showAvailability = leagueId === 'premier-league' && match.state !== 'post';
  // Chapters are numbered in the order they appear, whichever are shown.
  let chapter = 0;
  const next = () => String(++chapter).padStart(2, '0');

  const nav = [
    { id: 'verdict', label: 'Verdict' },
    ...(prediction.live ? [{ id: 'live', label: 'Live' }] : []),
    ...(flow ? [{ id: 'centre', label: 'Match centre' }] : []),
    { id: 'why', label: 'Why' },
    { id: 'goals', label: 'Scores & goals' },
    ...(showBuilder ? [{ id: 'builder', label: 'Bet builder' }] : []),
    { id: 'market', label: 'vs Market' },
    { id: 'teams', label: 'Teams' },
    ...(showXg ? [{ id: 'xg', label: 'xG' }] : []),
    ...(showAvailability ? [{ id: 'availability', label: 'Injuries' }] : []),
    { id: 'h2h', label: 'Head to head' },
    { id: 'lineups', label: 'Line-ups' },
    { id: 'news', label: 'News' },
    { id: 'glossary', label: 'How to read' },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* A match in progress has a score and a clock that both go stale. */}
      {match.state === 'live' && <LiveRefresh />}
      <JsonLd
        nodes={[
          sportsEventLd(match, { venue, prediction }),
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: config?.name ?? 'Competition', path: leaguePath(leagueId) },
            { name: `${match.home.name} vs ${match.away.name}`, path: matchPath(match) },
          ]),
        ]}
      />

      <MatchHero
        match={match}
        prediction={prediction}
        venue={venue}
        tones={tones}
        rows={rows}
        form={{ home: form.home.results, away: form.away.results }}
        leagueBadge={badge}
      />

      <SectionNav items={nav} />

      <div className="flex flex-col gap-14 sm:gap-16">
        <Verdict match={match} prediction={prediction} tones={tones} />

        {prediction.live && (
          <Section
            id="live"
            index="LIVE"
            kicker="In play"
            title="Reading the match as it happens"
            intro="The same model, told the score and the clock. Nothing is refitted: the goals still to come are expected at the same rates over the minutes that are left."
          >
            <Card className="!border-live/25">
              <CardHeader title="Live right now" meta={<LiveDot label={match.clock ?? `${prediction.live.minute}'`} />} />
              <LivePanel prediction={prediction} homeName={home} awayName={away} />
            </Card>
          </Section>
        )}

        {flow && centre && (
          <Section
            id="centre"
            index={match.state === 'live' ? 'LIVE' : 'FT'}
            kicker={match.state === 'live' ? 'Match centre · live' : 'Match centre'}
            title={match.state === 'live' ? 'How the match is unfolding' : 'How the match played out'}
            intro="Every shot, goal and card, turned into the chances each side created, the momentum of the game, and how the win probability moved minute by minute."
          >
            <div className="flex flex-col gap-5">
              <DeservedCard match={match} flow={flow} tones={tones} />
              <WinProbabilityChart match={match} flow={flow} events={centre.events} tones={tones} />
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 [&>*]:min-w-0">
                <XgRaceChart match={match} flow={flow} tones={tones} />
                <MomentumChart match={match} flow={flow} tones={tones} />
              </div>
              <ShotMap match={match} flow={flow} tones={tones} />
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:items-start [&>*]:min-w-0">
                <Timeline match={match} centre={centre} />
                <TeamStats match={match} stats={centre.stats} tones={tones} />
              </div>
            </div>
          </Section>
        )}

        <Section
          id="why"
          index={next()}
          kicker="The reasoning"
          title="How the model got here"
          intro={
            <>
              Start from a blank one-in-three, then add one input at a time. Each bar is how far that input
              moves <span className="text-chalk">{home}&rsquo;s</span> chance of winning, and the last row is
              the number at the top of the page.
            </>
          }
        >
          <Waterfall match={match} prediction={prediction} tones={tones} />
        </Section>

        <Section
          id="goals"
          index={next()}
          kicker="The scoreline"
          title="Scores & goals"
          intro="Every number on this page comes out of one table: the chance of every exact score. Here is that table, and what it says about goals."
        >
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <ScoreMap match={match} prediction={prediction} breakdown={breakdown} tones={tones} />
            <GoalCount match={match} prediction={prediction} breakdown={breakdown} tones={tones} />
          </div>
        </Section>

        {showBuilder && (
          <Section
            id="builder"
            index={next()}
            kicker="Combine outcomes"
            title="Bet builder"
            intro="Stack any outcomes together, like a win plus over 2.5 goals, and see the real chance they all happen in the same match. Outcomes that go together are not simply multiplied, because the score table already knows how they relate."
          >
            <BetBuilder grid={builderGrid} names={{ home, away }} tones={tones} />
          </Section>
        )}

        <Section
          id="market"
          index={next()}
          kicker="Second opinion"
          title="Model vs the bookmakers"
          intro="The bookmakers are the sharpest free forecast there is, so the model is checked against them and blended with them. This is where the two agree, and where they do not."
        >
          <div className="flex flex-col gap-5">
            <MarketCompare match={match} prediction={prediction} tones={tones} marketWeight={BLEND.marketWeight} />
            <Suspense fallback={<Card><SkeletonRows rows={3} height="h-12" /></Card>}>
              <OddsSection leagueId={leagueId} id={id} match={match} prediction={prediction} />
            </Suspense>
          </div>
        </Section>

        <Section
          id="teams"
          index={next()}
          kicker="Tale of the tape"
          title={`${home} v ${away}, on paper`}
          intro="The raw numbers behind the inputs above, side by side."
        >
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:items-start">
            <TaleOfTape match={match} rows={tape} tones={tones} />
            <FormGuide
              match={match}
              tones={tones}
              form={{
                home: { results: form.home.results, ppg: form.home.pointsPerGame, gf: form.home.goalsFor, ga: form.home.goalsAgainst },
                away: { results: form.away.results, ppg: form.away.pointsPerGame, gf: form.away.goalsFor, ga: form.away.goalsAgainst },
              }}
            />
          </div>
        </Section>

        {showXg && (
          <Section
            id="xg"
            index={next()}
            kicker="Underlying numbers"
            title="Chances, not just goals"
            intro="Expected goals (xG) measure the quality of the chances each side creates and gives away. When results run far ahead of the chances, or far behind, they tend to drift back."
          >
            <XgDuel match={match} tones={tones} home={xg.home} away={xg.away} />
          </Section>
        )}

        {showAvailability && (
          <Suspense fallback={<div className="skeleton h-[220px] !rounded-[24px]" />}>
            <Availability match={match} tones={tones} index={next()} />
          </Suspense>
        )}

        <Section id="h2h" index={next()} kicker="History" title="Head to head">
          <HeadToHead match={match} own={h2h} espn={espnH2h} tones={tones} />
        </Section>

        <Section
          id="lineups"
          index={next()}
          kicker="Team sheets"
          title="Line-ups"
          aside={
            lineups?.confirmed ? (
              <span className="chip !text-[11px]">{match.state === 'pre' ? 'Confirmed' : match.state === 'post' ? 'Final' : 'As it stands'}</span>
            ) : undefined
          }
        >
          <div className="card">
            <PitchLineups match={match} lineups={lineups} />
          </div>
        </Section>

        <Suspense fallback={null}>
          <RelatedNews leagueId={match.leagueId} home={match.home.name} away={match.away.name} index={next()} />
        </Suspense>

        <Section id="glossary" index="?" kicker="Glossary" title="How to read this page">
          <Glossary />
        </Section>
      </div>

      <p className="mt-2 text-[11.5px] leading-relaxed text-faint">
        {config?.name} · Model {prediction.modelVersion} · Generated{' '}
        <time dateTime={prediction.generatedAt} suppressHydrationWarning>
          {new Date(prediction.generatedAt).toLocaleString('en-GB')}
        </time>
        {prediction.frozen ? ' · Frozen at kick-off' : ''}. These are statistical estimates.
      </p>
    </div>
  );
}

/** Prices arrive from a different host to everything else on this page, so
 *  they stream in on their own rather than holding the prediction back. */
async function OddsSection({
  leagueId,
  id,
  match,
  prediction,
}: {
  leagueId: LeagueId;
  id: string;
  match: Match;
  prediction: Prediction;
}) {
  const board = await soft(
    () => oddsBoard(leagueId, id),
    { books: [], fetchedAt: new Date().toISOString() },
    `odds board ${id}`,
  );

  // Fall back to the single price the summary endpoint carries.
  const books = board.books.length ? board.books : prediction.market ? [prediction.market] : [];
  if (!books.length) return null;

  return (
    <Card>
      <CardHeader
        title="Every price on the board"
        meta={<span className="chip !text-[10.5px]">{books.length === 1 ? '1 price' : `${books.length} prices`}</span>}
      />
      <OddsBoardPanel board={{ books, fetchedAt: board.fetchedAt }} prediction={prediction} match={match} />
    </Card>
  );
}

async function Availability({ match, tones, index }: { match: Match; tones: ReturnType<typeof teamTones>; index: string }) {
  const all = await soft(() => premierLeagueAvailability(), null, 'fpl availability');
  if (!all) return null;
  return (
    <Section
      id="availability"
      index={index}
      kicker="Team news"
      title="Injuries & suspensions"
      intro="Every injured, doubtful and suspended player, with their chance of playing and how big a part of the side they usually are. Shown for context: absences are not yet a model input."
    >
      <AvailabilityPanel match={match} tones={tones} home={all.get(match.home.id)} away={all.get(match.away.id)} />
    </Section>
  );
}

async function RelatedNews({ leagueId, home, away, index }: { leagueId: LeagueId; home: string; away: string; index: string }) {
  const items = await soft(() => matchNews(leagueId, home, away, 6), [], 'match news');
  if (!items.length) return null;
  return (
    <Section id="news" index={index} kicker="Reading" title="Around this match">
      <div className="card grid gap-1 p-3 sm:p-4 lg:grid-cols-2">
        {items.map((item) => (
          <NewsRow key={item.id} item={item} />
        ))}
      </div>
    </Section>
  );
}
