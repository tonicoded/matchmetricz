/** The prediction for one fixture on its own, for clients that already hold
 *  the match. */

import { matchSummary, scoreboard } from '@/lib/providers/espn';
import { soft } from '@/lib/providers/http';
import { contextFor, predictForMatch } from '@/lib/model/engine';
import { isLeagueId } from '@/lib/config/leagues';
import { fail, ok } from '@/lib/api';

export const revalidate = 1800;
export const maxDuration = 60;

export async function GET(_request: Request, { params }: { params: { league: string; id: string } }) {
  if (!isLeagueId(params.league)) return fail('Unknown league', 404);
  const leagueId = params.league;

  const summary = await soft(
    () => matchSummary(leagueId, params.id),
    { match: null, h2h: [], form: {} },
    `summary ${params.id}`,
  );
  let match = summary.match;
  if (!match) {
    const day = await soft(() => scoreboard(leagueId), [], `scoreboard ${leagueId}`);
    match = day.find((m) => m.id === params.id) ?? null;
  }
  if (!match) return fail('Match not found', 404);

  const context = await contextFor(leagueId);
  const prediction = predictForMatch(context, match, { market: summary.odds });

  return ok({ match, prediction }, match.state === 'pre' ? 300 : 60);
}
