/** ClubElo: free Elo ratings for European clubs.
 *
 *  Optional. The host is frequently slow or unreachable and serves plain HTTP
 *  only, so the model never depends on it — `lib/model/elo.ts` computes our own
 *  ratings from match history. When ClubElo answers we use it to cross-check
 *  and to rate clubs we have no CSV history for (Champions League entrants). */

import { fetchText, memoize } from './http';
import { teamKey } from './names';

const BASE = 'http://api.clubelo.com';

export interface ClubEloRow {
  teamId: string;
  name: string;
  country: string;
  rating: number;
}

function parseCsv(csv: string): ClubEloRow[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const header = lines[0].split(',').map((h) => h.trim());
  const iClub = header.indexOf('Club');
  const iCountry = header.indexOf('Country');
  const iElo = header.indexOf('Elo');
  if (iClub < 0 || iElo < 0) return [];
  const out: ClubEloRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const row = lines[i].split(',');
    const name = row[iClub]?.trim();
    const rating = Number(row[iElo]);
    if (!name || !Number.isFinite(rating)) continue;
    out.push({ teamId: teamKey(name), name, country: row[iCountry]?.trim() ?? '', rating });
  }
  return out;
}

/** Every rated club on a date, keyed by our canonical team id. */
export async function ratingsOn(date = new Date()): Promise<Map<string, ClubEloRow>> {
  const day = date.toISOString().slice(0, 10);
  return memoize(`clubelo:${day}`, 43_200, async () => {
    const csv = await fetchText(`${BASE}/${day}`, {
      source: 'ClubElo',
      revalidate: 43_200,
      // The host often hangs; give up quickly and let the caller degrade.
      timeoutMs: 6_000,
      headers: { accept: 'text/csv,*/*' },
    });
    return new Map(parseCsv(csv).map((row) => [row.teamId, row]));
  });
}
