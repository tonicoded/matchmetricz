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
import { europeanLeagueFit, fitEurope, leagueOfClubs } from './europe';
import { europeanResults } from '../providers/europe';
import type { LeagueFit } from './dixon-coles';
import { buildElo } from './elo';
import type { EloTable } from './elo';
import { formOf, headToHead, restDays, tableBefore, venueSplit } from './features';
import { blend, MODEL_VERSION } from './blend';
import { inPlay } from './inplay';
import type { BlendResult } from './blend';

// 24 hours. The fit's inputs are the football-data.co.uk season CSVs, which
// gain at most a day's results at a time, so refitting more often buys
// nothing. The lifetime is about avoiding pointless work rather than about
// latency: fitting all seven leagues from a standing start measures ~500ms,
// so a miss costs a visitor very little. Live scores and odds are cached
// separately and far more briefly.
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
      const matches = await allHistory(LEAGUE_IDS, 5);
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
      // Five, not three.
      //
      // Measured on two disjoint held-out windows with the bookmaker blended
      // out: three seasons scores 0.6008 Brier, four 0.5951, five 0.5932, and
      // six and eight are no better. With the market pooled in at its real
      // weight the same step is worth 0.0026 Brier and holds on both windows.
      // It is the largest single improvement found in the sweeps, and it
      // costs 51ms of extra fitting across all six leagues.
      //
      // Two other settings pointed the same way on their own -- lighter
      // regularisation and gentler decay -- and both stop doing anything once
      // the fit has five seasons to read. They were proxies for this.
      const matches = await history(leagueId, 5);
      return { fit: fitLeague(leagueId, matches), matches };
    },
    // A fit on zero matches predicts every game as a league-average draw.
    // Caching that for a day would be worse than retrying in two minutes.
    ({ fit }) => (fit.matches > 0 ? FIT_TTL : RETRY_TTL),
  );
}

/** For the European competitions, which have no CSV history of their own:
 *  every domestic league fitted at once, then restated on one European scale
 *  from four seasons of European results (`lib/model/europe.ts`). Measured
 *  walk-forward on 1,695 European games from July 2025: log loss 0.954 against
 *  1.034 for the pooled fit on its own, which was barely better than base
 *  rates. Without enough European results the pooled fit is used as before. */
async function fitFor(leagueId: LeagueId): Promise<{ fit: LeagueFit; matches: HistoricalMatch[]; european?: boolean }> {
  const config = requireLeague(leagueId);
  if (config.csvDivision) return leagueFit(leagueId);
  return memoizeFor(
    'fit:europe',
    async () => {
      const matches = await allHistory(
        LEAGUES.filter((l) => l.csvDivision).map((l) => l.id),
        5,
      );
      const pooled = fitLeague('pooled', matches);
      const cups = await soft(() => europeanResults(4), [], 'european results');
      if (cups.length < 500) return { fit: pooled, matches, european: false };
      const leagueOf = leagueOfClubs(matches);
      const fit = europeanLeagueFit(pooled, fitEurope(pooled, leagueOf, cups), leagueOf);
      return { fit, matches, european: true };
    },
    ({ fit, european }) => (fit.matches > 0 && european ? FIT_TTL : RETRY_TTL),
  );
}

/** Domestic Elo is rated league by league, so between clubs of two countries
 *  it measures nothing; on the European scale it added nothing either. */
const NO_ELO: EloTable = { ratings: new Map(), games: new Map(), asOf: '' };

export interface PredictionContext {
  fit: LeagueFit;
  matches: HistoricalMatch[];
  elo: EloTable;
}

export async function contextFor(leagueId: LeagueId): Promise<PredictionContext> {
  const [{ fit, matches, european }, elo] = await Promise.all([fitFor(leagueId), eloTable()]);
  return { fit, matches, elo: european ? NO_ELO : elo };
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
    // A pooled cross-league table ("20th against 144th") is not a table, so
    // league position only counts within one league.
    table: fit.leagueId === 'europe' ? undefined : tableBefore(matches, kickoff),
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

/** The one way to predict a fixture you already hold.
 *
 *  `predictFrom` takes loose ids because the backtest has no `Match` objects,
 *  and that made it easy to call directly and silently skip the in-play step —
 *  which is exactly what happened to three call sites. Anything holding a real
 *  fixture goes through here instead, so live state cannot be forgotten. */
export function predictForMatch(
  context: PredictionContext,
  match: Match,
  options: { market?: Prediction['market']; kickoff?: Date } = {},
): Prediction {
  const kickoff = options.kickoff ?? new Date(match.kickoff);
  const prediction = predictFrom(context, {
    leagueId: match.leagueId,
    matchId: match.id,
    kickoff,
    homeId: match.home.id,
    awayId: match.away.id,
    // The fixture's own price when the caller has not fetched a richer one.
    market: options.market ?? match.market,
    frozen: match.state !== 'pre',
  });
  return withLiveState(prediction, match);
}

type Outcomes = { home: number; draw: number; away: number };

/** Re-applies a prior to a conditioned forecast.
 *
 *  `now / atKickoff` is what the score and the clock changed, as a ratio per
 *  outcome. Multiplying the pre-match probabilities by it keeps everything
 *  the pre-match blend knew and layers the new information on top. When the
 *  two inputs are identical the ratio is one and the prior comes back
 *  untouched, which is the property that matters. */
export function anchor(now: Outcomes, atKickoff: Outcomes, prior: Outcomes): Outcomes {
  const keys = ['home', 'draw', 'away'] as const;
  const raw = keys.map((key) => {
    const base = atKickoff[key];
    // A base of zero carries no information to transfer; fall back to the
    // conditioned value rather than dividing by nothing.
    if (!(base > 1e-9)) return now[key];
    return prior[key] * (now[key] / base);
  });
  const total = raw.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return now;
  return { home: raw[0] / total, draw: raw[1] / total, away: raw[2] / total };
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
  const lambdas = [prediction.expectedGoals.home, prediction.expectedGoals.away] as const;

  const live = inPlay(lambdas[0], lambdas[1], {
    minute,
    period: match.period,
    score: match.score,
    redCards: match.redCards,
  });

  // The in-play model knows only the two goal rates. The pre-match number
  // knows more than that — the market, Elo, form, the low-score correction —
  // and throwing all of it away the moment a match kicks off would be a step
  // backwards, not forwards. So the conditioning is applied as a *change*:
  // run the same model on an untouched match, and carry the pre-match
  // probabilities across by the ratio between the two. At 0-0 on minute zero
  // this returns the pre-match number exactly.
  const atKickoff = inPlay(lambdas[0], lambdas[1], { minute: 0, score: { home: 0, away: 0 } });
  const probabilities = anchor(live.probabilities, atKickoff.probabilities, prediction.probabilities);

  return {
    ...prediction,
    live: {
      minute,
      minutesLeft: live.minutesLeft,
      score: match.score,
      redCards: match.redCards ?? { home: 0, away: 0 },
      probabilities,
      expectedFinal: live.expectedFinal,
      remainingGoals: live.remainingGoals,
      topScorelines: live.topScorelines,
      swing: {
        home: probabilities.home - prediction.probabilities.home,
        draw: probabilities.draw - prediction.probabilities.draw,
        away: probabilities.away - prediction.probabilities.away,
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
  return predictForMatch(context, match, { market: summary.odds });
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
        out.set(match.id, predictForMatch(context, match));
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
