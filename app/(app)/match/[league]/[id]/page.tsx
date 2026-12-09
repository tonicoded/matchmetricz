import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card, CardHeader, Crest, Empty, FormChips, LiveDot, PageHeader, SkeletonRows, pct } from '@/components/ui';
import { KickoffTime } from '@/components/MatchCard';
import { LivePanel, ProbabilityRing, RingLegend } from '@/components/Probability';
import { WhyPanel } from '@/components/WhyPanel';
import { ExpectedGoals, GoalMarkets, Scorelines } from '@/components/Scorelines';
import { NewsRow } from '@/components/NewsList';
import { PitchLineups } from '@/components/Pitch';
import { OddsBoardPanel } from '@/components/OddsBoard';
import { IconClock } from '@/components/icons';
import { isLeagueId, league as leagueConfig } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { matchSummary, oddsBoard, scoreboard, standings } from '@/lib/providers/espn';
import { matchNews } from '@/lib/providers/news';
import { contextFor, predictForMatch } from '@/lib/model/engine';
import { formOf, headToHead, venueSplit } from '@/lib/model/features';
import { displayName } from '@/lib/providers/names';
import type { LeagueId, Match, Prediction } from '@/lib/types';

export const revalidate = 60;
export const maxDuration = 60;

interface Params {
  params: { league: string; id: string };
}

export async function generateMetadata({ params }: Params) {
  if (!isLeagueId(params.league)) return { title: 'Match' };
  const summary = await soft(
    () => matchSummary(params.league as LeagueId, params.id),
    { match: null, h2h: [], form: {} },
    'metadata summary',
  );
  if (!summary.match) return { title: 'Match' };
  const title = `${summary.match.home.name} v ${summary.match.away.name}`;
  return {
    title,
    description: `Win, draw and loss probabilities, predicted scoreline and the reasoning behind ${title}.`,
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

  const h2h = headToHead(context.matches, match.home.id, match.away.id, kickoff);

  return {
    match,
    prediction,
    h2h,
    espnH2h: summary.h2h,
    form: {
      home: formOf(context.matches, match.home.id, kickoff),
      away: formOf(context.matches, match.away.id, kickoff),
      espn: summary.form,
    },
    splits: {
      home: venueSplit(context.matches, match.home.id, 'home', kickoff),
      away: venueSplit(context.matches, match.away.id, 'away', kickoff),
    },
    venue: summary.venue ?? match.venue,
    lineups: summary.lineups,
  };
}

export default function MatchPage({ params }: Params) {
  if (!isLeagueId(params.league)) notFound();
  return (
    <Suspense fallback={<MatchSkeleton />}>
      <MatchDetail leagueId={params.league} id={params.id} />
    </Suspense>
  );
}

function MatchSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="skeleton h-[190px] rounded-2xl" />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card><SkeletonRows rows={5} height="h-16" /></Card>
        <Card><SkeletonRows rows={4} height="h-16" /></Card>
      </div>
    </div>
  );
}

