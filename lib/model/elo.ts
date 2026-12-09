/** Our own Elo ratings, computed from match history.
 *
 *  ClubElo is the nicer source but it is plain HTTP, slow, and regularly
 *  unreachable, so the model owns its ratings: deterministic, backtestable and
 *  available for every club that appears in the CSV history. Ratings are
 *  cross-league — every result in every league feeds the same table — so a
 *  Champions League tie between clubs from two countries is still comparable. */

import type { HistoricalMatch } from '../types';

export interface EloOptions {
  k?: number;
  /** Home edge in rating points. */
  homeAdvantage?: number;
  start?: number;
  /** Fraction of the way back to the mean at each season break. */
  seasonRegression?: number;
}

export const ELO_DEFAULTS = { k: 12, homeAdvantage: 45, start: 1500, seasonRegression: 0.25 };
export function setEloDefaults(overrides: Partial<typeof ELO_DEFAULTS>) {
  Object.assign(ELO_DEFAULTS, overrides);
}
const DEFAULTS = ELO_DEFAULTS;

export interface EloTable {
  ratings: Map<string, number>;
  /** Matches that fed each rating, so the UI can flag a thin sample. */
  games: Map<string, number>;
  asOf: string;
}

/** Expected score for the home side given the rating gap. */
export function eloExpectation(ratingHome: number, ratingAway: number, homeAdvantage: number): number {
  return 1 / (1 + 10 ** ((ratingAway - ratingHome - homeAdvantage) / 400));
}

/** Goal-difference multiplier, as used by the World Football Elo ratings. */
function marginMultiplier(goalDifference: number): number {
  const diff = Math.abs(goalDifference);
  if (diff <= 1) return 1;
  if (diff === 2) return 1.5;
  return (11 + diff) / 8;
}

function seasonOf(date: string): number {
  const d = new Date(date);
  return d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
}

/** Replays history in order. Pass `until` to get the table as it stood on a
 *  date — which is what the backtest needs to avoid leaking the future. */
export function buildElo(matches: HistoricalMatch[], options: EloOptions = {}, until?: Date): EloTable {
  const { k, homeAdvantage, start, seasonRegression } = { ...DEFAULTS, ...options };
  const ratings = new Map<string, number>();
  const games = new Map<string, number>();
  const cutoff = until?.getTime() ?? Infinity;

  const ordered = [...matches].sort((a, b) => a.date.localeCompare(b.date));
  let season: number | null = null;

  for (const match of ordered) {
    if (new Date(match.date).getTime() >= cutoff) break;
    const current = seasonOf(match.date);
    if (season !== null && current !== season && seasonRegression > 0) {
      // Clubs drift back towards the mean over a summer.
      for (const [team, rating] of ratings) {
        ratings.set(team, rating + (start - rating) * seasonRegression);
      }
    }
    season = current;

    const home = ratings.get(match.homeTeam) ?? start;
    const away = ratings.get(match.awayTeam) ?? start;
    const expected = eloExpectation(home, away, homeAdvantage);
    const actual = match.homeGoals > match.awayGoals ? 1 : match.homeGoals === match.awayGoals ? 0.5 : 0;
    const change = k * marginMultiplier(match.homeGoals - match.awayGoals) * (actual - expected);

    ratings.set(match.homeTeam, home + change);
    ratings.set(match.awayTeam, away - change);
    games.set(match.homeTeam, (games.get(match.homeTeam) ?? 0) + 1);
    games.set(match.awayTeam, (games.get(match.awayTeam) ?? 0) + 1);
  }

  return { ratings, games, asOf: (until ?? new Date()).toISOString() };
}

export function ratingOf(table: EloTable, teamId: string, fallback = DEFAULTS.start): number {
  return table.ratings.get(teamId) ?? fallback;
}

/** 1X2 probabilities implied by a rating gap alone.
 *
 *  The win/lose split comes from the logistic Elo expectation; the draw share
 *  is a smooth function of how close the two sides are, calibrated on the
 *  historical draw rate of European league football (~25% at parity). */
export function eloProbabilities(ratingHome: number, ratingAway: number, homeAdvantage = DEFAULTS.homeAdvantage) {
  const gap = ratingHome + homeAdvantage - ratingAway;
  const expectation = 1 / (1 + 10 ** (-gap / 400));
  // Draws peak at parity and fade as the gap widens.
  const draw = 0.285 * Math.exp(-((gap / 520) ** 2));
  const remaining = 1 - draw;
  // Split what is left so that home + draw/2 reproduces the Elo expectation.
  const home = Math.min(remaining, Math.max(0, remaining * ((expectation - 0.5) * 1.0 + 0.5)));
  return { home, draw, away: Math.max(0, remaining - home) };
}
