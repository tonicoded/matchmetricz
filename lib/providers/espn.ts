/** ESPN's public site API.
 *
 *  Unofficial and undocumented: it can change shape without notice, so every
 *  response is parsed defensively and the module exposes only our own types.
 *  Swapping this file out must not require touching a single component. */

import { z } from 'zod';
import type { FormEntry, LineupPlayer, Lineups, Match, MatchState, MarketOdds, NewsItem, StandingRow, Standings, Team, TeamLineup } from '../types';
import type { LeagueId } from '../types';
import { requireLeague, leagueByEspn } from '../config/leagues';
import { fetchJson, soft } from './http';
import { teamKey, displayName } from './names';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const CORE = 'https://site.api.espn.com/apis/v2/sports/soccer';

/* ------------------------------------------------------------------ schemas */

const TeamSchema = z
  .object({
    id: z.string().optional(),
    displayName: z.string().optional(),
    shortDisplayName: z.string().optional(),
    name: z.string().optional(),
    abbreviation: z.string().optional(),
    logo: z.string().optional(),
    logos: z.array(z.object({ href: z.string() })).optional(),
  })
  .passthrough();

const CompetitorSchema = z
  .object({
    homeAway: z.string().optional(),
    score: z.union([z.string(), z.number()]).optional(),
    winner: z.boolean().optional(),
    team: TeamSchema.optional(),
  })
  .passthrough();

