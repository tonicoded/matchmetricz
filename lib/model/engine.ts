/** The one place a prediction is produced.
 *
 *  Route handlers call `predictMatch` / `predictLeague`; nothing else assembles
 *  features or touches the fitter. Fits are memoised per league so a warm
 *  instance answers in microseconds and a cold one in about a second. */

import type { HistoricalMatch, LeagueId, Match, Prediction } from '../types';
import { LEAGUES, requireLeague } from '../config/leagues';
import { memoize, memoizeFor, soft } from '../providers/http';
import { history, allHistory } from '../providers/history';
import { matchSummary, scoreboardRange } from '../providers/espn';
import { fitLeague } from './dixon-coles';
import type { LeagueFit } from './dixon-coles';
import { buildElo } from './elo';
import type { EloTable } from './elo';
import { formOf, headToHead, restDays, tableBefore, venueSplit } from './features';
import { blend, MODEL_VERSION } from './blend';
import { inPlay } from './inplay';
import type { BlendResult } from './blend';

// 24 hours. The fit's inputs are the football-data.co.uk season CSVs, which
// gain at most a day's results at a time, so refitting more often buys
// nothing — and Vercel's free plan warms the cache once a day, so a shorter
// lifetime only means visitors paying for the cold fit instead of the cron.
// Live scores and odds are cached separately and far more briefly.
const FIT_TTL = 86_400;
/** How long to sit on a result that came back empty because a source failed. */
const RETRY_TTL = 120;
const LEAGUE_IDS = LEAGUES.map((l) => l.id);

/** Cross-league Elo: every league's results feed one rating table, which is
 *  what makes a Champions League tie between two countries comparable. */
export async function eloTable(): Promise<EloTable> {
  return memoizeFor(
    'elo:global',
    async () => {
      const matches = await allHistory(LEAGUE_IDS, 3);
      return buildElo(matches);
    },
    // Never pin an empty rating table: the history fetch simply had a bad run.
    (table) => (table.ratings.size > 0 ? FIT_TTL : RETRY_TTL),
  );
}

export async function leagueFit(leagueId: LeagueId): Promise<{ fit: LeagueFit; matches: HistoricalMatch[] }> {
  return memoizeFor(
    `fit:${leagueId}`,
    async () => {
      const matches = await history(leagueId, 3);
      return { fit: fitLeague(leagueId, matches), matches };
    },
    // A fit on zero matches predicts every game as a league-average draw.
    // Caching that for a day would be worse than retrying in two minutes.
    ({ fit }) => (fit.matches > 0 ? FIT_TTL : RETRY_TTL),
  );
}

/** For competitions with no CSV history of their own (the Champions League),
 *  fit on every domestic league at once so the entrants are still rated. */
async function fitFor(leagueId: LeagueId) {
  const config = requireLeague(leagueId);
  if (config.csvDivision) return leagueFit(leagueId);
  return memoizeFor(
    'fit:pooled',
    async () => {
      const matches = await allHistory(
        LEAGUES.filter((l) => l.csvDivision).map((l) => l.id),
        3,
      );
      return { fit: fitLeague('pooled', matches), matches };
    },
    ({ fit }) => (fit.matches > 0 ? FIT_TTL : RETRY_TTL),
  );
}

export interface PredictionContext {
  fit: LeagueFit;
  matches: HistoricalMatch[];
  elo: EloTable;
}

export async function contextFor(leagueId: LeagueId): Promise<PredictionContext> {
  const [{ fit, matches }, elo] = await Promise.all([fitFor(leagueId), eloTable()]);
  return { fit, matches, elo };
}

/** Builds a prediction for a fixture. Pure given its inputs, so the backtest
 *  can call it with a historical context and get exactly what we would have
 *  published on the day. */
