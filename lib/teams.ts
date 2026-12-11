/** Club directory for the team pages: every club in a domestic league we
 *  model, keyed by a readable slug ("manchester-city"). Built from the live
 *  standings, so promoted and relegated sides come and go on their own. */

import type { LeagueId, StandingRow, Team } from './types';
import { LEAGUES } from './config/leagues';
import { memoizeFor, soft } from './providers/http';
import { standings } from './providers/espn';
import { slugify } from './seo';

export interface ClubEntry {
  slug: string;
  team: Team;
  leagueId: LeagueId;
  row: StandingRow;
  /** Size of that league's table. */
  teams: number;
}

export const DOMESTIC = LEAGUES.filter((l) => l.csvDivision);

export function teamSlug(team: Pick<Team, 'name'>): string {
  return slugify(team.name);
}

export function teamPath(team: Pick<Team, 'name'>): string {
  return `/team/${teamSlug(team)}`;
}

/** True when the club has a team page: it plays in one of our domestic leagues. */
export function hasTeamPage(leagueId: LeagueId): boolean {
  return DOMESTIC.some((l) => l.id === leagueId);
}

export async function clubDirectory(): Promise<Map<string, ClubEntry>> {
  return memoizeFor(
    'clubs:directory',
    async () => {
      const out = new Map<string, ClubEntry>();
      const tables = await Promise.all(
        DOMESTIC.map((l) => soft(() => standings(l.id), null, `clubs ${l.id}`)),
      );
      tables.forEach((table, i) => {
        const rows = table?.groups[0]?.rows ?? [];
        for (const row of rows) {
          const slug = teamSlug(row.team);
          if (!slug || out.has(slug)) continue;
          out.set(slug, { slug, team: row.team, leagueId: DOMESTIC[i].id, row, teams: rows.length });
        }
      });
      return out;
    },
    (map) => (map.size > 50 ? 1_800 : 60),
  );
}

export async function findClub(slug: string): Promise<ClubEntry | null> {
  return (await clubDirectory()).get(slug) ?? null;
}
