import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Crest, FormChips } from '@/components/ui';
import { matchHref, PredictionCard, KickoffTime } from '@/components/MatchCard';
import { JsonLd } from '@/components/JsonLd';
import { Hint, Kpi, Section } from '@/components/analysis/parts';
import { alpha, displayTone } from '@/components/analysis/tone';
import { chance } from '@/components/season/TitleRace';
import { league as leagueConfig } from '@/lib/config/leagues';
import { minimumFreshness, soft } from '@/lib/providers/http';
import { contextFor, predictMany, upcomingMatches } from '@/lib/model/engine';
import { seasonSimulation } from '@/lib/model/season';
import type { SeasonSimulation, SimTeam } from '@/lib/model/simulate';
import { luckLabel, underlying, type Underlying } from '@/lib/model/xg';
import { premierLeagueAvailability, type TeamAvailability } from '@/lib/providers/fpl';
import { displayName } from '@/lib/providers/names';
import { callOf } from '@/lib/explain';
import { absolute, breadcrumbLd, faqLd, leaguePath, SITE_NAME } from '@/lib/seo';
import { clubDirectory, findClub, teamPath, type ClubEntry } from '@/lib/teams';
import type { Match, Prediction, Team } from '@/lib/types';

export const revalidate = 21600;
export const maxDuration = 60;

interface Params {
  params: { slug: string };
}