const StatusSchema = z
  .object({
    displayClock: z.string().optional(),
    clock: z.number().optional(),
    period: z.number().optional(),
    type: z
      .object({
        state: z.string().optional(),
        completed: z.boolean().optional(),
        description: z.string().optional(),
        detail: z.string().optional(),
        shortDetail: z.string().optional(),
        name: z.string().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const EventSchema = z
  .object({
    id: z.string(),
    date: z.string(),
    name: z.string().optional(),
    shortName: z.string().optional(),
    season: z.object({ year: z.number().optional() }).passthrough().optional(),
    competitions: z
      .array(
        z
          .object({
            id: z.string().optional(),
            date: z.string().optional(),
            competitors: z.array(CompetitorSchema).optional(),
            status: StatusSchema.optional(),
            venue: z.object({ fullName: z.string().optional() }).passthrough().optional(),
            // Goals and cards as they happen. Each entry is validated on its
            // own below, so one odd play cannot reject the fixture.
            details: z.array(z.unknown()).optional(),
            // A month payload carries `odds: [null]` for fixtures with no
            // price. Without the nullable this one field fails the whole
            // response and the day silently returns no fixtures at all.
            odds: z.array(z.record(z.unknown()).nullable()).optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

/** One play in a live or finished match. */
const PlaySchema = z
  .object({
    redCard: z.boolean().optional(),
    team: z.object({ id: z.string().optional() }).passthrough().optional(),
  })
  .passthrough();

const ScoreboardSchema = z
  .object({
    leagues: z.array(z.unknown()).optional(),
    // Validated per entry below, not as an array: see `parseEvents`.
    events: z.array(z.unknown()).optional(),
  })
  .passthrough();

/** Parses each event on its own.
 *
 *  This endpoint is undocumented and occasionally ships a fixture in a shape we
 *  have not seen. Validating the array as a whole means one odd entry empties
 *  the entire matchday; validating entry by entry costs us that one fixture. */
function parseEvents(payload: unknown, leagueId: LeagueId): Match[] {
  const envelope = ScoreboardSchema.safeParse(payload);
  if (!envelope.success) return [];
  const out: Match[] = [];
  for (const raw of envelope.data.events ?? []) {
    const event = EventSchema.safeParse(raw);
    if (!event.success) continue;
    const match = toMatch(event.data, leagueId);
    if (match) out.push(match);
  }
  return out;
}

/* ---------------------------------------------------------------- utilities */

function crestOf(team: z.infer<typeof TeamSchema> | undefined): string | undefined {
  if (!team) return undefined;
  if (team.logo) return team.logo;
  return team.logos?.[0]?.href;
}

function toTeam(raw: z.infer<typeof TeamSchema> | undefined): Team {
  const name = raw?.displayName ?? raw?.name ?? raw?.shortDisplayName ?? 'Unknown';
  const key = teamKey(name);
  return {
    id: key,
    name: displayName(key, name),
    shortName: raw?.shortDisplayName ?? raw?.name ?? name,
    abbreviation: raw?.abbreviation,
    crest: crestOf(raw),
    sourceIds: raw?.id ? { espn: raw.id } : undefined,
  };
}

function toState(status: z.infer<typeof StatusSchema> | undefined): MatchState {
  const state = status?.type?.state;
  const name = status?.type?.name ?? '';
  if (name.includes('POSTPONED') || name.includes('CANCELED') || name.includes('ABANDONED')) return 'postponed';
  if (state === 'in') return 'live';
  if (state === 'post') return 'post';
  return 'pre';
}

function toScore(value: unknown): number | undefined {
  const n = typeof value === 'string' ? Number(value) : typeof value === 'number' ? value : NaN;
  return Number.isFinite(n) ? n : undefined;
}

/** American moneyline (-155, +360) to decimal odds. */
export function moneylineToDecimal(line: number | undefined): number | undefined {
  if (typeof line !== 'number' || !Number.isFinite(line) || line === 0) return undefined;
  return line > 0 ? 1 + line / 100 : 1 + 100 / Math.abs(line);
}

/** Strips the bookmaker margin with the standard proportional method. */
export function removeMargin(home?: number, draw?: number, away?: number) {
  if (!home || !draw || !away) return undefined;
  const raw = [1 / home, 1 / draw, 1 / away];
  const overround = raw[0] + raw[1] + raw[2];
  if (!Number.isFinite(overround) || overround <= 0) return undefined;
  return {
    implied: { home: raw[0] / overround, draw: raw[1] / overround, away: raw[2] / overround },
    overround,
  };
}

function parseOdds(block: Record<string, unknown> | undefined): MarketOdds | undefined {
  if (!block) return undefined;
  const home = block.homeTeamOdds as Record<string, unknown> | undefined;
  const away = block.awayTeamOdds as Record<string, unknown> | undefined;
  const drawRaw = block.drawOdds as Record<string, unknown> | undefined;

  const decimalHome =
    moneylineToDecimal(home?.moneyLine as number) ?? parseDecimal((home?.odds as Record<string, unknown>)?.value);
  const decimalAway =
    moneylineToDecimal(away?.moneyLine as number) ?? parseDecimal((away?.odds as Record<string, unknown>)?.value);
  const decimalDraw =
    moneylineToDecimal(drawRaw?.moneyLine as number) ?? parseDecimal(drawRaw?.value);

  if (!decimalHome || !decimalAway || !decimalDraw) return undefined;
  const provider = (block.provider as Record<string, unknown> | undefined)?.name;
  const stripped = removeMargin(decimalHome, decimalDraw, decimalAway);
  return {
    source: typeof provider === 'string' ? provider : 'ESPN',
    home: decimalHome,
    draw: decimalDraw,
    away: decimalAway,
    implied: stripped?.implied,
    overround: stripped?.overround,
    fetchedAt: new Date().toISOString(),
  };
}

function parseDecimal(value: unknown): number | undefined {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) && n > 1 ? n : undefined;
}

function toMatch(event: z.infer<typeof EventSchema>, leagueId: LeagueId): Match | null {
  const competition = event.competitions?.[0];
  const competitors = competition?.competitors ?? [];
  const homeRaw = competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
  const awayRaw = competitors.find((c) => c.homeAway === 'away') ?? competitors[1];
  if (!homeRaw || !awayRaw) return null;

  const state = toState(competition?.status);
  const period = competition?.status?.period;
  const minute = state === 'live' ? elapsedMinutes(competition?.status) : undefined;

  const reds = { home: 0, away: 0 };
  for (const raw of competition?.details ?? []) {
    const play = PlaySchema.safeParse(raw);
    if (!play.success || !play.data.redCard) continue;
    const teamId = play.data.team?.id;
    if (teamId && teamId === homeRaw.team?.id) reds.home += 1;
    else if (teamId && teamId === awayRaw.team?.id) reds.away += 1;
  }
  const home = toScore(homeRaw.score);
  const away = toScore(awayRaw.score);
  const hasScore = state !== 'pre' && home !== undefined && away !== undefined;

  return {
    id: event.id,
    leagueId,
    kickoff: competition?.date ?? event.date,
    state,
    clock: state === 'live' ? competition?.status?.type?.shortDetail ?? competition?.status?.displayClock : undefined,
    minute,
    period,
    redCards: reds.home || reds.away ? reds : undefined,
    statusDetail: competition?.status?.type?.detail ?? competition?.status?.type?.description,
    venue: competition?.venue?.fullName,
    home: toTeam(homeRaw.team),
    away: toTeam(awayRaw.team),
    score: hasScore ? { home: home!, away: away! } : undefined,
    result:
      state === 'post' && hasScore ? (home! > away! ? '1' : home! < away! ? '2' : 'X') : undefined,
    season: event.season?.year,
  };
}

/** Minutes played.
 *
 *  The scoreboard counts seconds in `clock`; the summary header does not
 *  carry that field at all and only prints `displayClock` — "4'", "90'+3'",
 *  "HT". Reading one and not the other left every match opened from its own
 *  page stuck on minute zero, so both are handled here. */
export function elapsedMinutes(status?: {
  clock?: number;
  displayClock?: string;
  period?: number;
  type?: { detail?: string; shortDetail?: string };
}): number | undefined {
  if (!status) return undefined;

  if (typeof status.clock === 'number' && status.clock > 0) {
    return Math.round(status.clock / 60);
  }

  const text = status.displayClock ?? status.type?.shortDetail ?? status.type?.detail;
  if (!text) return undefined;

  // Half time has no clock but is a known position in the match.
  if (/^HT\b|half ?time/i.test(text.trim())) return 45;
  if (/^FT\b|full ?time/i.test(text.trim())) return 90;

  // "90'+3'" is ninety-three minutes played; a plain "63'" is sixty-three.
  const numbers = [...text.matchAll(/(\d+)/g)].map((m) => Number(m[1]));
  if (!numbers.length) return undefined;
  const total = numbers.reduce((a, b) => a + b, 0);
  return Number.isFinite(total) && total >= 0 && total <= 150 ? total : undefined;
}

function yyyymmdd(date: Date): string {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}${String(
    date.getUTCDate(),
  ).padStart(2, '0')}`;
}

/* ----------------------------------------------------------------- fixtures */

/** Fixtures and live scores for one league on one UTC date. */
export async function scoreboard(leagueId: LeagueId, date?: Date): Promise<Match[]> {
  const config = requireLeague(leagueId);
  // The scoreboard endpoint rejects date ranges, so we always ask for one day.
  const query = date ? `?dates=${yyyymmdd(date)}` : '';
  const live = !date || Math.abs(date.getTime() - Date.now()) < 86_400_000;
  const payload = await fetchJson(`${SITE}/${config.espn}/scoreboard${query}`, {
    source: `ESPN ${config.espn} scoreboard`,
    // Live days refresh fast; archive days are effectively immutable.
    revalidate: live ? 45 : 21_600,
  });
  return parseEvents(payload, leagueId);
}

/** A whole calendar month of fixtures in one request.
 *
 *  `dates=YYYYMM` is the single most useful thing this endpoint does: asking
 *  per day meant 8 requests per league for one week of fixtures, and 56 across
 *  the app. Date *ranges* (`YYYYMMDD-YYYYMMDD`) are rejected with a 400, but a
 *  month is accepted and returns the lot. */
export async function scoreboardMonth(leagueId: LeagueId, year: number, month: number): Promise<Match[]> {
  const config = requireLeague(leagueId);
  const stamp = `${year}${String(month + 1).padStart(2, '0')}`;
  const now = new Date();
  const isCurrentMonth = year === now.getUTCFullYear() && month === now.getUTCMonth();
  const payload = await fetchJson(`${SITE}/${config.espn}/scoreboard?dates=${stamp}`, {
    source: `ESPN ${config.espn} scoreboard ${stamp}`,
    // The current month contains live matches; past and future ones settle.
    revalidate: isCurrentMonth ? 60 : 21_600,
  });
  return parseEvents(payload, leagueId);
}

/** Fixtures across a date window. Fetches by month, then filters. */
export async function scoreboardRange(leagueId: LeagueId, from: Date, to: Date): Promise<Match[]> {
  const months: { year: number; month: number }[] = [];
  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
  const end = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 1);
  while (cursor.getTime() <= end && months.length < 4) {
    months.push({ year: cursor.getUTCFullYear(), month: cursor.getUTCMonth() });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  const batches = await Promise.all(
    months.map((m) => soft(() => scoreboardMonth(leagueId, m.year, m.month), [], `scoreboard ${leagueId}`)),
  );

  const start = from.getTime();
  const finish = to.getTime();
  const seen = new Set<string>();
  return batches
    .flat()
    .filter((match) => {
      const time = new Date(match.kickoff).getTime();
      if (time < start || time > finish) return false;
      if (seen.has(match.id)) return false;
      seen.add(match.id);
      return true;
    })
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
}

/* ---------------------------------------------------------------- standings */

const StandingsSchema = z
  .object({
    season: z.object({ year: z.number().optional() }).passthrough().optional(),
    children: z
      .array(
        z
          .object({
            name: z.string().optional(),
            standings: z
              .object({
                entries: z
                  .array(
                    z
                      .object({
                        team: TeamSchema.optional(),
                        note: z.record(z.unknown()).optional(),
                        stats: z
                          .array(z.object({ name: z.string().optional(), value: z.number().optional(), displayValue: z.string().optional() }).passthrough())
                          .optional(),
                      })
                      .passthrough(),
                  )
                  .optional(),
              })
              .passthrough()
              .optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

function stat(stats: { name?: string; value?: number; displayValue?: string }[] | undefined, name: string): number {
  const found = stats?.find((s) => s.name === name);
  if (typeof found?.value === 'number') return found.value;
  const parsed = Number(found?.displayValue);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function standings(leagueId: LeagueId): Promise<Standings | null> {
  const config = requireLeague(leagueId);
  const payload = await fetchJson(`${CORE}/${config.espn}/standings`, {
    source: `ESPN ${config.espn} standings`,
    revalidate: 3_600,
  });
  const parsed = StandingsSchema.safeParse(payload);
  if (!parsed.success) return null;

  const groups = (parsed.data.children ?? [])
    .map((child) => {
      const rows: StandingRow[] = (child.standings?.entries ?? []).map((entry, index) => {
        const stats = entry.stats;
        const wins = stat(stats, 'wins');
        const draws = stat(stats, 'ties');
        const losses = stat(stats, 'losses');
        const goalsFor = stat(stats, 'pointsFor');
        const goalsAgainst = stat(stats, 'pointsAgainst');
        const played = stat(stats, 'gamesPlayed') || wins + draws + losses;
        const rankStat = stats?.find((s) => s.name === 'rank');
        return {
          rank: typeof rankStat?.value === 'number' ? rankStat.value : index + 1,
          team: toTeam(entry.team),
          played,
          wins,
          draws,
          losses,
          goalsFor,
          goalsAgainst,
          goalDifference: goalsFor - goalsAgainst,
          points: stat(stats, 'points'),
        };
      });
      rows.sort((a, b) => a.rank - b.rank || b.points - a.points);
      return { name: child.name ?? 'Table', rows };
    })
    .filter((group) => group.rows.length > 0);

  if (!groups.length) return null;
  return {
    leagueId,
    season: parsed.data.season?.year ?? new Date().getUTCFullYear(),
    updatedAt: new Date().toISOString(),
    groups,
  };
}

/* ------------------------------------------------------------- match detail */

const RosterSchema = z
  .object({
    homeAway: z.string().optional(),
    formation: z.string().optional(),
    team: TeamSchema.optional(),
    roster: z
      .array(
        z
          .object({
            starter: z.boolean().optional(),
            jersey: z.string().optional(),
            subbedIn: z.boolean().optional(),
            subbedOut: z.boolean().optional(),
            athlete: z
              .object({ id: z.string().optional(), displayName: z.string().optional() })
              .passthrough()
              .optional(),
            position: z.object({ abbreviation: z.string().optional() }).passthrough().optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

const SummarySchema = z
  .object({
    header: z.record(z.unknown()).optional(),
    rosters: z.array(z.unknown()).optional(),
    odds: z.array(z.record(z.unknown())).optional(),
    pickcenter: z.array(z.record(z.unknown())).optional(),
    lastFiveGames: z
      .array(
        z
          .object({
            team: TeamSchema.optional(),
            events: z.array(z.record(z.unknown())).optional(),
          })
          .passthrough(),
      )
      .optional(),
    seasonseries: z
      .array(z.object({ events: z.array(z.record(z.unknown())).optional() }).passthrough())
      .optional(),
    boxscore: z.record(z.unknown()).optional(),
    gameInfo: z.record(z.unknown()).optional(),
    news: z.record(z.unknown()).optional(),
  })
  .passthrough();

export interface MatchSummary {
  match: Match | null;
  odds?: MarketOdds;
  lineups?: Lineups;
  h2h: { date: string; homeName: string; awayName: string; homeGoals: number; awayGoals: number }[];
  form: Record<string, FormEntry[]>;
  venue?: string;
  attendance?: number;
}

/** Starting elevens, where the source has published them.
 *
 *  ESPN carries a roster long before kick-off, but every player is flagged
 *  `starter: false` until the team sheet is released. Eleven starters is the
 *  signal that it is real; anything less and we say so rather than showing a
 *  half-built side. */
function parseLineups(blocks: unknown[] | undefined): Lineups | undefined {
  if (!blocks?.length) return undefined;

  const sides: { homeAway: string; lineup: TeamLineup }[] = [];
  for (const raw of blocks) {
    const parsed = RosterSchema.safeParse(raw);
    if (!parsed.success) continue;
    const side = parsed.data;
    const teamId = toTeam(side.team).id;
    if (!teamId) continue;

    const players: LineupPlayer[] = [];
    for (const entry of side.roster ?? []) {
      const name = entry.athlete?.displayName;
      if (!name) continue;
      players.push({
        id: entry.athlete?.id,
        name,
        jersey: entry.jersey,
        position: entry.position?.abbreviation,
        starter: entry.starter === true,
        subbedIn: entry.subbedIn,
        subbedOut: entry.subbedOut,
      });
    }

    sides.push({
      homeAway: side.homeAway ?? '',
      lineup: {
        teamId,
        formation: side.formation,
        starters: players.filter((p) => p.starter),
        bench: players.filter((p) => !p.starter),
      },
    });
  }

  if (!sides.length) return undefined;
  const home = sides.find((s) => s.homeAway === 'home')?.lineup ?? sides[0]?.lineup;
  const away = sides.find((s) => s.homeAway === 'away')?.lineup ?? sides[1]?.lineup;

  return {
    home,
    away,
    confirmed: (home?.starters.length ?? 0) === 11 && (away?.starters.length ?? 0) === 11,
  };
}

function parseLastFive(
  blocks: z.infer<typeof SummarySchema>['lastFiveGames'],
): Record<string, FormEntry[]> {
  const out: Record<string, FormEntry[]> = {};
  for (const block of blocks ?? []) {
    const team = toTeam(block.team);
    const entries: FormEntry[] = [];
    for (const raw of block.events ?? []) {
      const event = raw as Record<string, any>;
      const score: string = event.score ?? '';
      const match = /(\d+)\s*-\s*(\d+)/.exec(score);
      if (!match) continue;
      // ESPN writes the score from the listed team's perspective only when
      // `homeTeamScore` is present; otherwise fall back to the ordering.
      const a = Number(match[1]);
      const b = Number(match[2]);
      const atHome = typeof event.atVs === 'string' ? event.atVs.toLowerCase() === 'vs' : true;
      const goalsFor = typeof event.homeTeamScore === 'number' ? (atHome ? event.homeTeamScore : event.awayTeamScore) : a;
      const goalsAgainst = typeof event.awayTeamScore === 'number' ? (atHome ? event.awayTeamScore : event.homeTeamScore) : b;
      const gf = Number(goalsFor);
      const ga = Number(goalsAgainst);
      if (!Number.isFinite(gf) || !Number.isFinite(ga)) continue;
      entries.push({
        date: typeof event.gameDate === 'string' ? event.gameDate : new Date().toISOString(),
        opponent: typeof event.opponent?.displayName === 'string' ? event.opponent.displayName : 'Opponent',
        venue: atHome ? 'H' : 'A',
        goalsFor: gf,
        goalsAgainst: ga,
        outcome: gf > ga ? 'W' : gf < ga ? 'L' : 'D',
      });
    }
    if (entries.length) out[team.id] = entries;
  }
  return out;
}

function parseSeasonSeries(blocks: z.infer<typeof SummarySchema>['seasonseries']) {
  const out: MatchSummary['h2h'] = [];
  for (const block of blocks ?? []) {
    for (const raw of block.events ?? []) {
      const event = raw as Record<string, any>;
      const competitors: any[] = event.competitors ?? [];
      const home = competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
      const away = competitors.find((c) => c.homeAway === 'away') ?? competitors[1];
      if (!home || !away) continue;
      const hg = Number(home.score);
      const ag = Number(away.score);
      if (!Number.isFinite(hg) || !Number.isFinite(ag)) continue;
      out.push({
        date: typeof event.date === 'string' ? event.date : '',
        homeName: home.team?.displayName ?? home.team?.name ?? '',
        awayName: away.team?.displayName ?? away.team?.name ?? '',
        homeGoals: hg,
        awayGoals: ag,
      });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
}

export async function matchSummary(leagueId: LeagueId, eventId: string): Promise<MatchSummary> {
  const config = requireLeague(leagueId);
  const payload = await fetchJson(`${SITE}/${config.espn}/summary?event=${encodeURIComponent(eventId)}`, {
    source: `ESPN ${config.espn} summary`,
    revalidate: 120,
  });
  const parsed = SummarySchema.safeParse(payload);
  if (!parsed.success) return { match: null, h2h: [], form: {} };

  const header = parsed.data.header as Record<string, any> | undefined;
  const headerEvent = header
    ? EventSchema.safeParse({
        id: String(header.id ?? eventId),
        date: header.competitions?.[0]?.date ?? new Date().toISOString(),
        season: header.season,
        competitions: header.competitions,
      })
    : undefined;

  const oddsBlock = parsed.data.pickcenter?.[0] ?? parsed.data.odds?.[0] ?? undefined;
  const gameInfo = parsed.data.gameInfo as Record<string, any> | undefined;

  return {
    match: headerEvent?.success ? toMatch(headerEvent.data, leagueId) : null,
    odds: parseOdds(oddsBlock),
    lineups: parseLineups(parsed.data.rosters),
    h2h: parseSeasonSeries(parsed.data.seasonseries),
    form: parseLastFive(parsed.data.lastFiveGames),
    venue: gameInfo?.venue?.fullName,
    attendance: typeof gameInfo?.attendance === 'number' ? gameInfo.attendance : undefined,
  };
}

/* --------------------------------------------------------------------- news */

const NewsSchema = z
  .object({
    articles: z
      .array(
        z
          .object({
            headline: z.string().optional(),
            description: z.string().optional(),
            published: z.string().optional(),
            links: z.record(z.unknown()).optional(),
            images: z.array(z.object({ url: z.string().optional() }).passthrough()).optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

export async function news(leagueId: LeagueId, limit = 12): Promise<NewsItem[]> {
  const config = requireLeague(leagueId);
  const payload = await fetchJson(`${SITE}/${config.espn}/news?limit=${limit}`, {
    source: `ESPN ${config.espn} news`,
    revalidate: 900,
  });
  const parsed = NewsSchema.safeParse(payload);
  if (!parsed.success) return [];
  return (parsed.data.articles ?? [])
    .map((article, index): NewsItem | null => {
      const links = article.links as Record<string, any> | undefined;
      const url: string | undefined = links?.web?.href ?? links?.mobile?.href;
      if (!article.headline || !url) return null;
      return {
        id: `espn-${leagueId}-${index}-${article.published ?? ''}`,
        title: article.headline,
        url,
        source: 'ESPN',
        publishedAt: article.published ?? new Date().toISOString(),
        image: article.images?.[0]?.url,
        description: article.description,
        leagueId,
      };
    })
    .filter((item): item is NewsItem => item !== null);
}

export { leagueByEspn };
