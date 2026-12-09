/** One match with everything the detail page needs: the fixture, the
 *  prediction, head to head, form and related headlines. */

import { matchSummary, scoreboard } from '@/lib/providers/espn';
import { soft } from '@/lib/providers/http';
import { matchNews } from '@/lib/providers/news';
import { contextFor, predictFrom } from '@/lib/model/engine';
import { headToHead, formOf, venueSplit } from '@/lib/model/features';
import { isLeagueId } from '@/lib/config/leagues';
import { fail, ok } from '@/lib/api';
import { displayName } from '@/lib/providers/names';

export const revalidate = 60;
export const maxDuration = 60;

export async function GET(_request: Request, { params }: { params: { league: string; id: string } }) {
  if (!isLeagueId(params.league)) return fail('Unknown league', 404);
  const leagueId = params.league;

  const summary = await soft(
    () => matchSummary(leagueId, params.id),
    { match: null, h2h: [], form: {} },
    `summary ${params.id}`,
  );

  // The summary header is the richest source, but it occasionally lacks the
  // fixture, so fall back to the day's scoreboard.
  let match = summary.match;
  if (!match) {
    const day = await soft(() => scoreboard(leagueId), [], `scoreboard ${leagueId}`);
    match = day.find((m) => m.id === params.id) ?? null;
  }
  if (!match) return fail('Match not found', 404);

  const context = await contextFor(leagueId);
  const kickoff = new Date(match.kickoff);

  const prediction = predictFrom(context, {
    leagueId,
    matchId: match.id,
    kickoff,
    homeId: match.home.id,
    awayId: match.away.id,
    market: summary.odds,
    frozen: match.state !== 'pre',
  });

  // Our own H2H from the CSV history is deeper than ESPN's season series;
  // prefer it and fall back to ESPN where we have no history (European ties).
  const ownH2h = headToHead(context.matches, match.home.id, match.away.id, kickoff);
  const h2h =
    ownH2h.played > 0
      ? ownH2h.meetings.map((m) => ({
          date: m.date,
          homeName: displayName(m.homeTeam),
          awayName: displayName(m.awayTeam),
          homeGoals: m.homeGoals,
          awayGoals: m.awayGoals,
        }))
      : summary.h2h;

  const news = await soft(() => matchNews(match!.home.name, match!.away.name, 5), [], 'match news');

  return ok(
    {
      match,
      prediction,
      h2h,
      h2hSummary: { played: ownH2h.played, homeWins: ownH2h.homeWins, draws: ownH2h.draws, awayWins: ownH2h.awayWins },
      form: {
        home: formOf(context.matches, match.home.id, kickoff).results,
        away: formOf(context.matches, match.away.id, kickoff).results,
        espn: summary.form,
      },
      splits: {
        home: venueSplit(context.matches, match.home.id, 'home', kickoff),
        away: venueSplit(context.matches, match.away.id, 'away', kickoff),
      },
      venue: summary.venue ?? match.venue,
      news,
    },
    match.state === 'live' ? 30 : 300,
  );
}
