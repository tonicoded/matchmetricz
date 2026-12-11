/** Fantasy Premier League: who is injured, doubtful or suspended.
 *
 *  The official FPL game publishes, for free and without a key, the
 *  availability flag its own managers rely on: a status, a percentage chance
 *  of playing and a one-line news note per player, updated by the Premier
 *  League itself. Premier League only, which is the honest limit of it.
 *
 *  Shown on the match page beside the season minutes and xG involvement of
 *  each absent player, so a reader can see who is missing *and* how much they
 *  usually carry. It does not move the prediction: there is no history of
 *  these flags to grade an adjustment against. */

import { fetchJson, memoizeFor } from './http';
import { teamKey } from './names';

const URL = 'https://fantasy.premierleague.com/api/bootstrap-static/';

interface FplElement {
  id: number;
  web_name: string;
  first_name: string;
  second_name: string;
  team: number;
  element_type: number;
  status: string;
  news: string;
  news_added: string | null;
  chance_of_playing_next_round: number | null;
  minutes: number;
  starts: number;
  goals_scored: number;
  assists: number;
  expected_goal_involvements: string;
}

interface FplTeam {
  id: number;
  name: string;
  short_name: string;
}

interface Bootstrap {
  elements: FplElement[];
  teams: FplTeam[];
  element_types: { id: number; singular_name_short: string }[];
  events: { id: number; finished: boolean; is_current: boolean }[];
}

export type Availability = 'injured' | 'doubtful' | 'suspended' | 'unavailable';

export interface AbsentPlayer {
  name: string;
  position: string;
  status: Availability;
  /** 0-100, or null when the source has not put a number on it. */
  chance: number | null;
  news: string;
  newsAdded?: string;
  minutes: number;
  starts: number;
  goals: number;
  assists: number;
  /** Share of the squad's season xG + xA that this player accounts for. */
  involvementShare: number;
  /** Share of the squad's season minutes. */
  minutesShare: number;
}

export interface TeamAvailability {
  teamId: string;
  players: AbsentPlayer[];
  /** Summed over players rated 50% or less to play. */
  missingInvolvement: number;
  missingMinutes: number;
  updatedAt: string;
}

const STATUS: Record<string, Availability | undefined> = {
  i: 'injured',
  d: 'doubtful',
  s: 'suspended',
  u: 'unavailable',
  n: 'unavailable',
};

async function bootstrap(): Promise<Bootstrap> {
  return memoizeFor(
    'fpl:bootstrap',
    () =>
      fetchJson<Bootstrap>(URL, {
        source: 'Fantasy Premier League',
        // The flags move a few times a day around press conferences.
        revalidate: 1_800,
        timeoutMs: 15_000,
      }),
    (data) => (data?.elements?.length ? 1_800 : 0),
  );
}

/** Availability for every Premier League club, keyed by our team id. */
export async function premierLeagueAvailability(): Promise<Map<string, TeamAvailability>> {
  const data = await bootstrap();
  const positions = new Map(data.element_types.map((t) => [t.id, t.singular_name_short]));
  const out = new Map<string, TeamAvailability>();
  const updatedAt = new Date().toISOString();

  for (const team of data.teams) {
    const squad = data.elements.filter((e) => e.team === team.id);
    const totalInvolvement = squad.reduce((s, e) => s + (Number(e.expected_goal_involvements) || 0), 0);
    const totalMinutes = squad.reduce((s, e) => s + (e.minutes || 0), 0);

    const players: AbsentPlayer[] = squad
      .filter((e) => STATUS[e.status])
      // A player sold or loaned abroad is flagged "unavailable" for the rest
      // of the season; with no minutes he is not news for this fixture.
      .filter((e) => !(e.status === 'u' && e.minutes === 0))
      .map((e) => ({
        name: e.web_name,
        position: positions.get(e.element_type) ?? '',
        status: STATUS[e.status]!,
        chance: e.chance_of_playing_next_round,
        news: e.news,
        newsAdded: e.news_added ?? undefined,
        minutes: e.minutes,
        starts: e.starts,
        goals: e.goals_scored,
        assists: e.assists,
        involvementShare: totalInvolvement > 0 ? (Number(e.expected_goal_involvements) || 0) / totalInvolvement : 0,
        minutesShare: totalMinutes > 0 ? e.minutes / totalMinutes : 0,
      }))
      .sort((a, b) => b.minutes - a.minutes);

    const out50 = players.filter((p) => p.chance === null || p.chance <= 50);
    out.set(teamKey(team.name), {
      teamId: teamKey(team.name),
      players,
      missingInvolvement: out50.reduce((s, p) => s + p.involvementShare, 0),
      missingMinutes: out50.reduce((s, p) => s + p.minutesShare, 0),
      updatedAt,
    });
  }
  return out;
}
