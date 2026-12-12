import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Card, CardHeader, Crest, Empty, SkeletonRows } from '@/components/ui';
import { PredictionCard } from '@/components/MatchCard';
import { StandingsTable } from '@/components/StandingsTable';
import { JsonLd } from '@/components/JsonLd';
import { LEAGUES, isLeagueId, league as leagueConfig } from '@/lib/config/leagues';
import { minimumFreshness, soft } from '@/lib/providers/http';
import { leagueBadge, standings } from '@/lib/providers/espn';
import { predictMany, upcomingMatches } from '@/lib/model/engine';
import { leagueXgTable, seasonSimulation } from '@/lib/model/season';
import type { SeasonSimulation } from '@/lib/model/simulate';
import type { XgRow } from '@/lib/model/xg';
import { chance, SimulationTable, TitleContenders, type TeamLookup } from '@/components/season/TitleRace';
import { XgLeagueTable } from '@/components/season/XgTable';
import { callOf, outcomeName, tierOf } from '@/lib/explain';
import { breadcrumbLd, faqLd, itemListLd, LEAGUE_KEYWORDS, leaguePath, SITE_NAME } from '@/lib/seo';
import type { LeagueId, Match, Prediction, Standings } from '@/lib/types';

export const revalidate = 3600;
export const maxDuration = 60;

interface Params {
  params: { league: string };
}

export function generateStaticParams() {
  return LEAGUES.map((l) => ({ league: l.id }));
}

