/** League-level readouts built on the fitted model: the season simulator and
 *  the expected-goals table. Memoised per league for as long as the fit. */

import type { LeagueId } from '../types';
import { requireLeague } from '../config/leagues';
import { unstable_cache } from 'next/cache';
import { memoizeFor } from '../providers/http';
import { leagueFit, contextFor } from './engine';
import { simulateSeason, type SeasonSimulation } from './simulate';
import { xgTable, type XgRow } from './xg';

const TTL = 6 * 3_600;
const RETRY = 120;

/** Runs 10,000 seasons: about a quarter of a second for a 20-team league on a
 *  laptop, two to four times that on a serverless function, and the title-race
 *  page runs all nine. The result is plain data, so besides the in-memory memo
 *  it goes into Next's Data Cache, which every function instance shares and a
 *  cold start does not empty: a league is simulated about once per TTL, not
 *  once per instance. */
export async function seasonSimulation(leagueId: LeagueId): Promise<SeasonSimulation | null> {
  const config = requireLeague(leagueId);
  if (!config.csvDivision || !config.zones) return null;
  const zones = config.zones;
  const run = async () => simulateSeason(await contextFor(leagueId), { leagueId, zones });
  return memoizeFor(`season:${leagueId}`, () => shared(`season:${leagueId}`, run), (result) => (result ? TTL : RETRY));
}

/** Next's Data Cache around `produce`, for results that are plain JSON. An empty
 *  result is never stored (it means a source failed), and outside a Next server
 *  (tests, scripts) there is no Data Cache, so it simply runs. */
async function shared<T>(key: string, produce: () => Promise<T | null>): Promise<T | null> {
  try {
    return await unstable_cache(
      async () => {
        const value = await produce();
        if (value === null) throw new EmptyResult();
        return value;
      },
      ['model', key, CACHE_VERSION],
      { revalidate: TTL },
    )();
  } catch (error) {
    if (error instanceof EmptyResult) return null;
    if (error instanceof Error && error.message.includes('incrementalCache missing')) return produce();
    throw error;
  }
}
class EmptyResult extends Error {}
/** Bump when the simulator's output changes, so no stale shape is read back. */
const CACHE_VERSION = 'v1';

export async function leagueXgTable(leagueId: LeagueId): Promise<XgRow[]> {
  const config = requireLeague(leagueId);
  if (!config.csvDivision) return [];
  return memoizeFor(
    `xg:${leagueId}`,
    async () => xgTable((await leagueFit(leagueId)).matches),
    (rows) => (rows.length ? TTL : RETRY),
  );
}
