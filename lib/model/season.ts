/** League-level readouts built on the fitted model: the season simulator and
 *  the expected-goals table. Memoised per league for as long as the fit. */

import type { LeagueId } from '../types';
import { requireLeague } from '../config/leagues';
import { memoizeFor } from '../providers/http';
import { leagueFit, contextFor } from './engine';
import { simulateSeason, type SeasonSimulation } from './simulate';
import { xgTable, type XgRow } from './xg';

const TTL = 6 * 3_600;
const RETRY = 120;

/** Runs 10,000 seasons; about a quarter of a second for a 20-team league. */
export async function seasonSimulation(leagueId: LeagueId): Promise<SeasonSimulation | null> {
  const config = requireLeague(leagueId);
  if (!config.csvDivision || !config.zones) return null;
  const zones = config.zones;
  return memoizeFor(
    `season:${leagueId}`,
    async () => simulateSeason(await contextFor(leagueId), { leagueId, zones }),
    (result) => (result ? TTL : RETRY),
  );
}

export async function leagueXgTable(leagueId: LeagueId): Promise<XgRow[]> {
  const config = requireLeague(leagueId);
  if (!config.csvDivision) return [];
  return memoizeFor(
    `xg:${leagueId}`,
    async () => xgTable((await leagueFit(leagueId)).matches),
    (rows) => (rows.length ? TTL : RETRY),
  );
}
