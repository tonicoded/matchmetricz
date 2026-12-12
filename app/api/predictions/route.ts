/** Every upcoming prediction, newest kickoff first or sorted by confidence.
 *  GET /api/predictions?window=7&sort=confidence&league=premier-league */

import { predictMany, upcomingMatches } from '@/lib/model/engine';
import { intParam, leaguesFrom, ok } from '@/lib/api';

export const revalidate = 1800;
export const maxDuration = 60;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const leagues = leaguesFrom(params);
  const windowDays = intParam(params, 'window', 7, 1, 21);
  const limit = intParam(params, 'limit', 60, 1, 200);
  const sort = params.get('sort') === 'confidence' ? 'confidence' : 'kickoff';

  const matches = await upcomingMatches(windowDays, leagues);
  const predictions = await predictMany(matches);

  const rows = matches
    .map((match) => ({ match, prediction: predictions.get(match.id)! }))
    .filter((row) => row.prediction);

  rows.sort((a, b) =>
    sort === 'confidence'
      ? b.prediction.confidence - a.prediction.confidence
      : a.match.kickoff.localeCompare(b.match.kickoff),
  );

  return ok({ count: rows.length, sort, window: windowDays, leagues, predictions: rows.slice(0, limit) }, 300);
}
