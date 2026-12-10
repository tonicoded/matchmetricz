/** Match features derived from history: form, home/away splits, H2H, rest.
 *
 *  Every function takes an explicit `before` date and only reads matches that
 *  finished before it. That single rule is what makes the backtest honest. */

import type { HistoricalMatch } from '../types';

export interface TeamForm {
  teamId: string;
  played: number;
  /** Points per game over the window, 0..3. */
  pointsPerGame: number;
  goalsFor: number;
  goalsAgainst: number;
  /** Most recent first. */
  results: ('W' | 'D' | 'L')[];
  /** Weighted points per game, recent matches counting double. */
  weightedPpg: number;
}

export interface VenueSplit {
  played: number;
  pointsPerGame: number;
  goalsForPerGame: number;
  goalsAgainstPerGame: number;
}

export interface H2HSummary {
  played: number;
  homeWins: number;
  draws: number;
  awayWins: number;
  /** Decayed score in [-1, 1]: positive favours the home side of this fixture. */
  tilt: number;
  goalsPerGame: number;
  /** Most recent meetings first. */
  meetings: { date: string; homeTeam: string; awayTeam: string; homeGoals: number; awayGoals: number }[];
}

function before(matches: HistoricalMatch[], date: Date): HistoricalMatch[] {
  const cutoff = date.getTime();
  return matches.filter((m) => new Date(m.date).getTime() < cutoff);
}

function outcomeFor(match: HistoricalMatch, teamId: string): 'W' | 'D' | 'L' {
  const isHome = match.homeTeam === teamId;
  const forGoals = isHome ? match.homeGoals : match.awayGoals;
  const againstGoals = isHome ? match.awayGoals : match.homeGoals;
  return forGoals > againstGoals ? 'W' : forGoals === againstGoals ? 'D' : 'L';
}

const POINTS = { W: 3, D: 1, L: 0 } as const;

export function formOf(
  matches: HistoricalMatch[],
  teamId: string,
  asOf: Date,
  window = 6,
): TeamForm {
  const played = before(matches, asOf)
    .filter((m) => m.homeTeam === teamId || m.awayTeam === teamId)
    .slice(-window)
    .reverse();

  let goalsFor = 0;
  let goalsAgainst = 0;
  let points = 0;
  let weighted = 0;
  let weightTotal = 0;
  const results: ('W' | 'D' | 'L')[] = [];

  played.forEach((match, index) => {
    const isHome = match.homeTeam === teamId;
    const gf = isHome ? match.homeGoals : match.awayGoals;
    const ga = isHome ? match.awayGoals : match.homeGoals;
    const outcome = outcomeFor(match, teamId);
    goalsFor += gf;
    goalsAgainst += ga;
    points += POINTS[outcome];
    // Linear recency weight: the latest match counts `window`, the oldest 1.
    const weight = window - index;
    weighted += POINTS[outcome] * weight;
    weightTotal += weight;
    results.push(outcome);
  });

  return {
    teamId,
    played: played.length,
    pointsPerGame: played.length ? points / played.length : 1.35,
    goalsFor,
    goalsAgainst,
    results,
    weightedPpg: weightTotal ? weighted / weightTotal : 1.35,
  };
}

export function venueSplit(
  matches: HistoricalMatch[],
  teamId: string,
  venue: 'home' | 'away',
  asOf: Date,
  window = 12,
): VenueSplit {
  const played = before(matches, asOf)
    .filter((m) => (venue === 'home' ? m.homeTeam === teamId : m.awayTeam === teamId))
    .slice(-window);

  if (!played.length) {
    return { played: 0, pointsPerGame: 1.35, goalsForPerGame: 1.35, goalsAgainstPerGame: 1.35 };
  }

  let points = 0;
  let gf = 0;
  let ga = 0;
  for (const match of played) {
    const isHome = venue === 'home';
    const forGoals = isHome ? match.homeGoals : match.awayGoals;
    const againstGoals = isHome ? match.awayGoals : match.homeGoals;
    gf += forGoals;
    ga += againstGoals;
    points += POINTS[outcomeFor(match, teamId)];
  }
  return {
    played: played.length,
    pointsPerGame: points / played.length,
    goalsForPerGame: gf / played.length,
    goalsAgainstPerGame: ga / played.length,
  };
}

/** Head-to-head, with a half-life of roughly two years.
 *
 *  H2H is noisy and squads turn over, so this is deliberately a small input:
 *  the tilt it returns is scaled down hard in the blend. */