async function MatchDetail({ leagueId, id }: { leagueId: LeagueId; id: string }) {
  const data = await loadMatch(leagueId, id);
  if (!data) notFound();

  const { match, prediction, h2h, espnH2h, form, splits, venue, lineups } = data;
  const config = leagueConfig(leagueId);

  return (
    <div className="flex flex-col gap-5">
      <MatchHeader match={match} venue={venue} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {prediction.live && (
            <Card className="border-neon/25">
              <CardHeader
                title="Live right now"
                meta={<LiveDot label={match.clock ?? `${prediction.live.minute}'`} />}
              />
              <LivePanel
                prediction={prediction}
                homeName={match.home.shortName}
                awayName={match.away.shortName}
              />
            </Card>
          )}

          <Card>
            <CardHeader title={prediction.live ? 'The call before kick-off' : 'The prediction'} />
            <div className="px-5 pb-5 pt-4">
              {/* Ring and legend side by side: the ring carries the shape, the
                  legend carries the numbers. Stacked on a phone, where a ring
                  plus three rows will not fit across. */}
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-7">
                <ProbabilityRing
                  probabilities={prediction.probabilities}
                  homeName={match.home.shortName}
                  awayName={match.away.shortName}
                />
                <RingLegend
                  probabilities={prediction.probabilities}
                  homeName={match.home.shortName}
                  awayName={match.away.shortName}
                />
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
                <Figure label="Predicted score" value={`${prediction.predictedScore.home}–${prediction.predictedScore.away}`} />
                <Figure label="Expected goals" value={`${prediction.expectedGoals.home.toFixed(2)} – ${prediction.expectedGoals.away.toFixed(2)}`} />
                <Figure label="Confidence" value={pct(prediction.confidence)} />
              </div>

              {prediction.frozen && (
                <span className="chip mt-3.5">
                  <IconClock className="h-3.5 w-3.5" />
                  Frozen at kickoff
                </span>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Why this prediction" />
            <WhyPanel factors={prediction.factors} homeName={match.home.shortName} awayName={match.away.shortName} />
          </Card>

          <Card>
            <CardHeader
              title="Team sheets"
              meta={
                lineups?.confirmed ? (
                  <span className="chip !text-[10.5px]">
                    {match.state === 'pre' ? 'Confirmed' : 'As it stands'}
                  </span>
                ) : undefined
              }
            />
            <PitchLineups match={match} lineups={lineups} />
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader title="Likeliest scorelines" />
              <Scorelines prediction={prediction} />
            </Card>
            <Card>
              <CardHeader title="Goal markets" />
              <GoalMarkets prediction={prediction} />
            </Card>
          </div>

          <Suspense
            fallback={
              <Card>
                <CardHeader title="The bookmakers" />
                <SkeletonRows rows={3} height="h-12" />
              </Card>
            }
          >
            <OddsSection leagueId={leagueId} id={id} match={match} prediction={prediction} />
          </Suspense>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader title="Form" />
            <div className="flex flex-col gap-3 px-4 py-4 sm:px-5">
              <FormLine team={match.home} results={form.home.results} ppg={form.home.pointsPerGame} />
              <FormLine team={match.away} results={form.away.results} ppg={form.away.pointsPerGame} />
            </div>
            <hr className="rule" />
            <div className="px-4 py-3.5 sm:px-5">
              <p className="mb-2.5 text-[11px] uppercase tracking-wide text-faint">Home / away split</p>
              <SplitLine label={`${match.home.shortName} at home`} split={splits.home} />
              <SplitLine label={`${match.away.shortName} away`} split={splits.away} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Expected goals" />
            <ExpectedGoals prediction={prediction} homeName={match.home.shortName} awayName={match.away.shortName} />
          </Card>

          <Card>
            <CardHeader title="Head to head" />
            <H2H
              own={h2h}
              espn={espnH2h}
              homeId={match.home.id}
              homeName={match.home.shortName}
              awayName={match.away.shortName}
            />
          </Card>

          <Suspense fallback={<Card><SkeletonRows rows={3} height="h-14" /></Card>}>
            <RelatedNews home={match.home.name} away={match.away.name} />
          </Suspense>

          <Suspense fallback={<Card><SkeletonRows rows={3} height="h-10" /></Card>}>
            <TablePositions leagueId={leagueId} homeId={match.home.id} awayId={match.away.id} />
          </Suspense>
        </div>
      </div>

      <p className="text-[11.5px] leading-relaxed text-faint">
        {config?.name} · Model {prediction.modelVersion} · Generated{' '}
        <time dateTime={prediction.generatedAt} suppressHydrationWarning>
          {new Date(prediction.generatedAt).toLocaleString()}
        </time>
        . These are statistical estimates, not betting advice.
      </p>
    </div>
  );
}

/** Small label-over-value pair. Distinct from the shared `Stat`, which leads
 *  with a large display figure. */
function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="eyebrow truncate !text-[10px]">{label}</p>
      <p className="mt-1 truncate text-[14.5px] font-semibold tabular text-chalk">{value}</p>
    </div>
  );
}

