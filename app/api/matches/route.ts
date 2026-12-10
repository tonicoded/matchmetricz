/** Fixtures and live scores.
 *  GET /api/matches?league=eredivisie&date=2026-12-13
 *  GET /api/matches?window=7  (next seven days, every league) */

import { scoreboard, scoreboardRange } from '@/lib/providers/espn';
import { soft } from '@/lib/providers/http';
import { dateParam, intParam, leaguesFrom, ok } from '@/lib/api';
import type { Match } from '@/lib/types';

// Short, because these pages carry live scores. The browser also asks again
// on a timer while a match is in progress — see components/LiveRefresh.
export const revalidate = 15;
export const maxDuration = 60;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const leagues = leaguesFrom(params);
  const date = dateParam(params, 'date');
  const windowDays = params.has('window') ? intParam(params, 'window', 7, 1, 21) : null;

  let matches: Match[];
  if (windowDays) {
    const from = new Date();
    const to = new Date(Date.now() + windowDays * 86_400_000);
    const batches = await Promise.all(
      leagues.map((id) => soft(() => scoreboardRange(id, from, to), [], `fixtures ${id}`)),
    );
    matches = batches.flat();
  } else {
    const batches = await Promise.all(
      leagues.map((id) => soft(() => scoreboard(id, date ?? undefined), [], `scoreboard ${id}`)),
    );
    matches = batches.flat();
  }

  matches.sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const live = matches.some((m) => m.state === 'live');

  return ok(
    {
      date: date ? date.toISOString().slice(0, 10) : null,
      leagues,
      count: matches.length,
      live,
      matches,
    },
    // A live slate has to stay fresh; a finished or future day does not.
    live ? 30 : 300,
  );
}