// Rendered on first visit and cached; the sitemap lists every club.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  minimumFreshness(revalidate);
  const club = await soft(() => findClub(params.slug), null, `team meta ${params.slug}`);
  if (!club) return { title: 'Team' };
  const config = leagueConfig(club.leagueId)!;
  const name = club.team.name;
  const title = `${name} Predictions, Next Match & Title Odds`;
  const description = `${name} predictions for every upcoming match, ${config.name} title, top-${config.zones?.top ?? 4} and relegation chances from 10,000 simulated seasons, expected goals trend, form and fixture difficulty.`;
  const path = teamPath(club.team);
  return {
    title,
    description,
    keywords: [`${name} prediction`, `${name} next match`, `${name} odds`, `${name} xG`, `${name} fixtures`],
    alternates: { canonical: path },
    openGraph: { title: `${title} · ${SITE_NAME}`, description, url: path, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function TeamPage({ params }: Params) {
  // Fetches on this page may be as old as the page itself (lib/providers/http).
  minimumFreshness(revalidate);
  const club = await soft(() => findClub(params.slug), null, `team ${params.slug}`);
  if (!club) notFound();
  const config = leagueConfig(club.leagueId)!;

  return (
    <div className="flex flex-col gap-8">
      <nav aria-label="Breadcrumb" className="text-[12px] text-faint">
        <Link href="/" className="hover:text-chalk">Home</Link>
        <span className="px-1.5">/</span>
        <Link href={leaguePath(club.leagueId)} className="hover:text-chalk">{config.name}</Link>
        <span className="px-1.5">/</span>
        <span className="text-muted">{club.team.name}</span>
      </nav>

      <Suspense fallback={<div className="skeleton h-[260px] !rounded-[28px]" />}>
        <TeamBody club={club} />
      </Suspense>

      <Suspense fallback={null}>
        <LeagueClubs club={club} />
      </Suspense>
    </div>
  );
}

type Row = { match: Match; prediction: Prediction };

/** This club's chance of winning a fixture, and its side. */
function sideOf(match: Match, teamId: string): 'home' | 'away' {
  return match.home.id === teamId ? 'home' : 'away';
}

function difficulty(win: number): { label: string; color: string } {
  if (win >= 0.68) return { label: 'Should win', color: '#3ddc84' };
  if (win >= 0.52) return { label: 'Favourable', color: '#9be15d' };
  if (win >= 0.38) return { label: 'Even', color: '#e8d25a' };
  if (win >= 0.24) return { label: 'Hard', color: '#f2994a' };
  return { label: 'Very hard', color: '#ef5b5b' };
}

async function TeamBody({ club }: { club: ClubEntry }) {
  const config = leagueConfig(club.leagueId)!;
  const team = club.team;
  const now = new Date();

  const [fixtures, sim, context, availability, dir] = await Promise.all([
    soft(() => upcomingMatches(28), [] as Match[], 'team fixtures'),
    soft(() => seasonSimulation(club.leagueId), null, `team sim ${club.leagueId}`),
    soft(() => contextFor(club.leagueId), null, `team context ${club.leagueId}`),
    club.leagueId === 'premier-league'
      ? soft(() => premierLeagueAvailability(), null, 'team fpl')
      : Promise.resolve(null),
    soft(() => clubDirectory(), new Map<string, ClubEntry>(), 'team names'),
  ]);
  const short = new Map([...dir.values()].map((c) => [c.team.id, c.team.abbreviation || c.team.shortName]));

  const mine = fixtures.filter((m) => m.home.id === team.id || m.away.id === team.id).slice(0, 8);
  const predictions = mine.length
    ? await soft(() => predictMany(mine), new Map<string, Prediction>(), 'team predictions')
    : new Map<string, Prediction>();
  const rows: Row[] = mine
    .map((match) => ({ match, prediction: predictions.get(match.id) }))
    .filter((r): r is Row => Boolean(r.prediction));

  // The scoreboard carries club colours; the standings do not.
  const fromFixture = mine.map((m) => (m.home.id === team.id ? m.home : m.away))[0];
  const full: Team = { ...team, color: fromFixture?.color ?? team.color, crest: team.crest ?? fromFixture?.crest };
  const tone = displayTone(full.color, config.accent);

  const simTeam = sim?.teams.find((t) => t.teamId === team.id) ?? null;
  const xg = context ? underlying(context.matches, team.id, now, 10) : null;
  const absent = availability?.get(team.id) ?? null;
  const next = rows[0];
  const row = club.row;

  const faq = buildFaq(club, config.name, next, simTeam, sim);

  const sections = [
    ...(next ? [{ id: 'next', label: 'Next match' }] : []),
    ...(rows.length ? [{ id: 'fixtures', label: 'Fixtures' }] : []),
    ...(simTeam && sim ? [{ id: 'outlook', label: 'Season outlook' }] : []),
    ...(xg?.season?.played ? [{ id: 'xg', label: 'xG' }] : []),
    ...(absent ? [{ id: 'injuries', label: 'Injuries' }] : []),
    ...(faq.length ? [{ id: 'faq', label: 'Questions' }] : []),
  ];
  let n = 0;
  const idx = () => String(++n).padStart(2, '0');

  return (
    <>
      <JsonLd
        nodes={[
          {
            '@type': 'SportsTeam',
            '@id': `${absolute(teamPath(team))}#team`,
            name: team.name,
            sport: 'Football',
            url: absolute(teamPath(team)),
            ...(full.crest ? { logo: full.crest, image: full.crest } : {}),
            memberOf: { '@type': 'SportsOrganization', name: config.name, url: absolute(leaguePath(club.leagueId)) },
          },
          breadcrumbLd([
            { name: 'Home', path: '/' },
            { name: config.name, path: leaguePath(club.leagueId) },
            { name: team.name, path: teamPath(team) },
          ]),
          faq.length ? faqLd(faq) : null,
        ]}
      />

      <header className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0c110e] px-5 py-7 sm:px-8 sm:py-10">
        <span
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-28 h-96 w-96 rounded-full blur-3xl"
          style={{ background: `radial-gradient(closest-side, ${alpha(tone, 0.42)}, transparent)` }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -right-20 h-80 w-80 rounded-full blur-3xl"
          style={{ background: `radial-gradient(closest-side, ${config.accent}33, transparent)` }}
        />
        <div className="relative flex flex-wrap items-center gap-5 sm:gap-7">
          <span className="flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-[26px] border border-white/10 bg-black/30 sm:h-[112px] sm:w-[112px]">
            <Crest src={full.crest} alt={team.name} size={64} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="section-kicker">
              <b>{ordinal(row.rank)}</b>
              <span aria-hidden className="h-px w-6 bg-white/20" />
              <Link href={leaguePath(club.leagueId)} className="hover:text-chalk">{config.name}</Link>
            </p>
            <h1 className="display mt-2.5 text-[34px] leading-[1.02] text-chalk sm:text-[54px]">{team.name}</h1>
            <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] tabular text-silver">
              <span><b className="text-chalk">{row.points}</b> pts</span>
              <span>{row.wins}W {row.draws}D {row.losses}L</span>
              <span>GD <b className="text-chalk">{row.goalDifference > 0 ? '+' : ''}{row.goalDifference}</b></span>
              {row.form?.length ? <FormChips results={row.form} /> : null}
            </div>
          </div>
        </div>

        {simTeam && sim && (
          <div className="relative mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            <Kpi
              label="Title"
              value={chance(simTeam.title)}
              accent={simTeam.title >= 0.25}
              hint={`Share of 10,000 simulated seasons in which ${team.shortName} finish first.`}
            />
            <Kpi
              label={`Top ${sim.zones.top}`}
              value={chance(simTeam.top)}
              hint={`Share of simulated seasons finishing in the top ${sim.zones.top}.`}
            />
            <Kpi
              label="Relegation"
              value={chance(simTeam.relegation)}
              hint={`Share of simulated seasons finishing in the bottom ${sim.zones.relegation}.`}
            />
            <Kpi
              label="Projected points"
              value={Math.round(simTeam.expectedPoints)}
              note={`Likeliest finish: ${ordinal(likeliest(simTeam))}`}
            />
          </div>
        )}
      </header>

      {sections.length > 1 && (
        <nav aria-label="On this page" className="sticky top-[57px] z-20 -mx-1 flex gap-1.5 overflow-x-auto bg-ink/80 px-1 py-2 backdrop-blur-xl lg:top-[67px]">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="focus-ring pill shrink-0">{s.label}</a>
          ))}
        </nav>
      )}

      {next && (
        <Section
          id="next"
          index={idx()}
          kicker="Next match"
          title={`${next.match.home.shortName} vs ${next.match.away.shortName}`}
          intro={<NextIntro row={next} teamId={team.id} />}
        >
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-stretch">
            <PredictionCard match={next.match} prediction={next.prediction} />
            <NextSummary row={next} teamId={team.id} />
          </div>
        </Section>
      )}

      {rows.length > 0 && (
        <Section
          id="fixtures"
          index={idx()}
          kicker="Fixture difficulty"
          title="The road ahead"
          intro={`${team.shortName}'s chance of winning each of the next ${rows.length === 1 ? 'match' : `${rows.length} matches`}, from the same model as the match pages. Greener is easier.`}
        >
          <FixtureRun rows={rows} teamId={team.id} />
        </Section>
      )}

      {simTeam && sim && (
        <Section
          id="outlook"
          index={idx()}
          kicker="Season outlook"
          title="Where they finish"
          intro={`Every remaining ${config.shortName} fixture played out 10,000 times. Each bar is the share of those seasons ending in that position.`}
        >
          <PositionSpread team={simTeam} sim={sim} tone={tone} />
        </Section>
      )}

      {xg?.season && xg.season.played > 0 && (
        <Section
          id="xg"
          index={idx()}
          kicker="Underlying numbers"
          title="Chances made and given away"
          intro="Expected goals (xG) count the quality of chances, not just the ones that went in. Over a season it says more about a team than the table does."
        >
          <XgPanel u={xg} name={team.shortName} tone={tone} short={short} />
        </Section>
      )}

      {absent && (
        <Section
          id="injuries"
          index={idx()}
          kicker="Availability"
          title="Injuries & suspensions"
          intro="Who is missing or doubtful. Shown for context; the predictions do not adjust for absences."
        >
          <Absences a={absent} />
        </Section>
      )}

      {faq.length > 0 && (
        <Section id="faq" index={idx()} kicker="Quick answers" title={`${team.shortName} questions`}>
          <div className="grid gap-3 md:grid-cols-2">
            {faq.map((f) => (
              <div key={f.q} className="card px-5 py-4">
                <h3 className="text-[14px] font-semibold text-chalk">{f.q}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{f.a}</p>
              </div>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function likeliest(t: SimTeam): number {
  let best = 0;
  t.positions.forEach((p, i) => {
    if (p > t.positions[best]) best = i;
  });
  return best + 1;
}

function NextIntro({ row, teamId }: { row: Row; teamId: string }) {
  const side = sideOf(row.match, teamId);
  const venue = side === 'home' ? 'at home' : 'away';
  return (
    <>
      <KickoffTime iso={row.match.kickoff} withDate />, {venue} in the {leagueConfig(row.match.leagueId)?.name ?? 'cup'}.
    </>
  );
}

function NextSummary({ row, teamId }: { row: Row; teamId: string }) {
  const side = sideOf(row.match, teamId);
  const p = row.prediction.probabilities;
  const win = side === 'home' ? p.home : p.away;
  const lose = side === 'home' ? p.away : p.home;
  const d = difficulty(win);
  const opponent = side === 'home' ? row.match.away : row.match.home;
  const call = callOf(p);
  const verdict =
    call === 'draw' ? 'The model leans to a draw.' : (call === side ? 'They are the model’s pick.' : `${opponent.shortName} are the model’s pick.`);
  const s = row.prediction.predictedScore;
  return (
    <div className="card flex flex-col justify-between gap-5 px-5 py-5 sm:px-6">
      <div>
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
          <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
          {d.label}
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-silver">
          {verdict} Win {chance(win)}, draw {chance(p.draw)}, lose {chance(lose)}. Likeliest score{' '}
          <b className="whitespace-nowrap text-chalk">{s.home}&ndash;{s.away}</b>.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { k: 'Win', v: win, c: d.color },
          { k: 'Draw', v: p.draw, c: 'rgba(255,255,255,0.4)' },
          { k: 'Lose', v: lose, c: 'rgba(255,255,255,0.18)' },
        ].map((x) => (
          <div key={x.k} className="rounded-[14px] border border-white/[0.07] bg-white/[0.025] px-2 py-3">
            <p className="stat text-[24px] text-chalk">{chance(x.v)}</p>
            <div className="mx-auto mt-2 h-[4px] w-full rounded-full bg-white/[0.06]">
              <span className="block h-full rounded-full" style={{ width: `${x.v * 100}%`, background: x.c }} />
            </div>
            <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">{x.k}</p>
          </div>
        ))}
      </div>
      <Link href={matchHref(row.match)} className="focus-ring pill self-start">
        Full match analysis →
      </Link>
    </div>
  );
}

function FixtureRun({ rows, teamId }: { rows: Row[]; teamId: string }) {
  return (
    <div className="card overflow-hidden">
      <ul className="divide-y divide-white/[0.05]">
        {rows.map(({ match, prediction }) => {
          const side = sideOf(match, teamId);
          const p = prediction.probabilities;
          const win = side === 'home' ? p.home : p.away;
          const d = difficulty(win);
          const opponent = side === 'home' ? match.away : match.home;
          const comp = leagueConfig(match.leagueId);
          return (
            <li key={match.id}>
              <Link
                href={matchHref(match)}
                className="focus-ring grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03] sm:grid-cols-[92px_auto_minmax(0,1fr)_160px_auto] sm:px-6"
              >
                <span className="hidden text-[12px] tabular text-muted sm:block">
                  <KickoffTime iso={match.kickoff} withDate />
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-[11px] border border-white/10 bg-black/30">
                  <Crest src={opponent.crest} alt={opponent.shortName} size={22} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-semibold text-chalk">
                    {side === 'home' ? 'vs' : '@'} {opponent.shortName}
                  </span>
                  <span className="block truncate text-[11px] text-faint">
                    <span className="sm:hidden"><KickoffTime iso={match.kickoff} withDate /> · </span>
                    {comp?.shortName ?? ''} · {side === 'home' ? 'Home' : 'Away'}
                  </span>
                </span>
                <span className="hidden sm:block">
                  <span className="block h-[8px] rounded-full bg-white/[0.06]">
                    <span className="block h-full rounded-full" style={{ width: `${Math.max(3, win * 100)}%`, background: d.color }} />
                  </span>
                  <span className="mt-1 block text-[10.5px] font-semibold uppercase tracking-[0.06em]" style={{ color: d.color }}>
                    {d.label}
                  </span>
                </span>
                <span className="text-right">
                  <span className="stat block text-[18px] text-chalk">{chance(win)}</span>
                  <span className="block text-[10px] uppercase tracking-[0.06em] text-faint sm:hidden" style={{ color: d.color }}>{d.label}</span>
                  <span className="hidden text-[10px] uppercase tracking-[0.06em] text-faint sm:block">to win</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PositionSpread({ team, sim, tone }: { team: SimTeam; sim: SeasonSimulation; tone: string }) {
  const size = team.positions.length;
  const peak = Math.max(...team.positions, 0.01);
  const zoneOf = (pos: number) =>
    pos <= sim.zones.top ? 'top' : pos > size - sim.zones.relegation ? 'drop' : 'mid';
  const colorOf = (z: string) => (z === 'top' ? 'var(--neon)' : z === 'drop' ? '#ef5b5b' : tone);
  return (
    <div className="card px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex h-[190px] items-end gap-[3px] sm:gap-1.5" role="img" aria-label="Finishing position spread">
        {team.positions.map((share, i) => {
          const pos = i + 1;
          const z = zoneOf(pos);
          return (
            <div key={pos} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
              {share >= 0.04 && (
                <span className="mb-1 hidden text-center text-[10px] tabular text-silver sm:block">{Math.round(share * 100)}%</span>
              )}
              <span
                className="block origin-bottom animate-bar-in rounded-t-[5px]"
                style={{
                  height: `${Math.max(share > 0 ? 2 : 0, (share / peak) * 100)}%`,
                  background: colorOf(z),
                  opacity: share > 0 ? 0.35 + 0.65 * (share / peak) : 0,
                }}
                title={`${ordinal(pos)}: ${chance(share)}`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-[3px] border-t border-white/[0.07] pt-2 sm:gap-1.5">
        {team.positions.map((_, i) => (
          <span key={i} className="min-w-0 flex-1 text-center text-[9.5px] tabular text-faint sm:text-[11px]">{i + 1}</span>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[11.5px] text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-neon" /> Top {sim.zones.top}</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: '#ef5b5b' }} /> Bottom {sim.zones.relegation}</span>
        <span className="tabular">Average finish {team.expectedRank.toFixed(1)} · {sim.remaining} league fixtures left in the season</span>
      </div>
    </div>
  );
}

function XgPanel({ u, name, tone, short }: { u: Underlying; name: string; tone: string; short: Map<string, string> }) {
  const row = u.season!;
  const luck = luckLabel(row);
  const per = (v: number) => (v / row.played).toFixed(2);
  const peak = Math.max(1.5, ...u.recent.flatMap((m) => [m.xgFor, m.xgAgainst]));
  const delta = row.points - row.expectedPoints;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
      <div className="grid min-w-0 grid-cols-2 gap-2.5">
        <Kpi label="xG for / game" value={per(row.xgFor)} note={`${per(row.goalsFor)} actual goals`} />
        <Kpi label="xG against / game" value={per(row.xgAgainst)} note={`${per(row.goalsAgainst)} actual conceded`} />
        <Kpi
          label="Points vs xPts"
          value={`${row.points} / ${row.expectedPoints.toFixed(0)}`}
          note={`${delta >= 0 ? '+' : ''}${delta.toFixed(1)} against the chances`}
          hint="Expected points: what the chances in each match would usually be worth, scored 3/1/0."
        />
        <div className="min-w-0 rounded-[16px] border border-white/[0.07] bg-white/[0.025] px-4 py-3.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-faint sm:text-[11px]">Reading</p>
          <p
            className={`mt-2 text-[15px] font-semibold leading-snug ${
              luck.tone === 'up' ? 'text-amber-300' : luck.tone === 'down' ? 'text-sky-300' : 'text-chalk'
            }`}
          >
            {luck.label}
          </p>
          <p className="mt-1.5 text-[11.5px] leading-snug text-muted">Over {row.played} league games</p>
        </div>
      </div>

      <div className="card min-w-0 px-4 py-5 sm:px-6">
        <p className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
          <span>Recent league games</span>
          <span className="flex items-center gap-3 normal-case tracking-normal">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: tone }} /> xG for</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-white/30" /> xG against</span>
          </span>
        </p>
        <div className="mt-4 flex h-[170px] items-end gap-1.5 sm:gap-3">
          {u.recent.map((m, i) => {
            const res = m.goalsFor > m.goalsAgainst ? 'W' : m.goalsFor < m.goalsAgainst ? 'L' : 'D';
            return (
              <div key={i} className={`h-full min-w-0 flex-1 flex-col justify-end ${i < u.recent.length - 6 ? 'hidden sm:flex' : 'flex'}`} title={`${m.venue === 'H' ? 'vs' : '@'} ${displayName(m.opponent)}: ${m.goalsFor}-${m.goalsAgainst}, xG ${m.xgFor.toFixed(2)}-${m.xgAgainst.toFixed(2)}`}>
                <div className="flex h-full items-end justify-center gap-[2px]">
                  <span className="w-1/2 max-w-[16px] origin-bottom animate-bar-in rounded-t-[4px]" style={{ height: `${(m.xgFor / peak) * 100}%`, background: tone }} />
                  <span className="w-1/2 max-w-[16px] origin-bottom animate-bar-in rounded-t-[4px] bg-white/30" style={{ height: `${(m.xgAgainst / peak) * 100}%` }} />
                </div>
                <span
                  className={`mt-2 block rounded-[5px] py-0.5 text-center text-[10px] font-bold tabular ${
                    res === 'W' ? 'bg-chalk text-[#080a09]' : res === 'D' ? 'bg-white/[0.10] text-silver' : 'bg-white/[0.04] text-faint'
                  }`}
                >
                  {m.goalsFor}-{m.goalsAgainst}
                </span>
                <span className="mt-1 block truncate text-center text-[9.5px] text-faint">
                  {m.venue === 'H' ? '' : '@'}{short.get(m.opponent) ?? shortOpp(m.opponent)}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-[11.5px] leading-relaxed text-muted">
          {name}&rsquo;s chances (coloured) against the opponent&rsquo;s, with the final score underneath.
          <Hint>Shown for context. The predictions on this site do not use xG yet: one season of data is not enough to prove it makes them better.</Hint>
        </p>
      </div>
    </div>
  );
}

function shortOpp(id: string): string {
  const n = displayName(id);
  return n.length > 9 ? n.slice(0, 3).toUpperCase() : n;
}

function Absences({ a }: { a: TeamAvailability }) {
  if (!a.players.length) {
    return <div className="card px-5 py-6 text-[13px] text-muted">No injuries, suspensions or doubts reported.</div>;
  }
  const tag = {
    injured: 'bg-loss/[0.14] text-loss',
    suspended: 'bg-loss/[0.14] text-loss',
    unavailable: 'bg-white/[0.08] text-silver',
    doubtful: 'bg-amber-400/[0.12] text-amber-300',
  } as const;
  return (
    <div className="card overflow-hidden">
      <p className="border-b border-line px-5 py-3.5 text-[12px] tabular text-muted sm:px-6">
        Missing: {Math.round(a.missingInvolvement * 100)}% of the squad&rsquo;s season xG + xA
      </p>
      <ul className="grid divide-y divide-white/[0.05] md:grid-cols-2 md:divide-y-0">
        {a.players.map((p) => (
          <li key={p.name} className="grid grid-cols-[1fr_auto] items-center gap-3 border-white/[0.05] px-5 py-3 sm:px-6 md:border-b">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[13.5px] font-semibold text-chalk">
                <span className="truncate">{p.name}</span>
                <span className="text-[10.5px] text-faint">{p.position}</span>
              </p>
              <p className="mt-0.5 truncate text-[12px] text-muted">{p.news || p.status}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold capitalize ${tag[p.status]}`}>{p.status}</span>
              {p.chance !== null && <span className="text-[11px] tabular text-muted">{p.chance}% to play</span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function buildFaq(
  club: ClubEntry,
  leagueName: string,
  next: Row | undefined,
  t: SimTeam | null,
  sim: SeasonSimulation | null,
): { q: string; a: string }[] {
  const name = club.team.name;
  const out: { q: string; a: string }[] = [];
  if (next) {
    const side = sideOf(next.match, club.team.id);
    const opp = side === 'home' ? next.match.away.name : next.match.home.name;
    const p = next.prediction.probabilities;
    const win = side === 'home' ? p.home : p.away;
    const date = new Date(next.match.kickoff).toLocaleDateString('en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/London',
    });
    out.push({
      q: `Who do ${name} play next?`,
      a: `${name} play ${opp} ${side === 'home' ? 'at home' : 'away'} on ${date}. The model gives ${name} a ${chance(win)} chance of winning, with a draw at ${chance(p.draw)}.`,
    });
  }
  out.push({
    q: `Where are ${name} in the ${leagueName} table?`,
    a: `${name} are ${ordinal(club.row.rank)} of ${club.teams} with ${club.row.points} points from ${club.row.played} games (${club.row.wins} wins, ${club.row.draws} draws, ${club.row.losses} defeats).`,
  });
  if (t && sim) {
    out.push({
      q: `Can ${name} win the ${leagueName}?`,
      a: `In 10,000 simulations of the rest of the season, ${name} win the title in ${chance(t.title)} of them and finish in the top ${sim.zones.top} in ${chance(t.top)}. The model projects about ${Math.round(t.expectedPoints)} points.`,
    });
    out.push({
      q: `Will ${name} be relegated?`,
      a: `${name} finish in the bottom ${sim.zones.relegation} in ${chance(t.relegation)} of the simulated seasons. Their likeliest final position is ${ordinal(likeliest(t))}.`,
    });
  }
  return out;
}

/** The rest of the league, for crawling and for hopping between clubs. */
async function LeagueClubs({ club }: { club: ClubEntry }) {
  const dir = await soft(() => clubDirectory(), new Map<string, ClubEntry>(), 'team directory');
  const peers = [...dir.values()].filter((c) => c.leagueId === club.leagueId && c.slug !== club.slug);
  if (!peers.length) return null;
  peers.sort((a, b) => a.row.rank - b.row.rank);
  return (
    <nav aria-label={`Other ${leagueConfig(club.leagueId)?.name} clubs`} className="flex flex-wrap gap-2">
      {peers.map((c) => (
        <Link key={c.slug} href={teamPath(c.team)} className="focus-ring pill">
          <Crest src={c.team.crest} alt={c.team.shortName} size={16} />
          {c.team.shortName}
        </Link>
      ))}
    </nav>
  );
}