function MatchHeader({ match, venue }: { match: Match; venue?: string }) {
  const config = leagueConfig(match.leagueId);
  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-forest/40 px-4 py-6 sm:px-7 sm:py-8">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[11.5px]">
        <Link href={`/leagues?league=${match.leagueId}`} className="flex items-center gap-1.5 font-medium text-muted hover:text-chalk">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: config?.accent }} />
          {config?.name}
        </Link>
        {match.state === 'live' ? (
          <LiveDot label={match.clock ?? 'Live'} />
        ) : (
          <span className="text-muted">
            <KickoffTime iso={match.kickoff} withDate />
          </span>
        )}
        {venue && <span className="text-faint">{venue}</span>}
      </div>

      <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8">
        <TeamBlock team={match.home} align="end" />
        <div className="shrink-0 text-center">
          {match.score ? (
            <p className="font-display text-[40px] font-extrabold italic leading-none tabular text-chalk sm:text-[54px]">
              {match.score.home}
              <span className="px-1.5 text-muted">–</span>
              {match.score.away}
            </p>
          ) : (
            <p className="font-display text-[26px] font-bold italic leading-none text-muted sm:text-[34px]">v</p>
          )}
          {match.statusDetail && match.state !== 'pre' && (
            <p className="mt-1.5 text-[11px] uppercase tracking-wide text-faint">{match.statusDetail}</p>
          )}
        </div>
        <TeamBlock team={match.away} align="start" />
      </div>
    </section>
  );
}

/** Home reads left-to-right into the score, away reads out of it, so the two
 *  sides bracket the centre instead of huddling against it. */
function TeamBlock({ team, align }: { team: Match['home']; align: 'start' | 'end' }) {
  const home = align === 'end';
  return (
    <div
      className={`flex min-w-0 flex-col items-center gap-2.5 sm:gap-5 ${
        home ? 'sm:flex-row sm:justify-start' : 'sm:flex-row-reverse sm:justify-start'
      }`}
    >
      <Crest src={team.crest} alt={team.shortName} size={58} />
      <p
        className={`min-w-0 text-center text-[14px] font-semibold leading-tight text-chalk sm:text-[21px] ${
          home ? 'sm:text-left' : 'sm:text-right'
        }`}
      >
        {team.name}
      </p>
    </div>
  );
}

function FormLine({ team, results, ppg }: { team: Match['home']; results: ('W' | 'D' | 'L')[]; ppg: number }) {
  return (
    <div className="flex items-center gap-3">
      <Crest src={team.crest} alt={team.shortName} size={22} />
      <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-silver">{team.shortName}</span>
      <FormChips results={results} />
      <span className="w-[54px] shrink-0 text-right text-[11.5px] tabular text-faint">{ppg.toFixed(2)} ppg</span>
    </div>
  );
}

function SplitLine({ label, split }: { label: string; split: { played: number; pointsPerGame: number; goalsForPerGame: number; goalsAgainstPerGame: number } }) {
  if (!split.played) {
    return <p className="py-1 text-[12px] text-faint">{label} — not enough matches yet</p>;
  }
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="min-w-0 truncate text-[12.5px] text-silver">{label}</span>
      <span className="shrink-0 text-[11.5px] tabular text-muted">
        {split.pointsPerGame.toFixed(2)} ppg · {split.goalsForPerGame.toFixed(1)}–{split.goalsAgainstPerGame.toFixed(1)} goals
      </span>
    </div>
  );
}