export function generateMetadata({ params }: Params): Metadata {
  const config = leagueConfig(params.league);
  if (!config) return { title: 'Competition' };
  const title = `${config.name} Predictions, Title Odds & xG Table`;
  const description = `${config.name} predictions for every upcoming fixture, title and relegation chances from 10,000 simulated seasons, and the expected goals table. Win, draw and loss chances, likeliest scores, over/under and both teams to score. Every number explained.`;
  return {
    title,
    description,
    keywords: LEAGUE_KEYWORDS[config.id],
    alternates: { canonical: leaguePath(config.id) },
    openGraph: { title: `${title} · ${SITE_NAME}`, description, url: leaguePath(config.id), type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default function LeaguePage({ params }: Params) {
  // Fetches on this page may be as old as the page itself (lib/providers/http).
  minimumFreshness(revalidate);
  if (!isLeagueId(params.league)) notFound();
  const config = leagueConfig(params.league)!;

  return (
    <div className="flex flex-col gap-8">
      <nav aria-label="Breadcrumb" className="text-[12px] text-faint">
        <Link href="/" className="hover:text-chalk">Home</Link>
        <span className="px-1.5">/</span>
        <Link href="/leagues" className="hover:text-chalk">Competitions</Link>
        <span className="px-1.5">/</span>
        <span className="text-muted">{config.name}</span>
      </nav>

      <Suspense fallback={<div className="skeleton h-[220px] !rounded-[28px]" />}>
        <LeagueBody leagueId={config.id} />
      </Suspense>

      <nav aria-label="Other competitions" className="flex flex-wrap gap-2">
        {LEAGUES.filter((l) => l.id !== config.id).map((l) => (
          <Link key={l.id} href={leaguePath(l.id)} className="focus-ring pill">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: l.accent }} />
            {l.name} predictions
          </Link>
        ))}
      </nav>
    </div>
  );
}

async function LeagueBody({ leagueId }: { leagueId: LeagueId }) {
  const config = leagueConfig(leagueId)!;
  const [fixtures, table, badge, sim, xg] = await Promise.all([
    soft(() => upcomingMatches(14, [leagueId]), [] as Match[], `league fixtures ${leagueId}`),
    soft(() => standings(leagueId), null, `league standings ${leagueId}`),
    soft(() => leagueBadge(leagueId), undefined, `league badge ${leagueId}`),
    soft(() => seasonSimulation(leagueId), null, `season sim ${leagueId}`),
    soft(() => leagueXgTable(leagueId), [] as XgRow[], `xg table ${leagueId}`),
  ]);
  const teams: TeamLookup = new Map(
    (table?.groups.flatMap((g) => g.rows) ?? []).map((r) => [r.team.id, r.team]),
  );
  const predictions = fixtures.length
    ? await soft(() => predictMany(fixtures), new Map<string, Prediction>(), 'league predictions')
    : new Map<string, Prediction>();
  const rows = fixtures
    .map((match) => ({ match, prediction: predictions.get(match.id) }))
    .filter((row): row is { match: Match; prediction: Prediction } => Boolean(row.prediction));

  const faq = buildFaq(config.name, config.shortName, table, rows, sim, teams);

  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: 'Competitions', path: '/leagues' },
            { name: config.name, path: leaguePath(leagueId) },
          ]),
          rows.length ? itemListLd(`${config.name} predictions`, rows.map((r) => r.match)) : null,
          faq.length ? faqLd(faq) : null,
        ]}
      />

      <header className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0c110e] px-5 py-8 sm:px-8 sm:py-10">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full blur-3xl"
          style={{ background: `radial-gradient(closest-side, ${config.accent}55, transparent)` }}
        />
        <div className="relative flex flex-wrap items-center gap-5">
          {badge && (
            <span className="flex h-[76px] w-[76px] items-center justify-center rounded-[22px] border border-white/10 bg-black/30">
              <Crest src={badge} alt={config.name} size={50} />
            </span>
          )}
          <div className="min-w-0">
            <p className="section-kicker">
              <b>{config.country}</b>
              <span aria-hidden className="h-px w-6 bg-white/20" />
              {rows.length} fixtures modelled
            </p>
            <h1 className="display mt-2.5 text-[32px] text-chalk sm:text-[48px]">
              {config.name} predictions
            </h1>
          </div>
        </div>
        <p className="relative mt-5 max-w-[70ch] text-[14px] leading-relaxed text-silver">
          Win, draw and loss chances for every {config.name} fixture in the next two weeks, from a
          goals model fitted on five seasons of results, Elo ratings, recent form and the
          bookmakers&rsquo; prices. Open any match for the likeliest score, over/under and both teams to
          score, and a step-by-step breakdown of why the model says what it says.
        </p>
      </header>

      <nav aria-label="On this page" className="sticky top-[57px] z-20 -mx-1 flex gap-1.5 overflow-x-auto bg-ink/80 px-1 py-2 backdrop-blur-xl lg:top-[67px]">
        {[
          { id: 'fixtures', label: 'Fixtures' },
          ...(sim ? [{ id: 'title-race', label: 'Title race' }] : []),
          ...(xg.length ? [{ id: 'xg-table', label: 'xG table' }] : []),
          { id: 'table', label: 'Table' },
          ...(faq.length ? [{ id: 'faq', label: 'Questions' }] : []),
        ].map((item) => (
          <a key={item.id} href={`#${item.id}`} className="section-tab shrink-0">
            {item.label}
          </a>
        ))}
      </nav>

      <section aria-labelledby="fixtures" className="scroll-mt-[120px]">
        <h2 id="fixtures" className="display mb-4 text-[26px] text-chalk sm:text-[32px]">
          Upcoming {config.shortName} fixtures
        </h2>
        {rows.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {rows.map(({ match, prediction }) => (
              <PredictionCard key={match.id} match={match} prediction={prediction} />
            ))}
          </div>
        ) : (
          <Card>
            <Empty title="No fixtures in the next two weeks" detail="Predictions appear here as soon as the next round is scheduled." />
          </Card>
        )}
      </section>

      {sim && (
        <section aria-labelledby="title-race" className="scroll-mt-[120px]">
          <p className="section-kicker">
            <b>Season simulator</b>
            <span aria-hidden className="h-px w-6 bg-white/20" />
            {sim.runs.toLocaleString('en-GB')} seasons played out
          </p>
          <h2 id="title-race" className="display mb-2 mt-2.5 text-[26px] text-chalk sm:text-[32px]">
            {config.shortName} title race &amp; relegation odds
          </h2>
          <p className="mb-5 max-w-[70ch] text-[13.5px] leading-relaxed text-muted">
            The model plays every remaining fixture {sim.runs.toLocaleString('en-GB')} times, drawing each score from
            its own prediction for that match, and counts where every club finishes. {sim.roundsLeft} rounds to go.
          </p>
          <div className="flex flex-col gap-4">
            <TitleContenders sim={sim} teams={teams} accent={config.accent} />
            <SimulationTable sim={sim} teams={teams} />
          </div>
        </section>
      )}

      {xg.length > 0 && (
        <section aria-labelledby="xg-table" className="scroll-mt-[120px]">
          <p className="section-kicker">
            <b>Underlying numbers</b>
          </p>
          <h2 id="xg-table" className="display mb-2 mt-2.5 text-[26px] text-chalk sm:text-[32px]">
            {config.shortName} xG table
          </h2>
          <p className="mb-5 max-w-[70ch] text-[13.5px] leading-relaxed text-muted">
            The league ordered by the quality of chances each club creates and gives away, rather than by results.
            Clubs far above their expected points have been lucky or clinical; clubs far below, the opposite.
          </p>
          <XgLeagueTable rows={xg} teams={teams} />
        </section>
      )}

      <section aria-labelledby="table" className="scroll-mt-[120px]">
        <h2 id="table" className="display mb-4 text-[26px] text-chalk sm:text-[32px]">
          {config.shortName} table
        </h2>
        <Suspense fallback={<Card><SkeletonRows rows={10} height="h-9" /></Card>}>
          <TableCard table={table} name={config.name} />
        </Suspense>
      </section>

      {faq.length > 0 && (
        <section aria-labelledby="faq" className="scroll-mt-[120px]">
          <h2 id="faq" className="display mb-4 text-[26px] text-chalk sm:text-[32px]">
            {config.shortName} questions
          </h2>
          <div className="card divide-y divide-white/[0.06]">
            {faq.map((entry) => (
              <details key={entry.q} className="group px-5 py-4 sm:px-6" open>
                <summary className="cursor-pointer list-none text-[14.5px] font-semibold text-chalk">
                  {entry.q}
                </summary>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{entry.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function TableCard({ table, name }: { table: Standings | null; name: string }) {
  if (!table) {
    return (
      <Card>
        <CardHeader title={name} />
        <Empty
          title="No table for this competition right now"
          detail="A knockout round or a between-seasons gap can leave the source without a table."
        />
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {table.groups.map((group) => (
        <Card key={group.name}>
          {table.groups.length > 1 && <CardHeader title={group.name} />}
          <div className="pb-2 pt-1">
            <StandingsTable standings={{ ...table, groups: [group] }} />
          </div>
        </Card>
      ))}
    </div>
  );
}

/** Questions people actually type, answered from live data. A question with
 *  no data behind it today is left out rather than answered vaguely. */
function buildFaq(
  name: string,
  short: string,
  table: Standings | null,
  rows: { match: Match; prediction: Prediction }[],
  sim: SeasonSimulation | null,
  teams: TeamLookup,
): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = [];
  const named = (id: string) => teams.get(id)?.name ?? id;
  if (sim) {
    const byTitle = [...sim.teams].sort((a, b) => b.title - a.title);
    const [fav, second] = byTitle;
    out.push({
      q: `Who will win the ${name}?`,
      a: `${named(fav.teamId)} are favourites: they win the title in ${chance(fav.title)} of ${sim.runs.toLocaleString('en-GB')} simulated seasons, ahead of ${named(second.teamId)} at ${chance(second.title)}, with a projected ${Math.round(fav.expectedPoints)} points.`,
    });
    if (sim.zones.relegation > 0) {
      const down = [...sim.teams].sort((a, b) => b.relegation - a.relegation).slice(0, sim.zones.relegation);
      out.push({
        q: `Who will finish in the bottom ${sim.zones.relegation} of the ${name}?`,
        a: `Most likely ${down.map((t) => `${named(t.teamId)} (${chance(t.relegation)})`).join(', ')}, based on ${sim.runs.toLocaleString('en-GB')} simulations of the remaining ${sim.remaining} fixtures.`,
      });
    }
  }
  const group = table?.groups[0]?.rows ?? [];
  if (group.length >= 2) {
    const [first, second] = group;
    const gap = first.points - second.points;
    out.push({
      q: `Who is top of the ${name}?`,
      a: `${first.team.name} lead the ${short} with ${first.points} points from ${first.played} games, ${
        gap === 0 ? `level on points with ${second.team.name}` : `${gap} point${gap === 1 ? '' : 's'} clear of ${second.team.name}`
      }.`,
    });
  }

  if (rows.length) {
    const strongest = rows
      .slice()
      .sort((a, b) => Math.max(b.prediction.probabilities.home, b.prediction.probabilities.away) - Math.max(a.prediction.probabilities.home, a.prediction.probabilities.away))[0];
    const p = strongest.prediction.probabilities;
    const call = callOf(p);
    const names = { home: strongest.match.home.name, away: strongest.match.away.name };
    out.push({
      q: `What is the most confident ${short} prediction this week?`,
      a: `${strongest.match.home.name} vs ${strongest.match.away.name}: the model makes ${
        call === 'draw' ? 'the draw' : outcomeName(call, names)
      } a ${tierOf(p).label.toLowerCase()} at ${Math.round(p[call] * 100)}%, with a likeliest score of ${strongest.prediction.predictedScore.home}-${strongest.prediction.predictedScore.away}.`,
    });

    const goals = rows.slice().sort((a, b) => b.prediction.over25 - a.prediction.over25)[0];
    out.push({
      q: `Which ${short} match is expected to have the most goals?`,
      a: `${goals.match.home.name} vs ${goals.match.away.name}, with ${(goals.prediction.expectedGoals.home + goals.prediction.expectedGoals.away).toFixed(1)} expected goals and a ${Math.round(goals.prediction.over25 * 100)}% chance of over 2.5.`,
    });
  }

  out.push({
    q: `How are these ${short} predictions made?`,
    a: `A Dixon-Coles goals model fitted on five seasons of league results gives each side an attack and defence strength. Elo ratings, recent form, home and away records, head to head, rest and table position adjust it, and bookmaker prices are blended in with their margin removed. Every match page shows how much each input moved the number.`,
  });
  return out;
}