export function predictFrom(
  context: PredictionContext,
  options: {
    leagueId: LeagueId;
    matchId: string;
    kickoff: Date;
    homeId: string;
    awayId: string;
    market?: Prediction['market'];
    frozen?: boolean;
  },
): Prediction {
  const { matches, fit, elo } = context;
  const { kickoff, homeId, awayId } = options;

  const result: BlendResult = blend({
    fit,
    elo,
    homeId,
    awayId,
    homeForm: formOf(matches, homeId, kickoff),
    awayForm: formOf(matches, awayId, kickoff),
    homeVenue: venueSplit(matches, homeId, 'home', kickoff),
    awayVenue: venueSplit(matches, awayId, 'away', kickoff),
    h2h: headToHead(matches, homeId, awayId, kickoff),
    homeRest: restDays(matches, homeId, kickoff),
    awayRest: restDays(matches, awayId, kickoff),
    table: tableBefore(matches, kickoff),
    market: options.market,
  });

  return {
    matchId: options.matchId,
    leagueId: options.leagueId,
    generatedAt: new Date().toISOString(),
    frozen: options.frozen ?? kickoff.getTime() <= Date.now(),
    probabilities: result.probabilities,
    expectedGoals: result.expectedGoals,
    predictedScore: result.predictedScore,
    topScorelines: result.topScorelines,
    over25: result.over25,
    btts: result.btts,
    confidence: result.confidence,
    factors: result.factors,
    market: result.market,
    edge: result.edge,
    modelVersion: MODEL_VERSION,
  };
}

/** Conditions a pre-match prediction on what has happened so far.
 *
 *  The pre-match probabilities are left untouched: they are the call the app
 *  made and the call the track record grades. The live numbers sit beside
 *  them. */
export function withLiveState(prediction: Prediction, match: Match): Prediction {
  if (match.state !== 'live' || !match.score) return prediction;

  // ESPN sometimes reports a live match before the clock starts ticking.
  const minute = match.minute ?? 0;
  const live = inPlay(prediction.expectedGoals.home, prediction.expectedGoals.away, {
    minute,
    period: match.period,
    score: match.score,
    redCards: match.redCards,
  });

  return {
    ...prediction,
    live: {
      minute,
      minutesLeft: live.minutesLeft,
      score: match.score,
      redCards: match.redCards ?? { home: 0, away: 0 },
      probabilities: live.probabilities,
      expectedFinal: live.expectedFinal,
      remainingGoals: live.remainingGoals,
      topScorelines: live.topScorelines,
      swing: {
        home: live.probabilities.home - prediction.probabilities.home,
        draw: live.probabilities.draw - prediction.probabilities.draw,
        away: live.probabilities.away - prediction.probabilities.away,
      },
    },
  };
}

/** Prediction for a live fixture, including the bookmaker price when ESPN
 *  carries one. */
export async function predictMatch(match: Match): Promise<Prediction> {
  const context = await contextFor(match.leagueId);
  const summary = await soft(
    () => matchSummary(match.leagueId, match.id),
    { match: null, h2h: [], form: {} as Record<string, never> },
    `summary ${match.id}`,
  );
  const prediction = predictFrom(context, {
    leagueId: match.leagueId,
    matchId: match.id,
    kickoff: new Date(match.kickoff),
    homeId: match.home.id,
    awayId: match.away.id,
    market: summary.odds,
    frozen: match.state !== 'pre',
  });
  return withLiveState(prediction, match);
}

/** Predictions for a batch of fixtures in one league, sharing a single fit. */
export async function predictMany(matches: Match[]): Promise<Map<string, Prediction>> {
  const out = new Map<string, Prediction>();
  const byLeague = new Map<LeagueId, Match[]>();
  for (const match of matches) {
    const list = byLeague.get(match.leagueId) ?? [];
    list.push(match);
    byLeague.set(match.leagueId, list);
  }

  await Promise.all(
    [...byLeague.entries()].map(async ([leagueId, group]) => {
      const context = await contextFor(leagueId);
      for (const match of group) {
        const prediction = predictFrom(context, {
          leagueId,
          matchId: match.id,
          kickoff: new Date(match.kickoff),
          homeId: match.home.id,
          awayId: match.away.id,
          frozen: match.state !== 'pre',
        });
        out.set(match.id, withLiveState(prediction, match));
      }
    }),
  );
  return out;
}

/** Upcoming fixtures across every configured league. */
export async function upcomingMatches(days = 7, leagueIds: LeagueId[] = LEAGUE_IDS): Promise<Match[]> {
  const from = new Date();
  const to = new Date(Date.now() + days * 86_400_000);
  const batches = await Promise.all(
    leagueIds.map((id) => soft(() => scoreboardRange(id, from, to), [], `fixtures ${id}`)),
  );
  return batches
    .flat()
    .filter((m) => m.state !== 'post')
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
}