function H2H({
  own, espn, homeId, homeName, awayName,
}: {
  own: ReturnType<typeof headToHead>;
  espn: { date: string; homeName: string; awayName: string; homeGoals: number; awayGoals: number }[];
  homeId: string;
  homeName: string;
  awayName: string;
}) {
  const meetings = own.played
    ? own.meetings.map((m) => ({
        date: m.date,
        homeName: displayName(m.homeTeam),
        awayName: displayName(m.awayTeam),
        homeGoals: m.homeGoals,
        awayGoals: m.awayGoals,
        homeIsThisHome: m.homeTeam === homeId,
      }))
    : espn.map((m) => ({ ...m, homeIsThisHome: true }));

  if (!meetings.length) {
    return <Empty title="No recent meetings" detail="These two have not met in the history we hold." />;
  }

  return (
    <div>
      {own.played > 0 && (
        <div className="flex items-center gap-2 px-4 pt-3.5 sm:px-5">
          <Tally label={homeName} value={own.homeWins} tone="neon" />
          <Tally label="Draws" value={own.draws} tone="muted" />
          <Tally label={awayName} value={own.awayWins} tone="silver" />
        </div>
      )}
      <ul className="mt-1 divide-y divide-line">
        {meetings.slice(0, 8).map((meeting, index) => (
          <li key={`${meeting.date}-${index}`} className="flex items-center gap-3 px-4 py-2.5 text-[12.5px] sm:px-5">
            <time
              dateTime={meeting.date}
              suppressHydrationWarning
              className="w-[62px] shrink-0 tabular text-[11.5px] text-faint"
            >
              {meeting.date ? new Date(meeting.date).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) : '—'}
            </time>
            <span className="min-w-0 flex-1 truncate text-right text-silver">{meeting.homeName}</span>
            <span className="shrink-0 rounded-[7px] bg-white/[0.05] px-2 py-0.5 font-semibold tabular text-chalk">
              {meeting.homeGoals}–{meeting.awayGoals}
            </span>
            <span className="min-w-0 flex-1 truncate text-silver">{meeting.awayName}</span>
          </li>
        ))}
      </ul>
      <p className="border-t border-line px-4 py-2.5 text-[11px] leading-relaxed text-faint sm:px-5">
        Head to head is a small input on purpose: squads turn over, and older meetings are weighted
        down sharply.
      </p>
    </div>
  );
}

function Tally({ label, value, tone }: { label: string; value: number; tone: 'neon' | 'muted' | 'silver' }) {
  const color = { neon: 'text-neon', muted: 'text-muted', silver: 'text-silver' }[tone];
  return (
    <div className="flex-1 rounded-[11px] border border-line bg-white/[0.018] px-2.5 py-2 text-center">
      <p className={`font-display text-[21px] font-extrabold italic leading-none tabular ${color}`}>{value}</p>
      <p className="mt-0.5 truncate text-[10.5px] text-faint">{label}</p>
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

  // Fall back to the single price the summary endpoint carries, so the panel
  // still says something when the multi-book endpoint is empty.
  const books = board.books.length
    ? board.books
    : prediction.market
      ? [prediction.market]
      : [];
  if (!books.length) return null;

  return (
    <Card>
      <CardHeader
        title="The bookmakers"
        meta={<span className="chip !text-[10.5px]">{books.length === 1 ? '1 book' : `${books.length} books`}</span>}
      />
      <OddsBoardPanel
        board={{ books, fetchedAt: board.fetchedAt }}
        prediction={prediction}
        match={match}
      />
    </Card>
  );
}

async function RelatedNews({ home, away }: { home: string; away: string }) {
  const items = await soft(() => matchNews(home, away, 4), [], 'match news');
  if (!items.length) return null;
  return (
    <Card>
      <CardHeader title="Around this match" />
      <div className="flex flex-col gap-1 p-3 sm:p-4">
        {items.map((item) => (
          <NewsRow key={item.id} item={item} />
        ))}
      </div>
    </Card>
  );
}

async function TablePositions({ leagueId, homeId, awayId }: { leagueId: LeagueId; homeId: string; awayId: string }) {
  const table = await soft(() => standings(leagueId), null, 'match standings');
  const rows = table?.groups[0]?.rows ?? [];
  const relevant = rows.filter((row) => row.team.id === homeId || row.team.id === awayId);
  if (!relevant.length) return null;

  return (
    <Card>
      <CardHeader title="In the table" action="Full table" actionHref={`/leagues?league=${leagueId}`} />
      <div className="flex flex-col gap-2 px-4 py-4 sm:px-5">
        {relevant.map((row) => (
          <div key={row.team.id} className="flex items-center gap-3 text-[12.5px]">
            <span className="w-6 shrink-0 tabular text-faint">{row.rank}</span>
            <Crest src={row.team.crest} alt={row.team.shortName} size={20} />
            <span className="min-w-0 flex-1 truncate text-silver">{row.team.shortName}</span>
            <span className="shrink-0 tabular text-muted">{row.played} pl</span>
            <span className="w-8 shrink-0 text-right font-semibold tabular text-chalk">{row.points}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