export function headToHead(
  matches: HistoricalMatch[],
  homeId: string,
  awayId: string,
  asOf: Date,
  limit = 10,
): H2HSummary {
  const meetings = before(matches, asOf)
    .filter(
      (m) =>
        (m.homeTeam === homeId && m.awayTeam === awayId) ||
        (m.homeTeam === awayId && m.awayTeam === homeId),
    )
    .slice(-limit)
    .reverse();

  if (!meetings.length) {
    return { played: 0, homeWins: 0, draws: 0, awayWins: 0, tilt: 0, goalsPerGame: 2.7, meetings: [] };
  }

  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;
  let goals = 0;
  let tiltSum = 0;
  let weightSum = 0;
  const now = asOf.getTime();

  for (const match of meetings) {
    const years = (now - new Date(match.date).getTime()) / (365.25 * 86_400_000);
    const weight = Math.exp(-years / 2.9); // ~2-year half-life
    const result = outcomeFor(match, homeId);
    if (result === 'W') homeWins += 1;
    else if (result === 'D') draws += 1;
    else awayWins += 1;
    tiltSum += weight * (result === 'W' ? 1 : result === 'L' ? -1 : 0);
    weightSum += weight;
    goals += match.homeGoals + match.awayGoals;
  }

  return {
    played: meetings.length,
    homeWins,
    draws,
    awayWins,
    tilt: weightSum > 0 ? tiltSum / weightSum : 0,
    goalsPerGame: goals / meetings.length,
    meetings: meetings.map((m) => ({
      date: m.date,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
    })),
  };
}

/** Days since a team last played. Short rest costs a little. */
export function restDays(matches: HistoricalMatch[], teamId: string, asOf: Date): number | null {
  const previous = before(matches, asOf)
    .filter((m) => m.homeTeam === teamId || m.awayTeam === teamId)
    .at(-1);
  if (!previous) return null;
  return (asOf.getTime() - new Date(previous.date).getTime()) / 86_400_000;
}

/** League table as it stood before a date, built from results only. */
export interface TablePosition {
  rank: number;
  points: number;
  played: number;
  teams: number;
}

export function tableBefore(matches: HistoricalMatch[], asOf: Date): Map<string, TablePosition> {
  const season = asOf.getUTCMonth() >= 6 ? asOf.getUTCFullYear() : asOf.getUTCFullYear() - 1;
  const seasonStart = Date.UTC(season, 6, 1);
  const rows = new Map<string, { points: number; played: number; gd: number }>();

  for (const match of before(matches, asOf)) {
    const time = new Date(match.date).getTime();
    if (time < seasonStart) continue;
    for (const teamId of [match.homeTeam, match.awayTeam]) {
      if (!rows.has(teamId)) rows.set(teamId, { points: 0, played: 0, gd: 0 });
    }
    const home = rows.get(match.homeTeam)!;
    const away = rows.get(match.awayTeam)!;
    home.played += 1;
    away.played += 1;
    home.gd += match.homeGoals - match.awayGoals;
    away.gd += match.awayGoals - match.homeGoals;
    home.points += POINTS[outcomeFor(match, match.homeTeam)];
    away.points += POINTS[outcomeFor(match, match.awayTeam)];
  }

  const ordered = [...rows.entries()].sort(
    (a, b) => b[1].points - a[1].points || b[1].gd - a[1].gd,
  );
  return new Map(
    ordered.map(([teamId, row], index) => [
      teamId,
      { rank: index + 1, points: row.points, played: row.played, teams: ordered.length },
    ]),
  );
}

/* ----------------------------------------------------- merging H2H sources */

/** One past meeting, already oriented to the fixture being viewed. */
export interface H2HMeeting {
  date: string;
  homeName: string;
  awayName: string;
  homeGoals: number;
  awayGoals: number;
  /** Which side of *this* fixture it went to, where the names resolved. */
  result?: 'home' | 'draw' | 'away';
}

/** Two meetings cannot be 36 hours apart, so anything closer than that is the
 *  same match seen twice. Comparing calendar days is not enough on its own:
 *  our CSVs stamp a match at noon UTC while the API gives the real kick-off,
 *  and a late Sunday night fixture lands either side of midnight. */
const SAME_MATCH_MS = 36 * 3_600_000;

/** Everything both sources know, counted once.
 *
 *  The league CSVs go back years but only cover domestic competition; the API
 *  carries the current season including the European rounds the CSVs will
 *  never have. Taking one or the other throws away whichever half the reader
 *  was looking for, which is why a Champions League tie used to show a single
 *  meeting. `primary` wins a tie, since it is the source whose team ids we
 *  resolved rather than matched by name. */
export function mergeMeetings(primary: H2HMeeting[], secondary: H2HMeeting[]): H2HMeeting[] {
  const kept: H2HMeeting[] = [];
  const times: number[] = [];

  for (const meeting of [...primary, ...secondary]) {
    const at = new Date(meeting.date).getTime();
    if (!Number.isFinite(at)) continue;
    if (times.some((seen) => Math.abs(seen - at) < SAME_MATCH_MS)) continue;
    times.push(at);
    kept.push(meeting);
  }

  return kept.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/** Win, draw and loss counts for the home side of the fixture being viewed.
 *  Meetings whose sides we could not identify are listed but not counted. */
export function tallyMeetings(meetings: H2HMeeting[]) {
  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;
  let goals = 0;
  let counted = 0;
  for (const meeting of meetings) {
    goals += meeting.homeGoals + meeting.awayGoals;
    if (!meeting.result) continue;
    counted += 1;
    if (meeting.result === 'home') homeWins += 1;
    else if (meeting.result === 'draw') draws += 1;
    else awayWins += 1;
  }
  return { played: meetings.length, counted, homeWins, draws, awayWins, goals };
}
